/* glow-tab.js: the "glow-up" top half for Med-Surg + Maternity pages (12/15).
   Adds, above the quiz: a "Start my 10-minute focus" card + a one-tap "Who do I see first?"
   warm-up matched to the page's body system, and a small celebration when a set is finished.
   Reuses each page's own engine (applyFilter/BANKQ bank pages, primer-harness pages);
   it never changes storage keys, scores or saved answers. Integration pages carry their own copy.
   Loaded with one <script src="glow-tab.js"> line before </body>. */
(function () {
  'use strict';
  if (window.__glowTab || document.getElementById('wf')) return; window.__glowTab = 1;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var page = (location.pathname.split('/').pop() || '').toLowerCase();
  var MAT = /^mat-/.test(page);

  var css = ':root{--lilac:#c4b5fd;--lilac2:#a78bfa;--soft:#f9a8d4;--soft2:#f472b6}' +
    '.focus-hero{background:linear-gradient(160deg,#1d1526 0%,#151019 60%,#0f0c13 100%);border:1px solid #3b2d4a;border-radius:18px;padding:1.25rem;margin:0 0 1.25rem;box-shadow:0 8px 28px rgba(0,0,0,.35);text-align:left}' +
    '.focus-hero .eyebrow{font-family:"IBM Plex Mono",monospace;font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:var(--lilac)}' +
    '.focus-hero h2{font-size:1.35rem;margin:.25rem 0 .2rem;background:linear-gradient(90deg,var(--soft),var(--lilac));-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.focus-hero p{color:#cbd5e1;font-size:.92rem;margin:0 0 .9rem}' +
    '.focus-go{display:block;width:100%;min-height:56px;border:0;border-radius:14px;font:700 1.1rem "DM Sans",system-ui,sans-serif;color:#1a0b22;cursor:pointer;background:linear-gradient(90deg,var(--soft),var(--lilac));box-shadow:0 6px 20px rgba(196,181,253,.25)}' +
    'a.focus-go{text-align:center;line-height:56px;text-decoration:none}' +
    '.focus-go:focus-visible{outline:3px solid #fff;outline-offset:3px}' +
    '.focus-meta{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.6rem}' +
    '.focus-meta span{font-size:.75rem;padding:.2rem .6rem;border-radius:99px;background:#241a2e;color:#e9d5ff;border:1px solid #3b2d4a}' +
    '.wf{background:#13111a;border:1px solid #2e2538;border-radius:16px;padding:1.1rem;margin-bottom:1.5rem;text-align:left}' +
    '.wf h3{font-size:1.05rem;color:#f5d0fe;margin:0 0 .15rem}' +
    '.wf .sub{color:#94a3b8;font-size:.82rem;margin-bottom:.7rem}' +
    '.wf-opt{display:block;width:100%;text-align:left;min-height:48px;padding:.7rem .85rem;margin:.4rem 0;border-radius:12px;border:1px solid #33293f;background:#1a1622;color:#e2e8f0;font:500 .92rem "DM Sans",system-ui,sans-serif;cursor:pointer}' +
    '.wf-opt:hover{border-color:var(--lilac2)}.wf-opt[disabled]{cursor:default}' +
    '.wf-opt.pick-ok{border-color:#22c55e;background:#0f1d16}.wf-opt.pick-no{border-color:#ef4444;background:#1f1214}' +
    '.wf-cue{display:none;margin-top:.7rem;padding:.75rem .85rem;border-left:4px solid var(--lilac2);background:#1c1726;border-radius:10px;font-size:.9rem;color:#e9d5ff}.wf-cue b{color:#fff}' +
    '.wf-re{display:none;margin-top:.8rem}.wf-re .q{font-weight:700;color:#f1f5f9;margin-bottom:.3rem;font-size:.92rem}' +
    '.wf-why{display:none;margin-top:.5rem;font-size:.86rem;color:#cbd5e1}' +
    '.cheer{position:fixed;left:50%;top:4rem;max-width:92vw;text-align:center;transform:translateX(-50%);z-index:9999;background:linear-gradient(90deg,var(--soft),var(--lilac));color:#1a0b22;font:700 .95rem "DM Sans",system-ui,sans-serif;padding:.7rem 1.1rem;border-radius:99px;box-shadow:0 8px 24px rgba(0,0,0,.4);opacity:0;transition:opacity .3s}' +
    '.cheer.on{opacity:1}' +
    '.spark{position:fixed;width:8px;height:8px;border-radius:50%;pointer-events:none;z-index:9998;animation:sparkfly .9s ease-out forwards}' +
    '@keyframes sparkfly{to{transform:translate(var(--dx),var(--dy)) scale(.3);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){.spark{display:none}.cheer{transition:none}}' +
    '@media (max-width:480px){.focus-hero{padding:1rem}.focus-hero h2{font-size:1.2rem}}';
  var st = document.createElement('style'); st.id = 'glowup'; st.textContent = css; document.head.appendChild(st);

  /* ---- warm-ups: [title-keywords, options (one with ok:1), cue, reassess question, reassess options, why] ---- */
  var W = {
    resp: { o: [['COPD, SpO2 89% on 2 L (her usual)', 0], ['Asthma attack, can only say 1-2 words, almost no wheeze heard, SpO2 87%', 1], ['Pneumonia, temp 38.0 °C, on day 2 of antibiotics', 0], ['Chest tube, water level gently rising and falling with breaths', 0]],
      c: '<b>B.</b> Deciding cue: <b>a "quiet" chest + can’t talk</b> = almost no air moving (near respiratory arrest), not improvement. A is her baseline, C is expected, D is normal tidaling.',
      q: 'After the nebulizer and steroid, which finding shows it is WORKING?',
      r: [['Falls asleep, RR 10', 0], ['Speaks full sentences, SpO2 94%, RR 20', 1], ['Wheezes now loud, SpO2 still 87%', 0]],
      y: 'Full sentences + oxygen up = air is moving again. Sleepy with a slow rate = tiring out or CO2 building: escalate. Louder wheeze alone is not proof.' },
    cardio: { o: [['Heart failure on furosemide, K+ 3.9, weight down 1 kg', 0], ['Chest pain 2 h ago, pain-free now, troponin pending', 0], ['New chest pressure, sweating, BP 88/50', 1], ['Atrial fibrillation, rate 88, on apixaban', 0]],
      c: '<b>C.</b> Deciding cue: <b>chest pressure + sweating + low BP</b> = MI with the heart failing to pump (circulation, acute). A is improving, B is stable for now, D is controlled.',
      q: 'The provider and cath lab are called. Which finding says it is getting WORSE?',
      r: [['Pain 8 → 3 after nitroglycerin', 0], ['BP 88/50 → 104/66', 0], ['New crackles in both lungs, SpO2 89%', 1]],
      y: 'New crackles + falling oxygen = the left ventricle is backing up (cardiogenic shock/pulmonary edema): escalate. The other two are improving.' },
    neuro: { o: [['Parkinson’s disease, resting tremor, eating lunch', 0], ['Spinal cord injury at T4, pounding headache, BP 190/100, flushed above the injury', 1], ['After a seizure, sleepy but oriented when woken', 0], ['Migraine, resting in a dark room', 0]],
      c: '<b>B.</b> Deciding cue: <b>injury at T6 or higher + sudden high BP + headache</b> = autonomic dysreflexia (stroke risk). Sit up, then find the trigger: bladder, bowel, skin. The others are expected.',
      q: 'You sat her up and found a full bladder. Which finding shows your actions WORKED?',
      r: [['Bladder emptied, BP 190/100 → 136/84, headache easing', 1], ['Still flushed, BP 200/110', 0], ['Lying flat to rest, headache the same', 0]],
      y: 'Removing the trigger + BP coming down = working. Lying flat is the wrong position (keep her upright).' },
    sensory: { o: [['Day 1 after cataract surgery, mild scratchy feeling', 0], ['Ménière’s disease, ringing in the ears (her usual)', 0], ['Age-related hearing loss, asks you to repeat', 0], ['Glaucoma history, sudden severe eye pain, halos around lights, vomiting', 1]],
      c: '<b>D.</b> Deciding cue: <b>sudden eye pain + halos + vomiting</b> = acute angle-closure glaucoma, an emergency (pressure can cost the eye). A, B and C are expected or chronic.',
      q: 'Eye drops are in and the provider is coming. Which finding says it is getting WORSE?',
      r: [['Pain easing after the drops', 0], ['Vision dimming, pain worse, still vomiting', 1], ['Eye pressure dropping on recheck', 0]],
      y: 'Worse pain + dimming vision = pressure still crushing the optic nerve: escalate. The other two mean the drops are working.' },
    gi: { o: [['Bowel obstruction, new rigid board-like belly, HR 124, temp 38.6 °C', 1], ['Crohn’s disease, 3 soft stools today', 0], ['NG tube draining green fluid, 150 mL in 4 h', 0], ['Hepatitis A, day 3, yellow skin', 0]],
      c: '<b>A.</b> Deciding cue: <b>rigid belly + fever + fast HR</b> = perforation and peritonitis (sepsis risk). Call now; keep NPO. B, C and D are expected for the condition.',
      q: 'Fluids are running and surgery is called. Which finding says it is getting WORSE?',
      r: [['HR 124 → 96 after fluids, pain controlled', 0], ['NG output steady, same color', 0], ['BP 92/54 and lactate rising', 1]],
      y: 'Falling BP + rising lactate = septic shock starting: escalate. The other two are steady or better.' },
    endo: { o: [['Type 2 diabetes, glucose 180 before dinner', 0], ['DKA on an insulin drip, glucose 520, new K+ 3.1', 1], ['Hypothyroidism, always cold, asks for a blanket', 0], ['Addison’s disease on steroids, BP stable', 0]],
      c: '<b>B.</b> Deciding cue: <b>K+ 3.1 on an insulin drip</b>: insulin drives potassium into cells, so it keeps dropping (deadly rhythms). Insulin is held below 3.3 until K+ is replaced. The others are stable.',
      q: 'Potassium is being replaced and insulin restarted per protocol. Which finding shows it is WORKING safely?',
      r: [['Glucose 520 → 180 in 1 hour', 0], ['K+ 3.1 → 4.0, glucose falling 50-75 mg/dL per hour', 1], ['Breathing deeper and faster than before', 0]],
      y: 'Safe K+ + glucose dropping steadily = working. Dropping too fast risks brain swelling; deeper, faster breathing = acidosis is worse.' },
    renal: { o: [['CKD, BUN 40 (her usual), eating well', 0], ['UTI, burning when she urinates, on day 1 of antibiotics', 0], ['Missed dialysis, crackles, SpO2 86%, K+ 6.1', 1], ['After prostate surgery, pink urine with the bladder irrigation running', 0]],
      c: '<b>C.</b> Deciding cue: <b>missed dialysis + crackles + low SpO2 + high K+</b> = fluid overload and a heart-rhythm risk. A is her usual, B is being treated, D is expected (pink, not red with clots).',
      q: 'She went for emergency dialysis. Which finding shows it WORKED?',
      r: [['Weight up 1.5 kg from yesterday', 0], ['BP 180/100, unchanged', 0], ['Crackles clearing, SpO2 95%, K+ 4.8', 1]],
      y: 'Lungs clearing + oxygen up + safe K+ = fluid and potassium are off. Weight gain would mean more fluid on board.' },
    heme: { o: [['10 min into a blood transfusion, new back pain, chills, temp up 1.5 °C', 1], ['Sickle cell crisis, pain 5/10 on her PCA', 0], ['ITP, platelets 60,000, no bleeding', 0], ['Iron-deficiency anemia, tired', 0]],
      c: '<b>A.</b> Deciding cue: <b>back pain + chills + fever early in a transfusion</b> = hemolytic reaction. Stop the blood, keep the IV open with saline, call. The others are stable.',
      q: 'The blood is stopped and saline is running. Which finding shows it is improving?',
      r: [['Urine dark red-brown', 0], ['Urine light yellow, BP steady, back pain easing', 1], ['Temp still climbing', 0]],
      y: 'Clear urine + steady BP = the kidneys are not taking hemoglobin damage. Dark urine or a climbing temp = worse: escalate.' },
    immune: { o: [['HIV, CD4 count stable on her medicines', 0], ['Lupus flare, joint pain 4/10', 0], ['Latex allergy, no exposure today', 0], ['New IV antibiotic, throat tight, hives, wheezing', 1]],
      c: '<b>D.</b> Deciding cue: <b>throat tightness + hives + wheeze right after a new drug</b> = anaphylaxis. Stop the drug, give IM epinephrine per protocol. The others are stable.',
      q: 'IM epinephrine is given. Which finding shows it is WORKING?',
      r: [['New hoarse voice', 0], ['BP 84/50', 0], ['Breathing easier, no stridor, BP 110/70', 1]],
      y: 'Easier breathing + normal BP = working. A new hoarse voice or falling BP means it is getting worse: second dose and rapid response per protocol.' },
    msk: { o: [['Knee osteoarthritis, pain 4/10 after walking', 0], ['Tibia fracture in a cast, pain not helped by opioids, worse when you stretch the toes, tingling', 1], ['Osteoporosis, asking about calcium', 0], ['Hip replacement day 2, walking with a walker', 0]],
      c: '<b>B.</b> Deciding cue: <b>pain out of proportion + pain on passive stretch + tingling</b> = compartment syndrome (the limb is at risk within hours). Call now. The others are expected.',
      q: 'The provider is coming. Which finding says it is getting WORSE?',
      r: [['Pain 10/10, foot now pale and numb', 1], ['Pulses present, toes pink and warm', 0], ['Pain down after the cast was cut open', 0]],
      y: 'Pale + numb = blood flow and nerves are losing (late signs): emergency. The other two mean pressure is relieved.' },
    skin: { o: [['Stage 2 pressure injury, edges healing', 0], ['Psoriasis plaques on her elbows', 0], ['Face and neck burns from a house fire, hoarse voice, soot in her sputum', 1], ['Cellulitis on IV antibiotics, redness shrinking', 0]],
      c: '<b>C.</b> Deciding cue: <b>face/neck burns + hoarse voice + soot</b> = inhalation injury; the airway can swell shut. Airway first. The others are healing or chronic.',
      q: 'She is on oxygen and the airway team is called. Which finding says it is getting WORSE?',
      r: [['SpO2 96% on oxygen, talking normally', 0], ['New stridor and drooling', 1], ['Voice the same, breathing easy', 0]],
      y: 'Stridor + drooling = the airway is closing: emergency intubation. The other two are stable.' },
    labor: { o: [['Early labor, 3 cm, contractions every 5 minutes', 0], ['Late decelerations with each contraction, minimal variability', 1], ['Early decelerations while pushing', 0], ['Epidural in, BP 112/70', 0]],
      c: '<b>B.</b> Deciding cue: <b>late decels + minimal variability</b> = the baby is short on oxygen from the placenta. Turn her to her side, stop oxytocin, IV bolus, call. C is head compression (benign), A and D are normal.',
      q: 'You did the first actions. Which strip finding shows they WORKED?',
      r: [['Contractions every 1-2 minutes lasting 90 seconds', 0], ['Moderate variability back, decelerations gone', 1], ['Variability absent, baseline 100', 0]],
      y: 'Moderate variability = a well-oxygenated baby. Absent variability with a low baseline is worse; contractions that close together = too much uterine activity.' },
    postpartum: { o: [['4 h after birth, fundus firm at the navel, moderate red lochia', 0], ['Day 2, breasts full and tender', 0], ['1 day after birth, voided 400 mL', 0], ['2 h after birth, boggy fundus, soaking a pad in 15 minutes, HR 118', 1]],
      c: '<b>D.</b> Deciding cue: <b>boggy uterus + a pad soaked in 15 min + fast HR</b> = postpartum hemorrhage. Massage the fundus, call for help. The others are expected.',
      q: 'You massaged the fundus. Which finding shows it WORKED?',
      r: [['Fundus firm and midline, bleeding slowed to moderate', 1], ['Fundus firm, but a steady trickle of bright red blood', 0], ['HR 118 → 132', 0]],
      y: 'Firm + bleeding slowing = working. Firm uterus with steady bright red bleeding = likely a tear (call). A rising HR means she is still losing volume.' },
    newborn: { o: [['1 h old, blue hands and feet, pink body', 0], ['6 h old, glucose 38 mg/dL, jittery', 1], ['Day 3, mild yellow face, feeding well', 0], ['30 minutes old, breathing 52/min', 0]],
      c: '<b>B.</b> Deciding cue: <b>low glucose + jittery</b> = newborn hypoglycemia (brain fuel). Feed now or treat per protocol, keep warm. A, C and D are normal.',
      q: 'The baby fed. Which finding shows it WORKED?',
      r: [['Glucose 38 → 42, still jittery, weak suck', 0], ['Temp 36.1 °C', 0], ['Glucose 38 → 55, jitters gone', 1]],
      y: 'Glucose up + no jitters = working. A small rise with a weak suck still needs the provider; cold stress burns more glucose.' },
    prenatal: { o: [['32 weeks, mild ankle swelling at the end of the day', 0], ['10 weeks, morning nausea', 0], ['34 weeks, BP 168/112, headache, seeing spots', 1], ['28 weeks, irregular painless tightening', 0]],
      c: '<b>C.</b> Deciding cue: <b>BP 160/110 or higher + headache + vision changes</b> = severe preeclampsia (seizure and stroke risk). The others are normal pregnancy findings.',
      q: 'She is on IV magnesium. Which finding says it is getting WORSE?',
      r: [['Reflexes 2+, RR 18', 0], ['RR 10, reflexes gone, urine 20 mL/h', 1], ['BP 168/112 → 150/98', 0]],
      y: 'Slow breathing + no reflexes + low urine = magnesium toxicity: stop the magnesium, have calcium gluconate ready, call. The other two are expected or better.' },
    peds: { o: [['2-year-old with an ear infection, fussy', 0], ['6-month-old, teething, drooling', 0], ['8-year-old with asthma, peak flow in the green zone', 0], ['4-year-old, high fever, drooling, sitting forward, muffled voice', 1]],
      c: '<b>D.</b> Deciding cue: <b>drooling + tripod sitting + muffled voice + fever</b> = epiglottitis. Keep her calm on the parent’s lap; do NOT look in the throat; airway team. The others are stable.',
      q: 'The airway team is coming. Which finding says it is getting WORSE?',
      r: [['Sitting on her parent’s lap, SpO2 95%', 0], ['Getting quieter and sleepier as her SpO2 falls to 88%', 1], ['Crying, drooling the same', 0]],
      y: 'Quiet + sleepy + falling SpO2 = tiring out, not calming down: emergency. Crying means she is still moving air.' }
  };
  var KEYS = [
    ['labor', /labor|fhr|veal|fetal|intrapart|birth process|delivery/],
    ['postpartum', /postpartum|after birth|family after|lactat|breastfeed|puerper/],
    ['newborn', /newborn|neonat/],
    ['peds', /child|pediatr|peds|toddler|adolescen|infant|sensory|behavioral/],
    ['prenatal', /prenatal|pregnan|antepart|conception|fetal development|preeclam|family planning|reproductive health/],
    ['heme', /hemat|blood|anemia|sickle|leuk|lymphom|transfus|platelet|coagul|clott|cancer|oncol/],
    ['cardio', /cardi|heart|vascular|hypertens|shock|dysrhythm|ecg|coronary|hemodynam/],
    ['neuro', /neuro|stroke|brain|spinal|seizure|nerve|cognit|parkinson|sclerosis/],
    ['sensory', /eye|ear\b|ears|vision|hearing|glaucoma/],
    ['gi', /\bgi\b|gastro|bowel|liver|hepat|pancrea|nutrition|esoph|stomach|ostomy|chole|digest/],
    ['endo', /endocr|diabet|thyroid|adrenal|pituitar|hormon|loops/],
    ['renal', /renal|kidney|urinar|\baki\b|ckd|dialys/],
    ['immune', /immun|hiv|lupus|allerg|infect|sti\b|sexually/],
    ['msk', /musculo|bone|fractur|arthr|joint|ortho/],
    ['skin', /skin|integument|burn|wound|pressure inj/],
    ['resp', /respir|asthma|copd|pneumon|lung|airway|oxygen/]
  ];
  var MIX_MS = ['resp', 'cardio', 'neuro', 'gi', 'endo', 'renal', 'heme', 'immune', 'msk', 'skin', 'sensory'];
  var MIX_MAT = ['prenatal', 'labor', 'postpartum', 'newborn', 'peds'];
  function pickSys() {
    var h1 = document.querySelector('h1'), txt = ((document.title || '') + ' ' + (h1 ? h1.textContent : '')).toLowerCase();
    var order = MAT ? KEYS : KEYS.filter(function (k) { return MIX_MAT.indexOf(k[0]) < 0; });
    for (var i = 0; i < order.length; i++) if (order[i][1].test(txt)) return order[i][0];
    var pool = MAT ? MIX_MAT : MIX_MS, h = 0;
    for (var j = 0; j < page.length; j++) h = (h * 31 + page.charCodeAt(j)) >>> 0;
    return pool[h % pool.length];
  }
  function esc(s) { return String(s); }

  /* ---- which engine does this page have? ---- */
  var HARNESS = typeof window.applyBlockFilter === 'function' && typeof ALL_Q !== 'undefined';
  var BANK = !HARNESS && typeof window.applyFilter === 'function' && typeof BANKQ !== 'undefined';
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  if (HARNESS) {
    var _aq = window._activeQ, _fl = window._filterLabel;
    window._activeQ = function () { if (__filterMode === 'focus10') { var F = window.__focusIds || []; return ALL_Q.filter(function (q) { return F.indexOf(q.id) >= 0; }); } return _aq.apply(this, arguments); };
    window._filterLabel = function (m) { return m === 'focus10' ? 'Start my 10-minute focus' : _fl.apply(this, arguments); };
  }
  if (BANK) {
    var _af = window.applyFilter;
    window.applyFilter = function (m) {
      if (m !== 'focus10') return _af.apply(this, arguments);
      _af('all');
      questions = shuffle(BANKQ).slice(0, 10);
      document.querySelectorAll('.fbtn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-f') === 'focus10'); });
      var n = document.getElementById('filterNote'); if (n) n.textContent = '10-minute focus: 10 questions drawn fresh from this page. First try counts.';
      try { if (typeof _setRunLabel === 'function') _setRunLabel('focus10'); else window._runLabel = 'Start my 10-minute focus'; } catch (e) {}
      window._runLabel = 'Start my 10-minute focus'; window._filterLabel = window._runLabel;
      if (typeof buildQuiz === 'function') buildQuiz();
      var qa = document.getElementById('quizArea'); if (qa && qa.scrollIntoView) qa.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }
  function startFocus() {
    if (HARNESS) {
      window.__focusIds = shuffle(ALL_Q).slice(0, 10).map(function (q) { return q.id; });
      applyBlockFilter('focus10');
      var qa = document.getElementById('quizArea'); if (qa && qa.scrollIntoView) setTimeout(function () { qa.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    } else if (BANK) applyFilter('focus10');
  }

  /* ---- build the top half ---- */
  var tab = MAT ? 'Maternity' : 'Med-Surg';
  var hero = document.createElement('section'); hero.className = 'focus-hero'; hero.setAttribute('aria-label', 'Today’s focus');
  var n = HARNESS ? Math.min(10, ALL_Q.length) : 10;
  var btn = (HARNESS || BANK) ? '<button class="focus-go fbtn" data-f="focus10" type="button">Start my 10-minute focus</button>'
    : '<a class="focus-go" href="' + (MAT ? 'mat-hesi-topics.html' : 'ms-hesi-systems.html') + '#focus">Start my 10-minute focus</a>';
  hero.innerHTML = '<div class="eyebrow">' + tab + ' review · 10-minute focus</div>' +
    '<h2>' + ((HARNESS || BANK) ? n + ' questions from this page' : 'Quick 10 from the ' + tab + ' bank') + '</h2>' +
    '<p>' + ((HARNESS || BANK) ? 'A fresh draw every time. First try counts; name the deciding cue before you tap.' : 'Opens the ' + tab + ' HESI bank and starts 10 mixed questions.') + '</p>' + btn +
    '<div class="focus-meta"><span>⏱ ~10 min</span><span>' + n + ' Qs</span><span>Saves like every other set</span></div>';
  var sys = pickSys(), P = W[sys], wf = document.createElement('section');
  wf.className = 'wf'; wf.id = 'wf'; wf.setAttribute('aria-label', 'Who do I see first');
  var h = '<h3>Who do I see first?</h3><div class="sub">One-tap warm-up. Pick, then read the cue.</div>';
  P.o.forEach(function (o, i) { h += '<button class="wf-opt" type="button" data-ok="' + o[1] + '">' + 'ABCD'[i] + ' · ' + esc(o[0]) + '</button>'; });
  h += '<div class="wf-cue" id="wfCue">' + P.c + '</div><div class="wf-re" id="wfRe"><div class="q">' + P.q + '</div>';
  P.r.forEach(function (o) { h += '<button class="wf-opt" type="button" data-r="' + o[1] + '">' + esc(o[0]) + '</button>'; });
  h += '<div class="wf-why" id="wfWhy">' + P.y + '</div></div>';
  wf.innerHTML = h; wf.setAttribute('data-sys', sys);

  var anchor = document.querySelector('.exam-info');
  if (anchor && anchor.parentNode) { anchor.parentNode.insertBefore(hero, anchor); anchor.parentNode.insertBefore(wf, anchor); }
  else {
    var h1 = document.querySelector('h1'), after = h1; if (!h1) return;
    var nx = h1.nextElementSibling; if (nx && /^(P|DIV)$/.test(nx.tagName) && nx.textContent.length < 400 && !nx.querySelector('button,svg,.q-card')) after = nx;
    after.parentNode.insertBefore(wf, after.nextSibling); after.parentNode.insertBefore(hero, wf);
  }
  var fb = hero.querySelector('button.focus-go'); if (fb) fb.addEventListener('click', startFocus);

  var first = [].slice.call(wf.querySelectorAll('.wf-opt[data-ok]'));
  first.forEach(function (b) { b.addEventListener('click', function () {
    first.forEach(function (x) { x.disabled = true; if (x.getAttribute('data-ok') === '1') x.classList.add('pick-ok'); });
    if (b.getAttribute('data-ok') !== '1') b.classList.add('pick-no');
    document.getElementById('wfCue').style.display = 'block'; document.getElementById('wfRe').style.display = 'block';
  }); });
  var re = [].slice.call(wf.querySelectorAll('.wf-opt[data-r]'));
  re.forEach(function (b) { b.addEventListener('click', function () {
    re.forEach(function (x) { x.disabled = true; if (x.getAttribute('data-r') === '1') x.classList.add('pick-ok'); });
    if (b.getAttribute('data-r') !== '1') b.classList.add('pick-no');
    document.getElementById('wfWhy').style.display = 'block';
  }); });

  /* ---- celebration: only after a real tap (never when a saved score is restored on load) ---- */
  var lastTap = 0; document.addEventListener('pointerdown', function () { lastTap = Date.now(); }, true); document.addEventListener('keydown', function () { lastTap = Date.now(); }, true);
  function cheer(msg, k) {
    var c = document.createElement('div'); c.className = 'cheer'; c.textContent = msg; document.body.appendChild(c);
    requestAnimationFrame(function () { c.classList.add('on'); });
    setTimeout(function () { c.classList.remove('on'); setTimeout(function () { c.remove(); }, 400); }, 2600);
    if (RM) return;
    var cols = ['#f9a8d4', '#c4b5fd', '#fbcfe8', '#ddd6fe', '#fde68a'];
    for (var i = 0; i < (k || 18); i++) { var s = document.createElement('div'); s.className = 'spark';
      s.style.left = (50 + Math.random() * 10 - 5) + 'vw'; s.style.top = '88vh'; s.style.background = cols[i % cols.length];
      s.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px'); s.style.setProperty('--dy', (-80 - Math.random() * 220) + 'px');
      document.body.appendChild(s); setTimeout(function (x) { return function () { x.remove(); }; }(s), 1000); }
  }
  if (typeof window.showScore === 'function') {
    var _ss = window.showScore;
    window.showScore = function () { var r = _ss.apply(this, arguments);
      try { if (Date.now() - lastTap < 8000) { var f = (window._runLabel && /focus/i.test(window._runLabel)) || (typeof __filterMode !== 'undefined' && __filterMode === 'focus10');
        cheer(f ? 'Focus done \u{1F49C} Text me: X right, Y guessed' : 'Set finished \u{1F49C}', f ? 26 : 16); } } catch (e) {}
      return r; };
  }
  /* #focus in the link = press the focus button once the page is ready */
  if (location.hash === '#focus' && fb) { var t0 = Date.now(), iv = setInterval(function () {
    if (Date.now() - t0 > 12000) { clearInterval(iv); return; } if (window.__rsReplaying) return;
    clearInterval(iv); fb.click(); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }, 500); }
})();
