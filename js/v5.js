'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const solo = new URLSearchParams(location.search).get('solo') === '1';
  const get = key => { if (solo) return null; try { return localStorage.getItem(`nitzanim_v1_${key}`); } catch { return null; } };
  const send = name => document.dispatchEvent(new Event(name));
  const beep = detail => document.dispatchEvent(new CustomEvent('lab:feedback',{detail}));
  const buzz = () => { if (!reduce.matches) try { navigator.vibrate?.(32); } catch { /* unsupported */ } };
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    if (tag === 'button') node.type = 'button';
    return node;
  }
  function teamName() {
    let raw = get('team_name');
    try { const decoded = JSON.parse(raw); raw = typeof decoded === 'string' ? decoded : typeof decoded === 'object' && decoded ? decoded.teamName || decoded.text : raw; } catch { /* plain name */ }
    return typeof raw === 'string' ? raw.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,60) : '';
  }
  function refreshHeader() {
    const raw = get('team_name'), start = raw && raw === get('hub_registered_team') ? Number(get('start_time')) : NaN, now = Date.now();
    const valid = Number.isSafeInteger(start) && start >= 946684800000 && start <= now;
    const allSaved = valid && window.RaceFreeEntry?.localCompletionCount?.() === 6;
    const finish = $('race-local-finish');
    $('race-timer').hidden = !valid || allSaved;
    if (finish.hidden === allSaved) {
      finish.hidden = !allSaved;
      $('race-local-finish-status').textContent = allSaved ? '6 מתוך 6 שמורות במכשיר. את הזמן לדירוג בדקו בחיבור לרשת:' : '';
    }
    if (valid && !allSaved) {
      const sec=Math.floor((now-start)/1000), mins=Math.floor(sec/60);
      $('race-time').textContent = `${mins}:${String(sec%60).padStart(2,'0')}`;
    } else $('race-time').textContent = '';
    const team = teamName();
    const greeting = team ? `ברוכות הבאות, ${team}. ניצי כאן איתכן במעבדת Python.` : 'ניצי כאן איתכן במעבדת Python.';
    if ($('team-welcome').textContent !== greeting) $('team-welcome').textContent = greeting;
  }
  refreshHeader(); setInterval(refreshHeader,1000);
  for (const event of ['race:registration','race:station-complete','pageshow','storage']) window.addEventListener(event, refreshHeader);
  const splash = $('v5-splash');
  try {
    if (!sessionStorage.getItem('nitzanim_v5_station06_splash')) {
      sessionStorage.setItem('nitzanim_v5_station06_splash','1');
      if (!reduce.matches) { splash.hidden = false; setTimeout(() => { splash.hidden = true; },1100); }
    }
  } catch { /* skip when session storage is blocked */ }
  splash.addEventListener('click', () => { splash.hidden = true; });
  reduce.addEventListener('change', () => { if (reduce.matches) splash.hidden = true; });

  const claim = all('.debug-claim'), options = all('.debug-pick');
  let debugDone = false;
  function renderDebug() {
    $('debug-choice').disabled = debugDone || !claim.every(button => button.getAttribute('aria-pressed') === 'true');
    $('predict-card').hidden = !debugDone;
    for (const b of claim) b.disabled = debugDone;
    const status = $('debug-status');
    if (!debugDone && status.firstElementChild) status.replaceChildren();
    if (debugDone && !status.firstElementChild) {
      const correction = element('code', 'battery = battery + 3'); correction.dir = 'ltr';
      const trace = element('code', '7 + 3 = 10'); trace.dir = 'ltr';
      status.replaceChildren('תיקון בשורה 2: ', correction, '. עכשיו החישוב הוא ', trace, ', וזה הערך שמודפס בשורה 3.');
    }
  }
  claim.forEach(button => button.addEventListener('click', () => {
    const picked = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed',String(picked)); button.textContent = picked ? `שורה ${button.dataset.line} שלי ✓` : `אני על שורה ${button.dataset.line}`;
    renderDebug();
  }));
  options.forEach((button,i) => button.addEventListener('click', () => {
    if (i === 1) { send('lab:team-debug'); beep(660); $('predict-main-change').focus(); }
    else $('debug-status').textContent = 'זו לא השורה שבה החישוב משתנה. קראו את השורות שוב יחד.';
  }));
  function predictor(id, variants, afterRun) {
    const host = $(id); host.className = 'v5-predict';
    const selection = element('select'); selection.id = `${id}-change`;
    const changeLabel = element('label','מה נשנה בקוד?'); changeLabel.htmlFor=selection.id;
    selection.append(new Option('בחרו שינוי',''),...variants.map((variant,i) => new Option(variant.label,String(i))));
    const source = element('pre'); source.dir = 'ltr';
    const prediction = element('input', '', 'input'); prediction.id = `${id}-guess`; prediction.dir = 'ltr'; prediction.inputMode = 'numeric'; prediction.maxLength = 8;
    const guessLabel = element('label','איזה מספר יודפס?'); guessLabel.htmlFor=prediction.id;
    const run = element('button','הריצו את הדוגמה','primary'); run.id=`${id}-run`;
    const result = element('output'); result.setAttribute('role','status'); result.id=`${id}-result`;
    const actions = element('div','','controls'); actions.append(run);
    const trace = element('details', '', 'ux-more'); trace.id = `${id}-trace`;
    const steps = element('ol', '', 'ux-steps');
    trace.append(element('summary','עקבו אחרי החישוב, צעד צעד'), steps);
    host.append(changeLabel, selection, source, guessLabel, prediction, actions, result, trace);
    function clearResult() {
      result.textContent=''; trace.open=false; trace.hidden=true; steps.replaceChildren();
    }
    function update() {
      const variant = selection.value === '' ? null : variants[Number(selection.value)];
      source.textContent = (variant || variants[0]).source(!variant);
      prediction.disabled = !variant;
      run.disabled = !variant || !/^[+-]?\d+$/.test(prediction.value.trim());
      return variant;
    }
    selection.addEventListener('change', () => { prediction.value=''; clearResult(); update(); });
    prediction.addEventListener('input', () => { clearResult(); update(); });
    run.addEventListener('click', () => {
      const variant = update();
      if (run.disabled || !variant) return;
      const {actual, lines} = variant.trace();
      const correct = Number(prediction.value) === actual;
      const headline = `הפלט: ${actual}. ${correct ? 'הניבוי תואם!' : 'הניבוי לא תאם הפעם.'}`;
      result.textContent = headline;
      if (correct) result.append(`\n${variant.reason}`);
      else {
        const calculation = element('bdi',lines.at(-2)[1].replaceAll(' ','\u00a0')); calculation.dir='ltr';
        const guess = element('bdi',String(Number(prediction.value))); guess.dir='ltr';
        result.append('\nהשוו את הניחוש ', guess, ' לחישוב: ', calculation);
      }
      steps.replaceChildren(...lines.map(([label, expression]) => {
        const li = element('li',`${label}: `);
        const code = element('code',expression); code.dir='ltr'; li.append(code);
        return li;
      }));
      trace.hidden=false;
      beep(correct ? 775 : 405); afterRun?.();
    });
    function reset() { selection.value=''; prediction.value=''; clearResult(); update(); }
    reset(); return reset;
  }
  const resetMain = predictor('predict-main',[2,4].map(n=>({label:`החליפו את 3 ב־${n}`,source:original=>`battery = 5\nprint(battery * ${original ? 3 : n})`,trace:()=>({actual:5*n,lines:[['שומרות ערך במשתנה','battery = 5'],['מחשבות את הכפל',`5 * ${n} = ${5*n}`],['מדפיסות את התוצאה',String(5*n)]]}),reason:`מכפילות 5 ב־${n}.`})),()=>send('lab:team-predict'));
  function traceLoop(nums) {
    let score = 1;
    const lines = [['מתחילות עם הערך','score = 1']];
    nums.forEach((n,i) => {
      const before = score; score = before * 2 + n;
      lines.push([`סיבוב ${i+1}`,`${before} * 2 + ${n} = ${score}`]);
    });
    lines.push(['מדפיסות את התוצאה',String(score)]);
    return {actual:score,lines};
  }
  const resetBonus = predictor('predict-bonus',[[2,4,1],[4,2,1]].map((nums,i)=>({label:i ? 'התחילו ב־4' : 'שימו 4 לפני 1',source:original=>`score = 1\nfor n in [${(original ? [2,1,4] : nums).join(', ')}]:\n    score = score * 2 + n\nprint(score)`,trace:()=>traceLoop(nums),reason:'בכל סיבוב מכפילות את הסכום הקודם ב־2, ואז מוסיפות את המספר הבא. המספרים הראשונים משפיעים על יותר סיבובים.'})));
  document.addEventListener('lab:team-state', event => {
    debugDone = event.detail.debug; renderDebug(); $('team-next').hidden = !event.detail.prediction;
  });
  document.addEventListener('lab:demo-state', () => {
    for (const b of claim) { b.setAttribute('aria-pressed','false'); b.textContent=`אני על שורה ${b.dataset.line}`; }
    resetMain(); $('debug-status').textContent='';
  });
  $('bonus-open').addEventListener('click', () => { resetBonus(); $('v5-bonus').showModal(); });
  $('bonus-close').addEventListener('click', () => $('v5-bonus').close());

  const trivia = [
    ['מאיזה אינדקס מתחילה רשימה בפייתון?', ['0','1','תלוי באורך'],0],
    ['איזו פקודה שולחת ערך בחזרה מהפונקציה?', ['print','return','append'],1],
    ['מה עושה print בפייתון?', ['מוחקת משתנה','שומרת קובץ','מציגה פלט'],2]
  ];
  let triviaTimer;
  const triviaDialog=$('v5-trivia');
  function closeTrivia() { if(triviaDialog.open) triviaDialog.close(); }
  $('trivia-skip').addEventListener('click',closeTrivia);
  triviaDialog.addEventListener('close',()=>{
    clearInterval(triviaTimer);
    if (!reduce.matches) { $('finish').classList.add('v5-arrive'); setTimeout(()=>$('finish').classList.remove('v5-arrive'),340); }
  });
  document.addEventListener('lab:pass-code', () => {
    const [question,items,answer] = trivia[Math.floor(Math.random()*trivia.length)];
    const end=Date.now()+10000;
    $('trivia-question').textContent = question; $('trivia-status').textContent=''; $('trivia-clock').textContent='10 שניות';
    const buttons = items.map((item,i) => {
      const b = element('button',item,'secondary'); b.dir='auto';
      b.addEventListener('click', () => {
        for (const option of buttons) option.disabled = true;
        $('trivia-status').textContent = i===answer ? 'נכון!' : `התשובה: ${items[answer]}`;
        $('trivia-skip').textContent = 'חזרו לתעודה'; $('trivia-skip').focus();
      }); return b;
    });
    $('trivia-choices').replaceChildren(...buttons); $('trivia-skip').textContent = 'דלגו וחזרו לתעודה';
    triviaDialog.showModal(); buzz();
    triviaTimer = setInterval(() => {
      const left = Math.ceil((end-Date.now())/1000);
      if (left <= 0) closeTrivia(); else $('trivia-clock').textContent=`${left} שניות`;
    },200);
  });
  $('secret-form').addEventListener('submit',event=>{
    event.preventDefault();
    if ($('secret-word').value.normalize('NFC').trim() !== 'ניצנים') {
      $('secret-status').textContent = 'זה עוד לא התחבר. בדקו שיש שש אותיות, לפי סדר התחנות.'; return;
    }
    $('secret-status').textContent='';
    const team=teamName();
    $('surprise-message').textContent = team ? `כל הכבוד, ${team}! שש תחנות, שש אותיות, מסע אחד שעשיתן יחד.` : 'שש תחנות, שש אותיות, מסע אחד שעשיתן יחד. כל הכבוד!';
    $('v5-surprise').showModal(); buzz();beep(880);
    if (!reduce.matches) $('v5-surprise').animate([{opacity:.4,transform:'scale(.94)'},{opacity:1,transform:'none'}],{duration:350});
  });
  $('surprise-close').addEventListener('click',()=>$('v5-surprise').close());

  const journey=$('v5-journey'), photo=$('journey-photo');
  const stations=['כספת ניצנים','קליק קבוצתי','מכבש מניפסטים','קיר הקולות של ניצנים','מעגל האמון והקול','מעבדת Python'];
  const colors=['#FFD400','#F48FB1','#7C6BF0','#2E7D5B','#FF8A5C','#4DD0E1'];
  let photoURL='', photoRevision=0, demo=false;
  document.addEventListener('lab:demo-state',event=>{demo=event.detail;});
  function clearPhoto() {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL=''; photo.hidden=true; photo.removeAttribute('src');
  }
  function showPhoto(blob, fromStation, revision) {
    if (!journey.open || revision !== photoRevision) return;
    clearPhoto();
    if (!(blob instanceof Blob) || !/^image\/(png|jpeg|webp)$/.test(blob.type) || blob.size > 25*1024*1024) {
      $('journey-file-status').textContent='בחרו תמונת PNG, JPG או WebP בגודל עד 25 מ״ב.'; return;
    }
    photoURL=URL.createObjectURL(blob); photo.src=photoURL; photo.hidden=false;
    $('journey-file-status').textContent=fromStation ? 'הכרטיס שנשמר אצלכן בתחנה 02.' : 'התמונה המקומית מוצגת.';
  }
  photo.addEventListener('error',()=>{clearPhoto();$('journey-file-status').textContent='אי אפשר לפתוח את התמונה הזו. נסו קובץ אחר.';});
  function readStationPhoto(team, revision) {
    if (!team || demo || !window.indexedDB) return;
    let req;
    try { req=indexedDB.open('nitzanim_v5_journey',1); } catch { return; }
    req.onupgradeneeded = () => req.transaction.abort();
    req.onsuccess = () => {
      const db=req.result;
      try {
        const tx=db.transaction('artifacts','readonly');
        const lookup=tx.objectStore('artifacts').get('station02-photo');
        lookup.onsuccess=()=> {
          const record=lookup.result;
          if (record?.team === team && teamName() === team && !demo) showPhoto(record.blob,true,revision);
        };
        tx.oncomplete=tx.onabort=()=>db.close();
      } catch { db.close(); }
    };
  }
  $('journey-open').addEventListener('click',()=>{
    $('journey-team').textContent=teamName()||$('cert-name').value.trim()||'הצוות שלנו';
    $('journey-duration').textContent=$('cert-duration').textContent;
    $('journey-manifesto').textContent=$('cert-manifesto').textContent;
    $('journey-badges').replaceChildren(...stations.map((station,i)=>{
      const done=get(`station0${i+1}_complete`)==='true';
      const li=element('li',`${station}: ${done ? 'הושלמה' : 'אין סימון סיום'}`);
      li.dataset.done=String(done); li.style.setProperty('--badge-color',colors[i]); return li;
    }));
    $('journey-file-status').textContent=''; $('journey-file').value=''; clearPhoto(); journey.showModal();
    readStationPhoto(teamName(),++photoRevision);
  });
  $('journey-file').addEventListener('change',()=>{
    const file=$('journey-file').files[0];
    if(file) showPhoto(file,false,++photoRevision);
  });
  journey.addEventListener('close',()=>{photoRevision++;clearPhoto();});
  $('journey-close').addEventListener('click',()=>journey.close());
  function print(mode) { document.body.dataset.v5Print=mode; try { window.print(); } finally { delete document.body.dataset.v5Print; } }
  $('journey-print').addEventListener('click',()=>print('journey'));
  $('paper-print').addEventListener('click',()=>print('paper'));
  const data=JSON.parse($('challenges-v3').textContent);
  const printPythonValue = value => typeof value === 'boolean' ? (value ? 'True' : 'False') : JSON.stringify(value);
  $('paper-checks').replaceChildren(...data.checks.filter(check=>[2,5,7].includes(check.id)).map((check,i)=>{
    const node=element('article'), pre=element('pre',check.code);pre.dir='ltr';
    const title=check.id === 7 ? check.title.replace(/^ניווט ב׳:\s*/, 'ניווט: ') : check.title;
    node.append(element('strong',`${i+1}. ${title}`),element('p',check.prompt),pre);
    if (Array.isArray(check.options)) node.append(element('p',check.options.join(' · ')));
    if (check.tests) for (const [args, expected] of check.tests) node.append(element('p',`קלט: ${JSON.stringify(args)} | צפוי: ${printPythonValue(expected)}`));
    if (check.grid) {
      const g=check.grid, map=element('pre');map.dir='ltr';
      const same=(point,r,c)=>point[0]===r&&point[1]===c;
      map.textContent=Array.from({length:g.rows},(_,r)=>Array.from({length:g.cols},(_,c)=>{
        if (same(g.start,r,c)) return 'S'; if (same(g.charge,r,c)) return '+';
        if (same(g.collect,r,c)) return '*'; if (same(g.target,r,c)) return 'T';
        return g.blocked.some(point=>same(point,r,c))?'X':'·';
      }).join(' ')).join('\n');
      node.append(map,element('p',`S התחלה · + טעינה · * איסוף · T יעד · X קיר. בדיוק ${g.steps} צעדים.`));
    }
    return node;
  }));

  // Only the nickname and station number go to the existing public event service.
  const progressURL = 'https://dqskpereaqhyyqgpgmkz.supabase.co/rest/v1/race_progress';
  const progressKey = "sb_publishable_a5njpQB-JT1mu4XW_8jHSw_cD2bUQ7f";
  const deadline=()=> typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(4500) : undefined;
  const headers={apikey:progressKey, 'Content-Type':'application/json'};
  let countRevision=0, sent=false, pendingBadge=false;
  const stampMap=()=>{
    const node=document.querySelector('.map-node[aria-current=step][data-done=true]');
    if (pendingBadge && $('race-map').open && node) {pendingBadge=false;node.classList.add('v5-map-stamp');}
  };
  $('race-map').addEventListener('toggle',stampMap);
  async function countTeams() {
    const current=++countRevision;
    $('race-global').hidden=true;
    if (solo || !navigator.onLine || location.protocol==='file:') return;
    try {
      const teams=new Map(), signal=deadline();
      let after=0, finished=false;
      for (let page=0;page<15;page++) {
        const response=await fetch(`${progressURL}?select=id,team_name,station&order=id.asc&limit=500&id=gt.${after}`,{headers,signal,cache:'no-store'});
        if (!response.ok) return;
        const rows=await response.json();
        if (!Array.isArray(rows)) return;
        for (const row of rows) if (typeof row.team_name==='string' && row.team_name !== 'קבוצה' && Number.isInteger(row.station) && row.station>=1 && row.station<=6) {
          teams.set(row.team_name,(teams.get(row.team_name)||0) | (1 << (row.station-1)));
        }
        if (rows.length<500) {finished=true;break;}
        after=Number(rows[rows.length-1].id);if(!Number.isSafeInteger(after)) return;
      }
      if (!finished || current!==countRevision || !navigator.onLine) return;
      const count=[...teams.values()].filter(mask=>mask===63).length;
      $('race-global').textContent=`${count} קבוצות כבר סיימו את המרוץ`; $('race-global').hidden=false;
    } catch { /* optional: the race remains playable */ }
  }
  document.addEventListener('lab:confirmed-completion',()=>{
    window.dispatchEvent(new Event('race:station-complete'));
    $('cert-stamp').classList.add('v5-slam'); pendingBadge=true; stampMap();
    buzz();
    if (sent || demo || !navigator.onLine || location.protocol==='file:') return;
    sent=true;
    fetch(progressURL,{method:'POST',headers:{...headers,Prefer:'return=minimal'},body:JSON.stringify({team_name:window.RaceFreeEntry?.progressTeam() || 'קבוצה',station:6}),keepalive:true,signal:deadline()})
      .then(response=>{if(response.ok) void countTeams();}).catch(()=>{});
  });
  countTeams(); addEventListener('online', countTeams); addEventListener('offline', countTeams);
})();

