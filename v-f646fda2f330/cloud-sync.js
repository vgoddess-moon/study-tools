/* cloud-sync.js: automatic phone/iPad/laptop sync.
   12/15: test page passed on 3 devices. Loaded by weak-tracker.js and rep-counter.js (never share/).
   Writes: events/ (one per answer) + days/{day}_{device} (daily per-page totals incl. Saunders).
   Manual RC1/WQ1/System codes stay as the backup. Adds a small cloud pill under the "N today" pill.
   - Firebase Firestore (free Spark) + email/password sign-in, offline cache on.
   - Every answered .q-card becomes ONE append-only event with a deterministic id
     (device_day_page_hash_n), so re-sends and double uploads never duplicate.
   - attempt: first (first time this question is seen on this device's rep log) |
     repeat | remediation (weak-drill page). Never blended.
   - Reads/writes only users/{uid}/...; rules in advisor/firestore.rules.
   - Never touches existing localStorage keys except its own "csPending" mirror. */
(function () {
  'use strict';
  if (window.CloudSync) return;
  var V = '10.12.2', G = 'https://www.gstatic.com/firebasejs/' + V + '/';
  var CFG = {
    apiKey: 'AIzaSyB58ChZfvDpC8u_vNBw7QwLqmgOQnT27Kk',
    authDomain: 'study-sync-59090.firebaseapp.com',
    projectId: 'study-sync-59090',
    storageBucket: 'study-sync-59090.firebasestorage.app',
    messagingSenderId: '756610142350',
    appId: '1:756610142350:web:3452892d6ca75ae4e539df'
  };
  if (/\/share\//.test(location.pathname)) return;           // never on friend pages

  var fb = null, user = null, listeners = [], pending = 0, lastOk = 0, lastErr = '';
  function emit() { listeners.forEach(function (f) { try { f(status()); } catch (e) {} }); }
  function status() {
    return { signedIn: !!user, email: user ? user.email : '', pending: pending,
             lastOk: lastOk, error: lastErr, online: navigator.onLine };
  }
  function pad(n) { return ('0' + n).slice(-2); }
  function day(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function device() {
    if (window.RepLog) return window.RepLog.device();
    try { var d = localStorage.getItem('repDev'); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 9); localStorage.setItem('repDev', d); } return d; } catch (e) { return 'dx'; }
  }
  function pageName() { return (location.pathname || '').split('/').pop() || 'index.html'; }

  var ready = Promise.all([
    import(G + 'firebase-app.js'), import(G + 'firebase-auth.js'), import(G + 'firebase-firestore.js')
  ]).then(function (m) {
    var app = m[0].initializeApp(CFG), A = m[1], F = m[2];
    var auth = A.getAuth(app), db;
    try {
      db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
    } catch (e) { db = F.getFirestore(app); }
    fb = { A: A, F: F, auth: auth, db: db };
    A.onAuthStateChanged(auth, function (u) { user = u; emit(); });
    /* pending = writes the SERVER has not confirmed yet (setDoc resolves only on server ack). */
    return fb;
  }).catch(function (e) { lastErr = 'SDK load failed: ' + e.message; emit(); throw e; });

  function signIn(email, pw) {
    return ready.then(function () { return fb.A.signInWithEmailAndPassword(fb.auth, email, pw); })
      .then(function () { lastErr = ''; emit(); }, function (e) { lastErr = e.code || e.message; emit(); throw e; });
  }
  function signOut() { return ready.then(function () { return fb.A.signOut(fb.auth); }); }

  function write(coll, id, data, merge) {
    return ready.then(function () {
      if (!user) throw new Error('not signed in');
      pending++; emit();
      var ref = fb.F.doc(fb.db, 'users', user.uid, coll, id);
      return (merge ? fb.F.setDoc(ref, data, { merge: true }) : fb.F.setDoc(ref, data));
    }).then(function () { pending = Math.max(0, pending - 1); lastOk = Date.now(); lastErr = ''; emit(); },
            function (e) { pending = Math.max(0, pending - 1); lastErr = e.code || e.message; emit(); throw e; });
  }

  /* One answered question -> one event. n = how many times this device has seen it (from rep-counter). */
  function recordAnswer(o) {
    var dd = o.day || day(), dev = device();
    var id = [dev, dd, o.page, o.qHash, o.n || 1].join('_').replace(/[\/.#\[\]]/g, '-');
    var ev = { page: o.page, qHash: o.qHash, result: o.result, attempt: o.attempt, mode: o.mode || 'study',
               day: dd, ts: o.ts || Date.now(), device: dev };
    if (o.migrated) ev.migrated = true;
    return write('events', id, ev, false).then(function () { return id; });
  }

  function recent(limitN) {
    return ready.then(function () {
      if (!user) return [];
      var F = fb.F, q = F.query(F.collection(fb.db, 'users', user.uid, 'events'), F.orderBy('ts', 'desc'), F.limit(limitN || 10));
      return F.getDocs(q).then(function (s) { return s.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; }); });
    });
  }
  function countToday() {
    return ready.then(function () {
      if (!user) return 0;
      var F = fb.F, q = F.query(F.collection(fb.db, 'users', user.uid, 'events'), F.where('day', '==', day()));
      return F.getCountFromServer(q).then(function (s) { return s.data().count; });
    });
  }

  /* ---- capture answers on the page (same signal rep-counter.js uses) ---- */
  function startCapture() {
    if (!window.MutationObserver || !document.body) return;
    var active = false;
    ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
      document.addEventListener(ev, function () { if (!window.__rsReplaying) active = true; }, true);
    });
    function res(c) { var l = c.classList; return l.contains('answered-correct') ? 'correct' : l.contains('answered-wrong') ? 'wrong' : l.contains('answered-partial') ? 'partial' : ''; }
    function handle(card) {
      if (window.__rsReplaying) return;
      var r = res(card);
      if (r && !card._cs && active) {
        var st = card.querySelector('.q-stem'), text = st ? st.textContent.replace(/\s+/g, ' ').trim() : '';
        if (!text) return;
        card._cs = 1;
        setTimeout(function () {                       // let rep-counter bump first
          var pg = pageName(), k = window.RepLog ? window.RepLog.hash(text) : 't' + text.length, n = window.RepLog ? 1 : Date.now();
          if (window.RepLog) { var s = window.RepLog.seen(window.RepLog.load(), pg); n = s[k] || 1; }
          var att = /weak-drill/.test(pg) ? 'remediation' : (n <= 1 ? 'first' : 'repeat');
          var mode = 'study'; try { if (localStorage.getItem('tm:' + pg) === 'test') mode = 'test'; } catch (e) {}
          recordAnswer({ page: pg, qHash: k, result: r, attempt: att, mode: mode, n: n }).catch(function () {});
        }, 50);
      } else if (!r) { card._cs = 0; }
    }
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) { var t = muts[i].target; if (t.classList && t.classList.contains('q-card')) handle(t); }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  }
  window.addEventListener('online', emit); window.addEventListener('offline', emit);

  /* ---- daily rollup: this device's answers per page today (+ Saunders/HESI taps), from repLog ----
     users/{uid}/days/{YYYY-MM-DD}_{device}. Overwritten with the latest numbers (one doc per device
     per day, only this device writes it), so the School Agent can read real totals. Not counted as "waiting". */
  var lastRoll = '';
  function rollup() {
    if (!user || !fb || !window.RepLog) return;
    try {
      var o = window.RepLog.load(), id = window.RepLog.device(), dd = day(), m = o.dev[id];
      var pages = (m && m.d && m.d[dd]) || {}, tot = 0;
      Object.keys(pages).forEach(function (k) { tot += pages[k] || 0; });
      var doc = { day: dd, device: id, pages: pages, total: tot };
      if (o.sa && o.sa[dd]) doc.saunders = o.sa[dd][0];
      var j = JSON.stringify(doc); if (j === lastRoll) return; lastRoll = j;
      doc.ts = Date.now();
      fb.F.setDoc(fb.F.doc(fb.db, 'users', user.uid, 'days', dd + '_' + id), doc).catch(function () { lastRoll = ''; });
    } catch (e) {}
  }
  ready.then(function () { setInterval(rollup, 10000); listeners.push(function () { rollup(); }); }).catch(function () {});
  document.addEventListener('visibilitychange', function () { if (document.hidden) rollup(); });
  window.addEventListener('storage', function (e) { if (e.key === 'repLog') rollup(); });

  /* ---- small status pill on real pages (sync-test.html has its own) ---- */
  function label(s) {
    if (!s.signedIn) return '\u2601 sign in';
    if (s.pending) return '\u2601 ' + s.pending + ' waiting' + (s.online ? '' : ' (offline)');
    if (s.error) return '\u2601 \u26a0 retrying';
    return '\u2601 synced';
  }
  function mountPill() {
    if (/sync-test/.test(pageName()) || document.getElementById('csPill')) return;
    var p = document.createElement('a'); p.id = 'csPill'; p.href = 'sync-test.html'; p.title = 'Cloud sync status (tap for details)';
    p.style.cssText = 'position:fixed;right:.6rem;top:2.55rem;z-index:9996;background:#160f1fee;border:1px solid #c084fc66;color:#e9d5ff;' +
      'font:600 .72rem/1 system-ui,sans-serif;padding:.32rem .6rem;border-radius:999px;text-decoration:none;opacity:.92';
    document.body.appendChild(p);
    var paint = function (s) { p.textContent = label(s); p.style.borderColor = (!s.signedIn || s.error) ? '#f59e0b99' : s.pending ? '#c084fc' : '#10b98166'; };
    listeners.push(paint); paint(status());
    /* a write that waits more than a few seconds is shown as waiting; re-check each 5 s */
    setInterval(function () { paint(status()); }, 5000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPill); else mountPill();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startCapture); else startCapture();

  window.CloudSync = { ready: ready, signIn: signIn, signOut: signOut, status: status, recordAnswer: recordAnswer,
    recent: recent, countToday: countToday, onChange: function (f) { listeners.push(f); f(status()); }, day: day, device: device };
})();
