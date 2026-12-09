/* Deep links: open a page straight to a filter, tab or case from a URL.
     ?go=Cardiovascular            clicks the button whose data-f is exactly that
     ?go=tab:p8|case:thyroid       several, in order, separated by |
     ?case=thyroid                 same as go=case:thyroid
     ?tab=p8                       same as go=tab:p8
   Runs once per link per day, so a reload (or resume.js replaying her place)
   never restarts the set she is working on. Waits for resume.js to finish. */
(function () {
  'use strict';
  if (window.__dlLoaded) return; window.__dlLoaded = true;
  var qs = new URLSearchParams(location.search), steps = [];
  if (qs.get('tab')) steps.push('tab:' + qs.get('tab'));
  if (qs.get('go')) steps = steps.concat(qs.get('go').split('|'));
  if (qs.get('case')) steps.push('case:' + qs.get('case'));
  if (!steps.length) return;
  var day = new Date().toISOString().slice(0, 10), KEY = 'dl:' + location.pathname + location.search;
  try { if (localStorage.getItem(KEY) === day) return; } catch (e) {}
  function find(v) {
    var els = document.querySelectorAll('[data-f]');
    for (var i = 0; i < els.length; i++) if (els[i].getAttribute('data-f') === v) return els[i];
    return null;
  }
  var t0 = Date.now(), i = 0;
  var timer = setInterval(function () {
    if (Date.now() - t0 > 15000) { clearInterval(timer); return; }
    if (window.__rsReplaying) return;
    var el = find(steps[i]);
    if (!el) return;
    el.click(); i++;
    if (i >= steps.length) {
      clearInterval(timer);
      try { localStorage.setItem(KEY, day); } catch (e) {}
      try { window.scrollTo(0, 0); } catch (e) {}
    }
  }, 250);
})();