// A quiet, contextual two-step hint. Delayed until a team stays on a task.
(function timedHints() {
  'use strict';
  const phases = [
  {
    "selector": "#view-pulse",
    "hints": [
      "הסתכלו על הסימון שזז. חכו שיגיע לאזור המסומן לפני הלחיצה.",
      "ספרו בקול בקצב קבוע, ואז נסו שוב. לא צריך ללחוץ בכל רגע."
    ]
  },
  {
    "selector": "#view-team",
    "hints": [
      "קראו שורה אחת בכל פעם. כל אחת יכולה להסביר מה השורה שלה עושה.",
      "עקבו אחרי שינוי אחד בערך והעריכו מה יודפס לפני שמריצים."
    ]
  },
  {
    "selector": "#view-python",
    "hints": [
      "מצאו מה השאלה מבקשת לדעת: מה יודפס, מה משתנה, או איזו שורה מתקנת את הבעיה.",
      "רשמו לעצמכן את ערך המשתנה אחרי כל שורה. אל תבחרו תשובה לפני שבדקתן את הפעולה האחרונה."
    ]
  },
  {
    "selector": "#view-arcade",
    "hints": [
      "המסלול כבר נתון. בדקו מה התנאי צריך להגיד כדי לבחור רק יהלומים.",
      "בדקו בהודעה אחרי הרצה מה נכנס לרשימה. מה צריך לקרות כש־tile הוא יהלום?"
    ]
  }
];
  const main = document.querySelector('main');
  if (!main) return;
  const block = document.createElement('div');
  block.id = 'station-hint'; block.hidden = true;
  const button = document.createElement('button');
  button.className = 'secondary'; button.type = 'button'; button.setAttribute('aria-controls', 'station-hint-copy');
  const text = document.createElement('p');
  text.id = 'station-hint-copy'; text.setAttribute('role', 'status');
  block.append(button, text);
  let current, host, index, timer, syncPending = false;
  function visible(selector) {
    const element = document.querySelector(selector);
    return element && !element.closest('[hidden], [inert]') && element.getClientRects().length ? element : null;
  }
  function arm() {
    clearTimeout(timer);
    if (!current || !block.hidden) return;
    timer = setTimeout(() => { if (current && host?.isConnected) block.hidden = false; }, 180000);
  }
  function sync() {
    const paused = Boolean(visible('#finish') || visible('#demo-banner'));
    const candidate = paused ? null : phases.find(({ selector }) => visible(selector));
    const nextHost = candidate && visible(candidate.host || candidate.selector);
    if (candidate === current && nextHost === host) return;
    current = candidate; host = nextHost; index = 0;
    block.hidden = true; button.textContent = 'צריכות רמז?'; text.textContent = '';
    button.removeAttribute('aria-disabled');
    if (host) host.append(block);
    arm();
  }
  button.addEventListener('click', () => {
    if (!current || index >= current.hints.length) return;
    text.textContent = current.hints[index++];
    if (index === current.hints.length) {
      button.setAttribute('aria-disabled', 'true'); button.textContent = 'קיבלתן שני רמזים';
    } else button.textContent = 'רמז נוסף';
  });
  for (const kind of ['click','input']) main.addEventListener(kind, event => {
    if (!block.contains(event.target)) arm();
  });
  new MutationObserver(() => {
    if (syncPending) return;
    syncPending = true;
    requestAnimationFrame(() => { syncPending = false; sync(); });
  }).observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'inert'] });
  sync();
})();
