/* planner-nav.js — one navigation for the whole planner (12/29 redesign, her TG 422 brief).
   Desktop (>=1024px): left sidebar. Phone/iPad: rounded bottom dock + a sheet for the rest.
   Only adds navigation: never touches quiz state, storage keys, sync or page content.
   Fixed bars a page already has at the bottom (Submit bars, the Must-Know pin) are lifted above the dock.
   Theme: follows the device; the moon button flips it (localStorage plTheme = light | dark).
   No personal data in this file (it ships unencrypted). Kill switch: localStorage plNav = '0'. */
(function () {
  'use strict';
  if (window.__plNav) return; window.__plNav = true;
  try { if (localStorage.getItem('plNav') === '0') return; } catch (e) {}
  if (/\/share\//.test(location.pathname)) return;

  try { var t = localStorage.getItem('plTheme'); if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-pl-theme', t); } catch (e) {}

  var GROUPS = [
    { id: 'today',    label: 'Today',            short: 'Today',    ic: '☀️', href: 'index.html' },
    { id: 'lead',     label: 'Leadership',       short: 'Leader',   ic: '👑', href: 'int-management.html' },
    { id: 'hesi',     label: 'HESI Exit',        short: 'HESI',     ic: '🎯', href: 'hesi.html' },
    { id: 'library',  label: 'Review Library',   short: 'Library',  ic: '📚', href: 'library.html' },
    { id: 'practice', label: 'Practice & Games', short: 'Practice', ic: '🎲', href: 'practice.html' },
    { id: 'progress', label: 'My Progress',      short: 'Progress', ic: '📈', href: 'progress.html' },
    { id: 'life',     label: 'Life',             short: 'Life',     ic: '💛', href: 'life.html' },
    { id: 'more',     label: 'More',             short: 'More',     ic: '✨',       href: 'classic.html' }
  ];
  var DOCK = ['today', 'lead', 'hesi', 'library', 'practice'];   // the rest live in the "Menu" sheet on phones

  /* which group a page belongs to (navigation only; pages keep their own URLs) */
  var RULES = [
    ['today',    /^(index|semester-calendar)\.html$/],
    ['lead',     /^(int-management|mk-quick-ref)\.html$/],
    ['hesi',     /^(hesi|int-anchor-cases|int-exit-mock|int-foundation|int-hesi-review|int-page-review|int-recall|int-hesi-bank|int-saunders-bank|ms-hesi-systems|ms-hesi-cases|ms-success-systems|mat-hesi-mock-1|mat-hesi-topics)\.html$/],
    ['progress', /^(progress|int-reps|weak-drill|advisor-plan|adv-daily-quiz-day\d)\.html$/],
    ['life',     /^(life|the-system|habit-tracker-setup|streak-fix)\.html$/],
    ['more',     /^(classic|remote-test|sync-test|testbank-map)\.html$/],
    ['library',  /^(library|.*-primer|.*-study-guide|.*-vocab-patho|body-systems|ekg-decoded|endocrine-loops|medterm-decoder|mat-fhr-veal-chop|mat-sg-answered|prelecture-ch\d+|active-recall|.*-emphasis)\.html$/],
    ['practice', /\.html$/]
  ];
  function page() { return (location.pathname.split('/').pop() || 'index.html').toLowerCase(); }
  function groupOf(p) { for (var i = 0; i < RULES.length; i++) if (RULES[i][1].test(p)) return RULES[i][0]; return 'more'; }
  var here = document.documentElement.getAttribute('data-pl-group') || groupOf(page());

  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function link(g, cls) {
    var a = el('a', { href: g.href, class: cls || 'pl-nav' }, '<span class="pl-nav-ic" aria-hidden="true">' + g.ic + '</span><span>' + (cls === 'pl-dock-a' ? g.short : g.label) + '</span>');
    if (g.id === here) a.setAttribute('aria-current', 'page');
    return a;
  }
  function isDark() {
    var t = document.documentElement.getAttribute('data-pl-theme');
    return t ? t === 'dark' : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function flipTheme() {
    var next = isDark() ? 'light' : 'dark';
    document.documentElement.setAttribute('data-pl-theme', next);
    try { localStorage.setItem('plTheme', next); } catch (e) {}
    document.querySelectorAll('.pl-theme').forEach(function (b) { b.textContent = isDark() ? '☀️ Light' : '🌙 Dark'; });
  }

  function mount() {
    if (document.querySelector('.pl-side')) return;
    document.documentElement.classList.add('pl-has-nav');
    var side = el('nav', { class: 'pl-side', 'aria-label': 'Planner' });
    side.appendChild(el('a', { class: 'pl-brand', href: 'index.html' }, 'my planner'));
    GROUPS.forEach(function (g) { side.appendChild(link(g)); });
    var foot = el('div', { class: 'pl-foot' });
    var tb = el('button', { class: 'pl-theme', type: 'button' }, isDark() ? '☀️ Light' : '🌙 Dark');
    tb.addEventListener('click', flipTheme); foot.appendChild(tb); side.appendChild(foot);

    var dock = el('nav', { class: 'pl-dock', 'aria-label': 'Planner' });
    GROUPS.forEach(function (g) { if (DOCK.indexOf(g.id) >= 0) dock.appendChild(link(g, 'pl-dock-a')); });
    var menu = el('button', { type: 'button', 'aria-haspopup': 'dialog' }, '<span class="pl-nav-ic" aria-hidden="true">☰</span><span>Menu</span>');
    if (DOCK.indexOf(here) < 0) menu.setAttribute('aria-current', 'page'), menu.style.background = 'var(--pl-blush)', menu.style.color = 'var(--pl-plum)';
    dock.appendChild(menu);

    var scrim = el('div', { class: 'pl-scrim' }), sheet = el('div', { class: 'pl-sheet', role: 'dialog', 'aria-label': 'More sections' });
    sheet.appendChild(el('div', { class: 'pl-grab' }));
    GROUPS.forEach(function (g) { if (DOCK.indexOf(g.id) < 0) sheet.appendChild(link(g, 'pl-nav')); });
    var tb2 = el('button', { class: 'pl-theme pl-btn pl-ghost', type: 'button', style: 'margin:10px 10px 0' }, isDark() ? '☀️ Light' : '🌙 Dark');
    tb2.addEventListener('click', flipTheme); sheet.appendChild(tb2);
    function close() { sheet.classList.remove('pl-open'); scrim.classList.remove('pl-open'); }
    menu.addEventListener('click', function () { sheet.classList.add('pl-open'); scrim.classList.add('pl-open'); });
    scrim.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

    document.body.appendChild(side); document.body.appendChild(dock); document.body.appendChild(scrim); document.body.appendChild(sheet);
    liftBottomBars(); setTimeout(liftBottomBars, 1500); setTimeout(liftBottomBars, 4000);   /* bars some scripts add late */
    window.addEventListener('resize', liftBottomBars);
  }

  /* keep a page's own fixed bottom bars (Submit bar, Must-Know pin) above the dock on phones */
  var lifted = [];
  function liftBottomBars() {
    var phone = window.innerWidth < 1024;
    lifted.forEach(function (x) { if (x.prop === 'left') x.el.style.left = x.orig; else x.el.style.bottom = x.orig; }); lifted = [];
    if (!phone) {
      if (!document.querySelector('.pl-side')) return;
      var sw = document.querySelector('.pl-side').getBoundingClientRect().width || 248, els = document.body.querySelectorAll('*');
      for (var j = 0; j < els.length; j++) {
        var x = els[j]; if (x.closest('.pl-dock,.pl-sheet,.pl-scrim,.pl-side')) continue;
        var c2 = getComputedStyle(x); if (c2.position !== 'fixed') continue;
        var r2 = x.getBoundingClientRect(); if (!r2.width || r2.left >= sw || r2.width > window.innerWidth - sw - 40) continue;
        lifted.push({ el: x, orig: x.style.left, prop: 'left' }); x.style.left = (r2.left + sw) + 'px';
      }
      return;
    }
    var all = document.body.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.closest('.pl-dock,.pl-sheet,.pl-scrim,.pl-side')) continue;
      var cs = getComputedStyle(e);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') continue;
      var b = parseFloat(cs.bottom);
      if (isNaN(b) || b > 60 || cs.top !== 'auto' && cs.position === 'fixed' && parseFloat(cs.top) < 10 && b < 1) continue;
      lifted.push({ el: e, orig: e.style.bottom });
      e.style.bottom = (b + 84) + 'px';
    }
  }

  /* Skinned study pages (html[data-pl-skin], built by skin.py): shared scripts (glow-tab, weak-tracker,
     test-mode, timer...) inject their own <style> at run time. Re-color those the same way skin.py does.
     Only CSS text of injected <style> tags changes; never questions, storage or logic. */
  function hls2rgb(h, l, s) {
    function f(n) { var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }
  function relLum(r, g, b) { function f(v) { return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
  function mapRgb(r, g, b) {   /* same as skin.py map_rgb */
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = 0, h = 0, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    var slate = h >= 195 / 360 && h <= 235 / 360 && s < 0.5;
    if (s < 0.25 || slate || (l < 0.12 && s < 0.6)) {
      if (l < 0.15) return hls2rgb(25 / 360, 0.945 + (l / 0.15) * 0.045, 0.55);
      if (l < 0.32) return hls2rgb(340 / 360, 1 - l, 0.22);
      if (l < 0.62) return hls2rgb(330 / 360, 0.44, 0.12);
      return hls2rgb(320 / 360, Math.min(0.30, Math.max(0.10, 1.02 - l)), 0.25);
    }
    if (l <= 0.25 || (l <= 0.36 && s >= 0.35)) return hls2rgb(h, 0.955 - l * 0.25, s);
    var pink = h >= 300 / 360 && h <= 350 / 360, ns = s;
    if (l >= 0.55) ns = Math.min(s, pink ? 0.80 : 0.70);
    var nl = Math.min(l, 0.55), o;
    while (true) { o = hls2rgb(h, nl, ns); if (relLum(o[0] / 255, o[1] / 255, o[2] / 255) <= 0.17 || nl <= 0.18) break; nl -= 0.01; }
    return o;
  }
  function hex2(n) { return ('0' + n.toString(16)).slice(-2); }
  function recolorCss(css) {
    return css.replace(/(^|[^&\w])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g, function (m, pre, d) {
      if (/^(fff|ffffff)$/i.test(d)) return m;
      if (d.length < 5) d = d.split('').map(function (c) { return c + c; }).join('');
      var o = mapRgb(parseInt(d.slice(0, 2), 16), parseInt(d.slice(2, 4), 16), parseInt(d.slice(4, 6), 16));
      return pre + '#' + hex2(o[0]) + hex2(o[1]) + hex2(o[2]) + (d.length === 8 ? d.slice(6) : '');
    }).replace(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+%?)\s*)?\)/g, function (m, r, g, b, a) {
      if (+r === 255 && +g === 255 && +b === 255) return m;
      var o = mapRgb(+r, +g, +b); return a != null ? 'rgba(' + o.join(',') + ',' + a + ')' : 'rgb(' + o.join(',') + ')';
    });
  }
  function skinStyles(root) {
    (root.querySelectorAll ? root.querySelectorAll('style:not([data-pl-done])') : []).forEach(function (st) {
      st.setAttribute('data-pl-done', 'rt'); st.textContent = recolorCss(st.textContent); });
  }
  if (document.documentElement.hasAttribute('data-pl-skin')) {
    skinStyles(document);
    new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) {
      if (n.nodeType !== 1) return; if (n.tagName === 'STYLE' && !n.hasAttribute('data-pl-done')) { n.setAttribute('data-pl-done', 'rt'); n.textContent = recolorCss(n.textContent); }
      else if (n.querySelector && n.querySelector('style')) skinStyles(n); }); }); })
      .observe(document.documentElement, { childList: true, subtree: true });
  }

  /* Readability guard (skinned pages only): any text still under 4.5:1 against what is behind it gets ONLY its
     color nudged darker/lighter in the same hue. Marked data-pl-cfix and undone/re-checked whenever the element's
     class changes (answer states), so page logic and saved data are never touched. Kill switch: localStorage plFix='0'. */
  function parseRgb(sv) { var m = sv && sv.match(/[\d.]+/g); return m ? [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]] : null; }
  function lumOf(c) { return relLum(c[0] / 255, c[1] / 255, c[2] / 255); }
  function ratio(a, b) { var x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function bgOf(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var cs = getComputedStyle(e), bi = cs.backgroundImage;
      if (bi && bi !== 'none' && !/gradient/.test(bi)) return null;              // picture behind: leave it
      var c = parseRgb(cs.backgroundColor); if (c && c[3] > 0.6) return c;
      if (bi && /gradient/.test(bi)) { var g = bi.match(/rgba?\([^)]+\)/g); if (g) { var st = g.map(parseRgb).filter(function (x) { return x && x[3] > 0.6; }); if (st.length) return st; } }
    }
    return [251, 245, 239, 1];
  }
  function toHsl(c) { var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = 0, h = 0, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function fixEl(el) {
    if (el.closest('svg,.pl-side,.pl-dock,.pl-sheet,canvas')) return;
    var has = false; for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && n.nodeValue.trim().length > 1) { has = true; break; }
    if (!has || !el.offsetParent && getComputedStyle(el).position !== 'fixed') return;
    var cs = getComputedStyle(el); if (/rgba\(0, 0, 0, 0\)/.test(cs.webkitTextFillColor || '')) return;
    var c = parseRgb(cs.color), b = bgOf(el); if (!c || !b) return;
    var bs = typeof b[0] === 'number' ? [b] : b, worst = function (x) { return Math.min.apply(null, bs.map(function (y) { return ratio(x, y); })); };
    if (worst(c) >= 4.5) return;
    var avg = bs.reduce(function (a, y) { return a + lumOf(y); }, 0) / bs.length;
    var hs = toHsl(c), dark = avg < 0.25, l = hs[2], o = c;
    for (var i = 0; i < 60 && worst(o) < 4.5; i++) { l = dark ? Math.min(1, l + 0.02) : Math.max(0, l - 0.02); o = hls2rgb(hs[0], l, hs[1]); }
    el.style.setProperty('color', 'rgb(' + o.join(',') + ')'); el.setAttribute('data-pl-cfix', '1');
  }
  function fixTree(root) { if (root.nodeType !== 1) return; fixEl(root); var all = root.getElementsByTagName('*'); for (var i = 0; i < all.length; i++) fixEl(all[i]); }
  function unfixTree(root) { if (root.nodeType !== 1) return; var l = [root].concat([].slice.call(root.querySelectorAll('[data-pl-cfix]')));
    l.forEach(function (e) { if (e.hasAttribute && e.hasAttribute('data-pl-cfix')) { e.style.removeProperty('color'); e.removeAttribute('data-pl-cfix'); } }); }
  var fixOn = true; try { fixOn = localStorage.getItem('plFix') !== '0'; } catch (e) {}
  if (fixOn && document.documentElement.hasAttribute('data-pl-skin') && window.MutationObserver) {
    var pend = [], timer = null, obs = null;
    var flush = function () { timer = null; var q = pend; pend = []; q.forEach(function (n) { if (n.isConnected) { unfixTree(n); fixTree(n); } });
      if (obs) obs.takeRecords(); };      /* drop the records our own color nudges just made */
    var queue = function (n) { if (pend.indexOf(n) < 0) pend.push(n); if (!timer) timer = setTimeout(flush, 120); };
    var startFix = function () {
      fixTree(document.body);
      obs = new MutationObserver(function (ms) { ms.forEach(function (m) {
        if (m.type === 'attributes') { if (m.target.nodeType === 1) queue(m.target); }
        else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) queue(n); else if (n.parentElement) queue(n.parentElement); });
      }); }); obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'style'] });
      document.addEventListener('toggle', function (e) { if (e.target.nodeType === 1) queue(e.target); }, true);
    };
    var later = function () { setTimeout(startFix, 300); };
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
  }

  window.PlannerNav = { groups: GROUPS, groupOf: groupOf, here: here, flipTheme: flipTheme, recolorCss: recolorCss };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
