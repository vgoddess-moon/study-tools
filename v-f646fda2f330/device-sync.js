/* device-sync.js: phone / iPad / laptop see the SAME progress (her request TG 290, 12/20).
   Loaded by cloud-sync.js once the Firebase SDK is ready. Never on share/ pages.

   Order on every device (nothing local changes until step 1 has finished):
   1. BACKUP (once per device): every localStorage key is copied, untouched, to
      users/{uid}/state/bk_<device>_<stamp>_<i> (kind:"backup"). Flag "dsBackup1" = done.
   2. COUNTS: this device's own repLog section (daily counts per page, times-seen per question,
      Saunders/HESI taps) goes to state/rep_<device>; every other device's section is pulled
      and merged with RepLog.merge(). Each device only ever writes its OWN section, so a
      question answered on the laptop is counted once on every device.
   3. PLACE: the resume.js session for each page ("rs:<path>": seed + tap log) goes to
      state/rs_<hash>. Opening the same page on another device with an older (or no) session
      adopts the newer one and reloads once; resume.js replays it with storage writes off,
      so the answered questions show as done and nothing is counted twice.
   Storage keys are never renamed or reset. Kill switch: localStorage deviceSync = '0'. */
(function () {
  'use strict';
  if (window.DeviceSync || /\/share\//.test(location.pathname)) return;
  var LS = window.localStorage;
  try { if (LS.getItem('deviceSync') === '0') return; } catch (e) { return; }
  var CS = window.CloudSync;
  if (!CS || !CS._fb) return;

  var BK_FLAG = 'dsBackup1', CHUNK = 200000;
  var path = location.pathname, RSKEY = 'rs:' + path;
  var state = { backup: 'waiting', rep: 'waiting', place: 'waiting', lastPull: 0, lastPush: 0, error: '' };
  var started = false, interacted = false;

  function h(s) { var a = 2166136261; for (var i = 0; i < s.length; i++) { a ^= s.charCodeAt(i); a = Math.imul(a, 16777619) >>> 0; } return a.toString(36); }
  function get(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { Storage.prototype.setItem.call(LS, k, v); return true; } catch (e) { return false; } }
  function parse(s) { try { return JSON.parse(s || 'null'); } catch (e) { return null; } }
  function dev() { return CS.device(); }
  function ref(id) { var fb = CS._fb(), u = CS._user(); return fb.F.doc(fb.db, 'users', u.uid, 'state', id); }
  function put(id, data) { return CS._fb().F.setDoc(ref(id), data); }
  function fail(where) { return function (e) { state.error = where + ': ' + (e && (e.code || e.message) || e); }; }

  /* ---------- 1. backup ---------- */
  function backup() {
    if (get(BK_FLAG)) { state.backup = 'done ' + get(BK_FLAG); return Promise.resolve(); }
    state.backup = 'running';
    var all = {};
    for (var i = 0; i < LS.length; i++) {
      var k = LS.key(i);
      if (/^firebase:|^firestore|^csPending$|^move:/.test(k)) continue;   // move: = her workout log, device-only (TG 528)
      all[k] = LS.getItem(k);
    }
    var json = JSON.stringify(all), stamp = new Date().toISOString().replace(/[:.]/g, '-'), parts = [];
    for (var j = 0; j < json.length; j += CHUNK) parts.push(json.slice(j, j + CHUNK));
    if (!parts.length) parts.push('{}');
    var d = dev(), n = parts.length, p = Promise.resolve();
    parts.forEach(function (c, idx) {
      p = p.then(function () {
        return put('bk_' + d + '_' + stamp + '_' + idx, { kind: 'backup', device: d, stamp: stamp, i: idx, n: n,
          keys: Object.keys(all).length, bytes: json.length, ua: navigator.userAgent.slice(0, 120), data: c, ts: Date.now() });
      });
    });
    return p.then(function () { set(BK_FLAG, stamp); state.backup = 'done ' + stamp; });
  }

  /* ---------- 2. counts (repLog) ---------- */
  var lastRepSent = '';
  function pushRep() {
    if (!window.RepLog || window.__rsReplaying) return Promise.resolve();
    var o = RepLog.load(), d = dev(), mine = o.dev[d];
    if (!mine) return Promise.resolve();
    var one = {}; one[d] = mine;
    var json = JSON.stringify({ v: 1, dev: one, sa: o.sa || {}, cal: o.cal || {} });
    if (json === lastRepSent) return Promise.resolve();
    if (json.length > 900000) { state.error = 'rep: too big to sync (' + json.length + ')'; return Promise.resolve(); }
    var sent = json;
    return put('rep_' + d, { kind: 'rep', device: d, ts: mine.ts || Date.now(), json: json, sentAt: Date.now() })
      .then(function () { lastRepSent = sent; state.lastPush = Date.now(); state.rep = 'synced'; }, fail('rep push'));
  }
  function mergeRemote(docs) {
    if (!window.RepLog) return;
    if (window.__rsReplaying) { setTimeout(function () { mergeRemote(docs); }, 800); return; }
    var local = RepLog.load(), before = JSON.stringify(local), m = local, d = dev();
    docs.forEach(function (x) {
      if (!x || x.device === d) return;
      var r = parse(x.json); if (r && r.dev) m = RepLog.merge(m, r);
    });
    m.v = local.v || 1;
    var after = JSON.stringify(m);
    state.lastPull = Date.now(); state.rep = 'synced';
    if (after !== before) { RepLog.save(m); repaint(); }
  }
  function repaint() {
    try {
      var o = RepLog.load(), dd = RepLog.day(), pill = document.getElementById('repPill');
      if (pill) pill.textContent = (RepLog.ours(o, dd) + RepLog.saunders(o, dd)) + ' today';
      if (/int-(saunders|hesi)-bank\.html$|int-reps\.html$/.test(path) && typeof window.render === 'function') window.render();
      document.dispatchEvent(new CustomEvent('repLogMerged'));
    } catch (e) {}
  }
  function watchRep() {
    var fb = CS._fb(), F = fb.F, u = CS._user();
    var q = F.query(F.collection(fb.db, 'users', u.uid, 'state'), F.where('kind', '==', 'rep'));
    F.onSnapshot(q, function (s) { mergeRemote(s.docs.map(function (x) { return x.data(); })); }, fail('rep pull'));
  }

  /* ---------- 3. place (resume.js session) ---------- */
  var RSID = 'rs_' + h(path), lastRsSent = get(RSKEY);
  function meaningful(s) { return s && s.v === 1 && s.log && s.log.length > 0; }
  function pushPlace() {
    if (window.__rsReplaying) return Promise.resolve();
    var raw = get(RSKEY);
    if (!raw || raw === lastRsSent) return Promise.resolve();
    var s = parse(raw); if (!s) return Promise.resolve();
    var sent = raw;
    return put(RSID, { kind: 'rs', path: path, search: location.search || '', device: dev(), ts: s.ts || Date.now(), sess: raw, sentAt: Date.now() })
      .then(function () { lastRsSent = sent; state.place = 'synced'; state.lastPush = Date.now(); }, fail('place push'));
  }
  function adoptIfNewer(why) {
    return CS._fb().F.getDoc(ref(RSID)).then(function (snap) {
      state.place = 'synced';
      if (!snap.exists()) return;
      var x = snap.data(), remote = parse(x.sess), local = parse(get(RSKEY));
      if (!meaningful(remote) || x.sess === get(RSKEY)) return;
      var localTs = meaningful(local) ? (local.ts || 0) : 0;
      if ((remote.ts || 0) <= localTs) return;
      if (interacted && why !== 'visible') return;           // she is mid-question here: never yank the page
      var guard = 'dsAdopt:' + path;
      try { if (sessionStorage.getItem(guard) === String(remote.ts)) return; sessionStorage.setItem(guard, String(remote.ts)); } catch (e) {}
      var localOpen = meaningful(local) && !local.done;
      // 12/30: each link keeps its own set. Opened from a specific link (?ch=, ?f=...) that is NOT the other
      // device's set -> stay on this link's own set (do not yank her to a different set).
      var rs = x.search || '', here = location.search || '';
      if (here && rs !== here) return;
      remote.q = rs;                                     // tag the session with its link (resume.js reads q)
      var adopted = JSON.stringify(remote);
      set(RSKEY, adopted); lastRsSent = adopted;
      if (!remote.done || localOpen) {
        try { sessionStorage.setItem('dsAdopted', '1'); } catch (e) {}
        // The run was started from a link with its own filter (?f=..., ?only=...): open that same link,
        // or the replay would land on a different question set.
        if (!remote.done && rs !== here) location.replace(path + rs + location.hash);
        else location.reload();
      }
    }, fail('place pull'));
  }

  /* ---------- wiring ---------- */
  var pushTimer = null;
  function schedulePush(ms) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { if (ready2) { pushPlace(); pushRep(); } }, ms || 600);
  }
  var ready2 = false;
  document.addEventListener('click', function () { if (!window.__rsReplaying) { interacted = true; schedulePush(600); } }, true);
  document.addEventListener('keydown', function () { if (!window.__rsReplaying) { interacted = true; schedulePush(900); } }, true);
  document.addEventListener('visibilitychange', function () {
    if (!ready2) return;
    if (document.hidden) { pushPlace(); pushRep(); }
    else { interacted = false; adoptIfNewer('visible'); }
  });
  window.addEventListener('pagehide', function () { if (ready2) { pushPlace(); pushRep(); } });

  function toastAdopted() {
    try {
      if (sessionStorage.getItem('dsAdopted') !== '1') return;
      sessionStorage.removeItem('dsAdopted');
      setTimeout(function () {
        var t = document.getElementById('rsToast'), span = t && t.querySelector('span');
        if (span) span.innerHTML = span.innerHTML.replace('Picked up where you left off', 'Picked up from your other device');
      }, 400);
    } catch (e) {}
  }

  function start() {
    if (started || !CS._user()) return;
    started = true;
    backup().then(function () {
      ready2 = true;
      watchRep();
      setInterval(pushRep, 15000);
      pushRep();
      return adoptIfNewer('load');
    }).catch(function (e) { state.backup = 'failed'; fail('backup')(e); });
  }
  toastAdopted();
  CS.ready.then(function () { CS.onChange(function (s) { if (s.signedIn) start(); }); }).catch(function () {});

  window.DeviceSync = { status: function () { var o = {}; for (var k in state) o[k] = state[k]; o.device = dev(); return o; },
    pushNow: function () { return Promise.all([pushPlace(), pushRep()]); } };
})();
