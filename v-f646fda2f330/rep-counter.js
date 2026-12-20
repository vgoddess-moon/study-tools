/* rep-counter.js — counts every question she answers: per day, per page, and how many times
   she has seen each question. Loaded by weak-tracker.js (so it reaches every quiz page that
   has the weak tracker) and by int-reps.html, which shows the numbers.

   WHAT COUNTS: a card that turns answered-correct / answered-wrong / answered-partial after a
   real tap or keypress. Saved answers that resume.js restores after a reload do NOT count
   (same guard the weak tracker uses). Undo (.q-undo) takes the rep back off.

   STORAGE: localStorage "repLog"
     { v:1,
       dev: { <deviceId>: { ts, d:{ "YYYY-MM-DD": { page: n } }, s:{ page: { questionHash: timesSeen } } } },
       sa:  { "YYYY-MM-DD": [saundersCount, editedAt] },   // typed in by hand on int-reps.html
       cal: { start:"YYYY-MM-DD", done:{ "w1d1":1 } } }    // 6-week Saunders calendar ticks
   Each device writes only its own dev[...] section, so merging a phone and an iPad (RC1 code on
   int-reps.html) adds them up without double counting. Device id: localStorage "repDev". */
(function(){
'use strict';
if(window.RepLog)return;
var KEY='repLog',DK='repDev';

function dev(){
  try{var d=localStorage.getItem(DK);if(!d){d='d'+Math.random().toString(36).slice(2,9);localStorage.setItem(DK,d);}return d;}
  catch(e){return 'd0';}
}
function blank(){return {v:1,dev:{},sa:{},cal:{}};}
function load(){
  try{var o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&o.dev){o.sa=o.sa||{};o.cal=o.cal||{};return o;}}catch(e){}
  return blank();
}
function save(o){try{localStorage.setItem(KEY,JSON.stringify(o));return true;}catch(e){return false;}}
function pad(n){return ('0'+n).slice(-2);}
function day(d){d=d||new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function hash(s){
  s=String(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  var h=2166136261;
  for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
  return h.toString(36)+s.length.toString(36);
}
function pageName(){return (location.pathname||'').split('/').pop()||'index.html';}

function bump(pg,k,dd,delta){
  var o=load(),id=dev(),m=o.dev[id]||(o.dev[id]={ts:0,d:{},s:{}});
  var dm=m.d[dd]||(m.d[dd]={});
  dm[pg]=Math.max(0,(dm[pg]||0)+delta);
  if(!dm[pg])delete dm[pg];
  var sm=m.s[pg]||(m.s[pg]={});
  sm[k]=Math.max(0,(sm[k]||0)+delta);
  if(!sm[k])delete sm[k];
  m.ts=Date.now();
  save(o);
}

/* ---- reading ---- */
function ours(o,dd){            // questions answered on our pages that day, all devices
  var n=0;
  Object.keys(o.dev).forEach(function(id){var dm=o.dev[id].d[dd];if(dm)Object.keys(dm).forEach(function(p){n+=dm[p];});});
  return n;
}
function saunders(o,dd){return o.sa[dd]?o.sa[dd][0]:0;}
function byPage(o,dd){
  var out={};
  Object.keys(o.dev).forEach(function(id){var dm=o.dev[id].d[dd];if(dm)Object.keys(dm).forEach(function(p){out[p]=(out[p]||0)+dm[p];});});
  return out;
}
function seen(o,pg){             // {hash: times} summed over devices
  var out={};
  Object.keys(o.dev).forEach(function(id){var sm=o.dev[id].s[pg];if(sm)Object.keys(sm).forEach(function(k){out[k]=(out[k]||0)+sm[k];});});
  return out;
}
function setSaunders(dd,n){
  var o=load();n=Math.max(0,Math.round(+n||0));
  o.sa[dd]=[n,Date.now()];save(o);return n;
}

/* ---- sync between devices ---- */
function exportCode(){return 'RC1:'+btoa(unescape(encodeURIComponent(JSON.stringify(load()))));}
function merge(a,b){
  var out=blank();
  [a,b].forEach(function(src){
    if(!src||!src.dev)return;
    Object.keys(src.dev).forEach(function(id){
      var e=src.dev[id],cur=out.dev[id];
      if(!cur||(e.ts||0)>(cur.ts||0))out.dev[id]=e;
    });
    Object.keys(src.sa||{}).forEach(function(dd){
      var e=src.sa[dd],cur=out.sa[dd];
      if(!cur||(e[1]||0)>(cur[1]||0))out.sa[dd]=e;
    });
    var c=src.cal||{};
    if(c.start&&(!out.cal.start||(c.st||0)>(out.cal.st||0))){out.cal.start=c.start;out.cal.st=c.st||0;}
    out.cal.done=out.cal.done||{};
    Object.keys(c.done||{}).forEach(function(k){out.cal.done[k]=1;});
  });
  return out;
}
function importCode(str){
  str=String(str||'').trim();
  if(str.indexOf('RC1:')!==0)throw new Error('That is not a rep-counter code (it starts with RC1:).');
  var remote=JSON.parse(decodeURIComponent(escape(atob(str.slice(4)))));
  var m=merge(load(),remote);
  if(!save(m))throw new Error('Browser storage is full.');
  return m;
}

window.RepLog={KEY:KEY,load:load,save:save,day:day,hash:hash,ours:ours,saunders:saunders,byPage:byPage,
  seen:seen,setSaunders:setSaunders,exportCode:exportCode,importCode:importCode,merge:merge,device:dev};

/* ---- the little "today" pill on quiz pages ---- */
var pill=null;
function updatePill(){
  if(!document.body||!document.querySelector('.q-card'))return;
  var o=load(),dd=day(),n=ours(o,dd)+saunders(o,dd);
  if(!pill){
    pill=document.createElement('a');pill.id='repPill';pill.href='int-reps.html';pill.title='Questions answered today (all pages + Saunders)';
    pill.style.cssText='position:fixed;right:.6rem;top:.6rem;z-index:9996;background:#0c1a14ee;border:1px solid #10b98166;'
      +'color:#6ee7b7;padding:.3rem .65rem;border-radius:999px;font:700 .74rem system-ui,sans-serif;text-decoration:none;'
      +'box-shadow:0 2px 10px rgba(0,0,0,.45)';
    document.body.appendChild(pill);
  }
  pill.textContent=n+' today';
}

/* ---- observer (mirrors weak-tracker.js) ---- */
function start(){
  if(!window.MutationObserver||!document.body)return;
  var active=false;
  ['pointerdown','touchstart','keydown','click'].forEach(function(ev){
    document.addEventListener(ev,function(e){
      if(window.__rsReplaying)return;
      active=true;
      if(ev==='click'&&e.target&&e.target.closest){
        var u=e.target.closest('.q-undo'),card=u&&u.closest('.q-card');
        if(card)card._rcUndo=true;
      }
    },true);
  });
  function answered(c){var l=c.classList;return l.contains('answered-correct')||l.contains('answered-wrong')||l.contains('answered-partial');}
  function handle(card){
    // Restored answers (resume.js replay, or a page restoring before the first real tap) are marked
    // as already counted, so a later class change on that card never counts it a second time (12/20).
    if(window.__rsReplaying||!active){if(answered(card)&&!card._rc)card._rc={restored:1};return;}
    var has=answered(card);
    if(has&&!card._rc&&active){
      var st=card.querySelector('.q-stem');
      var text=st?st.textContent.replace(/\s+/g,' ').trim():'';
      if(!text)return;
      card._rc={pg:pageName(),k:hash(text),dd:day()};
      bump(card._rc.pg,card._rc.k,card._rc.dd,1);
      updatePill();
    }else if(!has&&card._rc){
      if(card._rcUndo&&!card._rc.restored){bump(card._rc.pg,card._rc.k,card._rc.dd,-1);updatePill();}
      card._rc=null;card._rcUndo=false;
    }
  }
  new MutationObserver(function(muts){
    for(var i=0;i<muts.length;i++){var t=muts[i].target;if(t.classList&&t.classList.contains('q-card'))handle(t);}
  }).observe(document.body,{attributes:true,attributeFilter:['class'],subtree:true});
  updatePill();
  setTimeout(updatePill,1500);   // cards may render after load
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
/* Cloud sync rides along from here too (12/15), so pages that load rep-counter.js directly
   (int-reps, bank pages, anchor cases, HESI review) sync as well. Never on share/ pages. */
if(!window.CloudSync&&!window.__csLoading&&!/\/share\//.test(location.pathname)){window.__csLoading=true;var _cs=document.createElement('script');_cs.src='cloud-sync.js';document.head.appendChild(_cs);}
