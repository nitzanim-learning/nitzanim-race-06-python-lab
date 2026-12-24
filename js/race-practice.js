'use strict';

// Practice is entirely on this screen: no storage, requests, timer, or score.
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-practice-answer], button[data-practice-skip]');
  const card = button?.closest('details[data-station-practice]');
  if (!card) return;
  const feedback = card.querySelector('[data-practice-feedback]');
  const choices = card.querySelectorAll('button[data-practice-answer]');
  if (button.hasAttribute('data-practice-skip')) {
    for (const option of choices) option.setAttribute('aria-pressed', 'false');
    if (feedback) feedback.textContent = '';
    card.open = false;
    card.querySelector('summary').focus();
    return;
  }
  for (const option of choices) option.setAttribute('aria-pressed', String(option === button));
  feedback.textContent = button.dataset.practiceAnswer === 'true'
    ? 'נכון. לרשימה ריקה אין איבר אחרון, ולכן מתקבלת IndexError במקום None.'
    : 'עוד ניסיון? חזרו לרמזים ובדקו את הבחירה.';
});

(() => {
  const suite=document.getElementById('boundary-suite');
  if(!suite) return;
  const choices=[...suite.querySelectorAll('button[data-charge]')], check=document.getElementById('suite-run');
  const status=document.getElementById('suite-status'), table=document.getElementById('suite-table');
  const selected=new Set();
  function clearResult() { table.hidden=true; table.tBodies[0].replaceChildren(); status.textContent=''; }
  function update() {
    check.disabled=selected.size!==2;
    choices.forEach(button=>button.setAttribute('aria-pressed',String(selected.has(Number(button.dataset.charge)))));
  }
  function reset() { selected.clear(); clearResult(); update(); }
  const practice=suite.parentElement.closest('details');
  const closeSuite=()=>{suite.open=false;reset();};
  suite.querySelector(':scope > summary').addEventListener('click',()=>{if(suite.open) reset();});
  suite.addEventListener('toggle',()=>{if(!suite.open) reset();});
  practice.querySelector(':scope > summary').addEventListener('click',()=>{if(practice.open) closeSuite();});
  practice.addEventListener('toggle',()=>{if(!practice.open) closeSuite();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',closeSuite);
  choices.forEach(button=>button.addEventListener('click',()=>{
    const value=Number(button.dataset.charge);
    if(selected.has(value)) selected.delete(value);
    else if(selected.size===2) { status.textContent='כבר בחרתן שתי טעינות. בטלו בחירה אחת כדי לשנות את הזוג.'; return; }
    else selected.add(value);
    clearResult(); update();
  }));
  check.addEventListener('click',()=>{
    if(check.disabled || !suite.open) return;
    let failA=false, failB=false;
    clearResult();
    for(const value of selected) {
      const expected=value>=3 && value<=7, a=value>3 && value<=7, b=value>=3 && value<7;
      const row=table.tBodies[0].insertRow();
      const heading=document.createElement('th'); heading.scope='row'; heading.textContent=String(value); row.append(heading);
      for(const output of [expected,a,b]) row.insertCell().textContent=output?'פתוח':'סגור';
      failA ||= a!==expected; failB ||= b!==expected;
    }
    table.hidden=false;
    status.textContent=failA && failB?'הבדיקות חשפו את שתי התקלות. כל ערך גבול חשף תקלה אחרת.':failA?'חשפתן את התקלה בתוכנית א׳. בדקו גם מה קורה בגבול העליון.':failB?'חשפתן את התקלה בתוכנית ב׳. בדקו גם מה קורה בגבול התחתון.':'שתי התוכניות עברו את הבדיקות האלה. בחרו ערך בדיוק באחד הגבולות.';
  });
  reset();
})();

(() => {
  const trace=document.getElementById('variable-trace');
  if(!trace) return;
  const get=id=>document.getElementById(id);
  const code=get('variable-code'), table=get('variable-table').tBodies[0], status=get('variable-status');
  const fields=[get('variable-x'),get('variable-y')];
  const check=get('variable-check'), reveal=get('variable-reveal'), restart=get('variable-reset'), guesses=get('variable-guesses');
  const initial={x:2,y:5};
  const steps=[['x','x','+','y'],['y','x','-','y'],['x','x','-','y']];
  let step=0, current={...initial};
  function addRow(label,values) {
    const row=table.insertRow(), heading=document.createElement('th');
    heading.scope='row'; heading.textContent=label; row.append(heading);
    for(const value of [values.x,values.y]) row.insertCell().textContent=String(value);
  }
  function paint() {
    code.replaceChildren(document.createTextNode(`x = ${initial.x}\ny = ${initial.y}\n`));
    for(const [i,[target,left,operator,right]] of steps.entries()) {
      const line=document.createElement(i===step?'mark':'span');
      line.textContent=`${target} = ${left} ${operator} ${right}`;
      if(i===step) line.setAttribute('aria-current','step');
      code.append(line);
      if(i<steps.length-1) code.append('\n');
    }
    guesses.hidden=check.hidden=reveal.hidden=step===steps.length;
    restart.hidden=!guesses.hidden;
    const options=[2,5,7];
    fields.forEach(field=>field.replaceChildren(new Option('בחרו ערך',''),...options.map(n=>new Option(String(n),String(n)))));
    check.disabled=true;
  }
  function reset() {
    current={...initial}; step=0; status.textContent=''; table.replaceChildren();
    addRow('פתיחה',current); paint();
  }
  function advance(show) {
    if(!trace.open || step>=steps.length || (!show && check.disabled)) return;
    const [target,left,operator,right]=steps[step];
    const value=operator==='+'?current[left]+current[right]:current[left]-current[right];
    const result={...current,[target]:value};
    const mismatch=['x','y'].filter((name,i)=>result[name]!==Number(fields[i].value));
    if(!show && mismatch.length) {
      status.textContent=mismatch.length===2?'בדקו שוב את שני הערכים לפי שורת המעקב האחרונה.':mismatch[0]===target?'בדקו שוב את החישוב עם הערכים בשורת המעקב האחרונה.':'רק המשתנה שמשמאל לסימן השווה משתנה.';
      return;
    }
    current=result; step++; addRow(`שורת עדכון ${step}`,current); paint();
    if(step===steps.length) {
      status.textContent='סיימתן. הערכים התחלפו: איקס התחיל ב־2 וסיים ב־5, וואי התחיל ב־5 וסיים ב־2.';
      restart.focus();
    } else {
      status.textContent=show?'הערכים מופיעים בטבלה. עברו לשורת העדכון הבאה.':'נכון. עברו לשורת העדכון הבאה.';
      fields[0].focus();
    }
  }
  fields.forEach(field=>field.addEventListener('change',()=>{check.disabled=fields.some(input=>!input.value);status.textContent='';}));
  check.addEventListener('click',()=>advance(false));
  reveal.addEventListener('click',()=>advance(true));
  restart.addEventListener('click',()=>{reset();fields[0].focus();});
  const practice=trace.parentElement.closest('details');
  const close=()=>{trace.open=false;reset();};
  trace.querySelector(':scope > summary').addEventListener('click',()=>{if(trace.open) reset();});
  trace.addEventListener('toggle',()=>{if(!trace.open) reset();});
  practice.querySelector(':scope > summary').addEventListener('click',()=>{if(practice.open) close();});
  practice.addEventListener('toggle',()=>{if(!practice.open) close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
  reset();
})();

(() => {
  const card=document.getElementById('compare-programs');
  if(!card) return;
  const get=id=>document.getElementById(`compare-${id}`);
  const input=get('input'), predict=get('predict'), run=get('run'), restart=get('reset');
  const table=get('table').tBodies[0], status=get('status');
  const a=x=>3*x+2, b=x=>2*(x+2);
  const repair=get('repair'), fix=get('fix'), runFix=get('fix-run'), reportFix=get('fix-status'), fixTable=get('fix-table');
  function clearFix() {reportFix.textContent='';fixTable.hidden=true;fixTable.tBodies[0].replaceChildren();}
  fix.addEventListener('change',()=>{clearFix();runFix.disabled=!fix.value;});
  runFix.addEventListener('click',()=>{
    if(!card.open || repair.hidden || runFix.disabled) return;
    const result=fix.value==='one'?(x=>3*x+3):(x=>2*x+4);
    clearFix();
    for(const x of [1,2]) {
      const row=fixTable.tBodies[0].insertRow(), head=document.createElement('th');
      head.scope='row';head.textContent=String(x);row.append(head);
      for(const value of [result(x),b(x)]) row.insertCell().textContent=String(value);
    }
    fixTable.hidden=false;
    reportFix.textContent=result(2)===b(2)?'שני הקלטים עברו. תיקנתן את הקלט שנכשל ושמרתן על הקלט שכבר עבד.':'הקלט שנכשל תוקן, אבל הקלט שעבד קודם כבר לא מתאים. נסו שינוי אחר ובדקו שוב את שניהם.';
  });
  get('a').textContent='print(3 * x + 2)';
  get('b').textContent='print(2 * (x + 2))';
  const checked=new Set();
  function addRow(x) {
    const row=table.insertRow(), heading=document.createElement('th');
    heading.scope='row'; heading.textContent=String(x); row.append(heading);
    for(const value of [a(x),b(x)]) row.insertCell().textContent=String(value);
  }
  function update() {run.disabled=!input.value || !predict.value;}
  function reset() {
    checked.clear(); table.replaceChildren(); addRow(2); input.value=predict.value='';
    Array.from(input.options).forEach(option=>{option.disabled=false;});
    get('choice').hidden=run.hidden=false; restart.hidden=true; status.textContent=''; update();
    repair.hidden=true;fix.value='';runFix.disabled=true;clearFix();
  }
  function runTest() {
    if(!card.open || run.disabled) return;
    const x=Number(input.value);
    if(![1,4].includes(x) || checked.has(x)) return;
    const same=a(x)===b(x), right=predict.value===(same?'same':'different');
    checked.add(x); input.selectedOptions[0].disabled=true; addRow(x);
    status.textContent=`${right?'נכון.':'הפעם הניבוי לא התאים.'} תוכנית א׳ מדפיסה ${a(x)}, ותוכנית ב׳ מדפיסה ${b(x)}. תוצאה זהה בקלט אחד לא מבטיחה תוצאה זהה בקלט אחר.`;
    input.value=predict.value=''; update();
    const finished=checked.size===2;
    get('choice').hidden=run.hidden=finished; restart.hidden=false;
    repair.hidden=!finished;
    if(finished) restart.focus(); else input.focus();
  }
  [input,predict].forEach(control=>control.addEventListener('change',()=>{status.textContent='';update();}));
  run.addEventListener('click',runTest);
  restart.addEventListener('click',()=>{reset();input.focus();});
  const practice=card.parentElement.closest('details'), close=()=>{card.open=false;reset();};
  card.addEventListener('toggle',()=>{if(!card.open) reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open) close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
  reset();
})();

(() => {
  const panel=document.getElementById('swap-trace');
  if(!panel) return;
  const get=id=>document.getElementById(`swap-${id}`);
  const pick=get('pick'), run=get('run'), status=get('status'), table=get('table'), body=table.tBodies[0];
  const save=['saved','x'], overwrite=['x','y'], restore=['y','saved'];
  const programs={late:[overwrite,save,restore],early:[save,overwrite,restore]};
  let step, values;
  function clear() {
    step=0; values={x:2,y:5,saved:'—'};
    status.textContent=''; table.hidden=true; body.replaceChildren();
    run.textContent='חשפו את השורה הראשונה'; run.disabled=!programs[pick.value];
  }
  function reset() { pick.value=''; clear(); }
  pick.addEventListener('change',clear);
  run.addEventListener('click',()=>{
    const program=programs[pick.value];
    if(!panel.open || !program || step>=program.length) return;
    const [dest,source]=program[step];
    values[dest]=values[source]; step++;
    const row=body.insertRow();
    for(const value of [`${dest} = ${source}`,values.x,values.y,values.saved]) {
      const cell=row.insertCell(); cell.dir='ltr'; cell.textContent=String(value);
    }
    table.hidden=false;
    if(step<program.length) {
      run.textContent='חשפו את השורה הבאה';
      status.textContent=step===1 && pick.value==='late'?'ה־2 אבד כבר בשורה הראשונה. אפשר להמשיך ולבדוק מה קרה.':`הטבלה מעודכנת אחרי שורה ${step} מתוך ${program.length}.`;
      return;
    }
    run.textContent='כל השורות נחשפו'; run.disabled=true;
    status.textContent=values.y===2?'הערכים התחלפו: שמרתן את ה־2 לפני שהערך של x השתנה.':'ה־2 אבד כבר בשורה הראשונה: x קיבל 5 לפני ששמרתן את הערך המקורי.';
  });
  const parent=panel.parentElement.closest('details');
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open) reset();});
  parent.addEventListener('toggle',()=>{if(!parent.open) close();});
  parent.querySelector('[data-practice-skip]').addEventListener('click',close);
  reset();
})();

(() => {
  const panel=document.getElementById('list-sharing');
  if(!panel) return;
  const get=id=>document.getElementById(`sharing-${id}`);
  const pick=get('mode'), code=get('code'), result=get('results'), status=get('status');
  const buttons=[...panel.querySelectorAll('[data-sharing]')];
  const statements={alias:'spare = cargo',copy:'spare = cargo.copy()'};
  const display=list=>`[${list.map(item=>`"${item}"`).join(', ')}]`;
  function paint() {
    result.hidden=true; status.textContent='';
    code.textContent=`cargo = ["map"]\n${statements[pick.value]||'# בחרו שורת קוד'}\nspare.append("lamp")\nprint(cargo)\nprint(spare)`;
    buttons.forEach(button=>{button.disabled=!statements[pick.value];});
  }
  function reset() { pick.value=''; paint(); }
  pick.addEventListener('change',paint);
  buttons.forEach(button=>button.addEventListener('click',()=>{
    if(!panel.open || button.disabled) return;
    const cargo=['map'], spare=pick.value==='alias'?cargo:cargo.slice();
    spare.push('lamp');
    get('cargo').textContent=display(cargo); get('spare').textContent=display(spare); result.hidden=false;
    const shared=cargo===spare, predictedShared=button.dataset.sharing==='yes';
    const detail=shared?'שני שמות מצביעים לאותה רשימה. השינוי מופיע בשניהם.':'נוצר עותק נפרד. הפנס נוסף רק לעותק.';
    status.textContent=`${shared===predictedShared?'נכון.':'הפלט שונה מהניבוי.'} ${detail}`;
  }));
  const practice=panel.parentElement.closest('details');
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open) reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open) close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
  reset();
})();

(() => {
  const panel=document.getElementById('boundary-check');
  if(!panel) return;
  const get=id=>document.getElementById(`boundary-${id}`);
  const box=get('fix'), status=get('status'), fixed=get('fixed-status');
  const values=[...panel.querySelectorAll('[data-boundary]')];
  const fixes=[...panel.querySelectorAll('[data-boundary-fix]')];
  function select(buttons,chosen) { buttons.forEach(button=>button.setAttribute('aria-pressed',String(button===chosen))); }
  function reset() { select(values,null); select(fixes,null); box.hidden=true; status.textContent=''; fixed.textContent=''; }
  function expected(parts) { return parts>=3; }
  function actual(parts,inclusive) { return inclusive?parts>=3:parts>3; }
  values.forEach(button=>button.addEventListener('click',()=>{
    const n=Number(button.dataset.boundary), pass=expected(n), code=actual(n,false);
    select(values,button); select(fixes,null); fixed.textContent='';
    box.hidden=pass===code;
    status.textContent=pass===code?`${n} חלקים: לפי הכלל ולפי הקוד ${code?'אפשר':'אי אפשר'} לבנות. נסו קלט אחר.`:'3 חלקים: הכלל מאפשר לבנות, אבל הקוד לא. זה הקלט שנמצא בדיוק בגבול.';
  }));
  fixes.forEach(button=>button.addEventListener('click',()=>{
    if(box.hidden) return;
    select(fixes,button);
    const diff=[2,3,4].filter(parts=>actual(parts,button.dataset.boundaryFix==='inclusive')!==expected(parts));
    fixed.textContent=diff.length?'עדיין יש הבדל ב־3 חלקים. חפשו תנאי שכולל גם ערך שווה ל־3.':'התיקון מתאים לכלל בשלושת הקלטים: לא ב־2, כן ב־3 וב־4.';
  }));
  const practice=panel.parentElement.closest('details');
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open) reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open) close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
  reset();
})();

(() => {
  const panel=document.getElementById('text-or-total');
  if(!panel) return;
  const left='8', right='4';
  const joined=left+right, total=Number(left)+Number(right);
  const practice=panel.parentElement.closest('details');
  const buttons=[...panel.querySelectorAll('[data-text-total]')];
  const results=panel.querySelector('#total-results'), feedback=panel.querySelector('#total-feedback');
  panel.querySelector('#total-example').textContent=`left = "${left}"\nright = "${right}"\nprint(left + right)`;
  panel.querySelector('#total-joined').textContent=joined;
  panel.querySelector('#total-summed').textContent=total;
  function reset() {
    for(const button of buttons) button.setAttribute('aria-pressed','false');
    results.hidden=true; feedback.textContent='';
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    for(const choice of buttons) choice.setAttribute('aria-pressed',String(choice===button));
    results.hidden=false;
    feedback.textContent=button.dataset.textTotal==='join'
      ? 'נכון. סימן הפלוס מצמיד את שני קטעי הטקסט.'
      : 'זה היה הסכום אילו שני הערכים היו מספרים. כאן שניהם טקסט, ולכן הפלוס מצמיד אותם.';
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open) reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open) close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
  reset();
})();

(() => {
  const panel=document.getElementById('return-trace');
  if(!panel) return;
  const practice=panel.parentElement.closest('details');
  const code=panel.querySelector('#return-trace-code');
  const buttons=[...panel.querySelectorAll('[data-return-trace]')];
  const items=[...panel.querySelectorAll('[data-return-item]')];
  const results=panel.querySelector('#return-trace-results');
  const feedback=panel.querySelector('#return-trace-output');
  const pack=['map','lamp','lamp'];
  function renderLine(early) {
    code.textContent=['def lamps(items):','    count = 0','    for item in items:', '        if item == "lamp":','            count += 1',`${early?'        ':'    '}return count`].join('\n');
  }
  function reset() {
    for(const button of buttons) button.setAttribute('aria-pressed','false');
    for(const item of items) item.textContent='';
    renderLine(true); results.hidden=true; feedback.textContent='';
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const early=button.dataset.returnTrace==='early';
    const visited=early?1:pack.length;
    let count=0;
    renderLine(early);
    for(const choice of buttons) choice.setAttribute('aria-pressed',String(choice===button));
    pack.forEach((item,index)=>{
      const seen=index<visited;
      if(seen && item==='lamp') count++;
      items[index].textContent=!seen?'לא הגיעו':item==='lamp'?'נספר':'לא נספרה';
    });
    results.hidden=false;
    feedback.textContent=early?`הוחזר ${count}. הפונקציה יצאה אחרי שבדקה רק את המפה.`:`הוחזר ${count}. הלולאה בדקה את כל הפריטים לפני החזרת הסכום.`;
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open) reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open) close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
  reset();
})();

(() => {
  const panel=document.getElementById('logic-filter');
  if(!panel) return;
  const practice=panel.closest('[data-station-practice]');
  const options=[...panel.querySelectorAll('[data-logic-filter]')];
  const cards=[...panel.querySelectorAll('[data-logic-card]')];
  const trace=panel.querySelector('#logic-filter-code');
  const seeCode=panel.querySelector('#logic-see-code');
  const result=panel.querySelector('#logic-filter-result');
  const deck=[['blue','circle'],['blue','square'],['yellow','circle'],['yellow','square']];
  function reset(){
    options.forEach(button=>button.setAttribute('aria-pressed','false'));
    cards.forEach(card=>{card.textContent='טרם נבדק';card.removeAttribute('data-kept');});
    result.textContent='';trace.textContent='';seeCode.open=false;seeCode.hidden=true;
  }
  options.forEach(button=>button.addEventListener('click',()=>{
    const mode=button.dataset.logicFilter;
    options.forEach(choice=>choice.setAttribute('aria-pressed',String(choice===button)));
    let count=0;
    deck.forEach(([color,shape],i)=>{
      const blue=color==='blue',circle=shape==='circle';
      const keep=mode==='and' ? blue&&circle : blue||circle;
      if(keep)count++;
      cards[i].textContent=keep?'כן':'לא';cards[i].toggleAttribute('data-kept',keep);
    });
    const pattern=deck.map(([color,shape])=>`    ("${color}", "${shape}"),`);
    trace.textContent=['cards = [',...pattern,']','passed = []','for color, shape in cards:',`    if color == "blue" ${mode} shape == "circle":`,'        passed.append((color, shape))','print(len(passed))'].join('\n');
    seeCode.hidden=false;
    result.textContent=mode==='and'?`עבר ${count} מתוך 4. צריך לעמוד בשני התנאים.`:`עברו ${count} מתוך 4. מספיק תנאי אחד, וגם כרטיס שעומד בשניהם עובר.`;
    const map=document.querySelector('.race-return-nav .race-return-map');
    const shift=result.getBoundingClientRect().bottom-(map?.getBoundingClientRect().top??innerHeight)+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('packing-tray');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-tray-method]')];
  const result=panel.querySelector('#tray-results'), output=panel.querySelector('#tray-output');
  const feedback=panel.querySelector('#tray-feedback'), code=panel.querySelector('#tray-code'), reveal=panel.querySelector('#tray-code-details');
  const second=panel.querySelector('#tray-second'), third=panel.querySelector('#tray-third');
  const mark=selected=>buttons.forEach(button=>button.setAttribute('aria-pressed',String(button===selected)));
  const reset=()=>{mark(null);result.hidden=true;reveal.open=false;feedback.textContent='';output.textContent='';code.textContent='';second.textContent='';second.removeAttribute('data-packet');third.hidden=true;};
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const method=button.dataset.trayMethod, bundled=method==='append';
    mark(button);second.textContent=bundled?'חבילה: פנס ומפתח':'פנס';second.toggleAttribute('data-packet',bundled);third.hidden=bundled;
    output.textContent=bundled?"['map', ['lamp', 'key']]":"['map', 'lamp', 'key']";
    code.textContent=['tray = ["map"]','pack = ["lamp", "key"]',`tray.${method}(pack)`,'print(tray)','print(len(tray))'].join('\n');
    result.hidden=false;
    feedback.textContent=bundled?'אורך הרשימה: 2. המפה והחבילה הן שני תאים.':'אורך הרשימה: 3. הפנס והמפתח תופסים מקום כל אחד.';
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=feedback.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('removal-row');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-removal-method]')];
  const marks=[...panel.querySelectorAll('[data-removal-mark]')];
  const result=panel.querySelector('#removal-result'), output=panel.querySelector('#removal-output');
  const feedback=panel.querySelector('#removal-feedback'), code=panel.querySelector('#removal-code'), reveal=panel.querySelector('#removal-reveal');
  const row=['lamp','map','lamp','key'];
  const mark=(selected,removed)=>{
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(button===selected)));
    marks.forEach((label,i)=>{label.hidden=i!==removed;label.parentElement.toggleAttribute('data-removed',i===removed);});
  };
  const reset=()=>{mark(null,-1);result.hidden=true;reveal.open=false;feedback.textContent='';output.textContent='';code.textContent='';};
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const remove=button.dataset.removalMethod==='remove', index=remove?row.indexOf('lamp'):2;
    const rest=row.filter((_,i)=>i!==index);
    mark(button,index);
    output.textContent=`[${rest.map(item=>`'${item}'`).join(', ')}]`;
    code.textContent=['row = [',`    ${JSON.stringify(row[0])}, ${JSON.stringify(row[1])},`,`    ${JSON.stringify(row[2])}, ${JSON.stringify(row[3])},`,']',remove?'row.remove("lamp")':'row.pop(2)','print(row)'].join('\n');
    result.hidden=false;
    feedback.textContent=remove?'יצא הפנס הראשון, ממקום 0. הפעולה מחפשת את הערך הראשון שמתאים.':'יצא הפנס ממקום 2. הפעולה מקבלת מקום, והספירה מתחילה ב־0.';
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=feedback.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('guard-trace');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-guard-input]')];
  const steps=panel.querySelector('#guard-steps'), next=panel.querySelector('#guard-next');
  const left=panel.querySelector('#guard-left'), right=panel.querySelector('#guard-right');
  const feedback=panel.querySelector('#guard-feedback'), code=panel.querySelector('#guard-code'), reveal=panel.querySelector('#guard-reveal');
  const inputs={empty:[],lamp:['lamp','map'],map:['map','lamp']};
  let items=[], stage=0;
  function reset(){
    items=[];stage=0;steps.hidden=true;next.hidden=true;next.removeAttribute('aria-disabled');
    feedback.textContent='';reveal.open=false;reveal.hidden=true;code.textContent='';
    buttons.forEach(button=>button.setAttribute('aria-pressed','false'));
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    reset();items=inputs[button.dataset.guardInput];stage=1;
    button.setAttribute('aria-pressed','true'); left.textContent='טרם נבדק'; right.textContent='טרם נבדק';
    steps.hidden=false;next.hidden=false;next.textContent='הריצו בדיקה ראשונה';
  }));
  function finish(message){
    stage=3;next.setAttribute('aria-disabled','true');next.textContent='הבדיקה הסתיימה';
    code.textContent=[`items = ${JSON.stringify(items).replaceAll(',', ', ')}`,'has_item = len(items) > 0','result = (has_item','    and items[0] == "lamp")','print(result)'].join('\n');
    reveal.hidden=false;feedback.textContent=message;
  }
  next.addEventListener('click',()=>{
    if(stage===1){
      if(items.length>0){left.textContent='True';stage=2;next.textContent='הריצו בדיקה שנייה';feedback.textContent='יש פריט, ולכן פייתון ממשיכה לבדיקה השנייה.';}
      else {left.textContent='False';right.textContent='לא נבדק';finish('התוצאה: False. הרשימה ריקה, ופייתון לא מנסה לגשת לתא 0.');}
    }else if(stage===2){
      const isLamp=items[0]==='lamp';right.textContent=isLamp?'True':'False';
      finish(isLamp?'התוצאה: True. יש פריט, והוא פנס.':'התוצאה: False. יש פריט, אבל הוא מפה. הבדיקה השנייה כן רצה.');
    }else return;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=feedback.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('zip-trace');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-zip-input]')];
  const table=panel.querySelector('#zip-table'), body=table.tBodies[0], next=panel.querySelector('#zip-next');
  const note=panel.querySelector('#zip-note'), code=panel.querySelector('#zip-code'), reveal=panel.querySelector('#zip-reveal');
  const gear=['map','lamp','key'], options={full:['red','blue','green'],reverse:['green','blue','red'],short:['red','blue']};
  const names={map:'מפה',lamp:'פנס',key:'מפתח',red:'אדום',blue:'כחול',green:'ירוק'};
  let colors=null, stage=0;
  function reset(){
    colors=null;stage=0;body.replaceChildren();table.hidden=true;next.hidden=true;next.removeAttribute('aria-disabled');
    note.textContent='';code.textContent='';reveal.open=false;reveal.hidden=true;
    buttons.forEach(button=>button.setAttribute('aria-pressed','false'));
  }
  function finish(message){
    next.setAttribute('aria-disabled','true');next.textContent='החיבור הסתיים';note.textContent=message;
    const list=values=>JSON.stringify(values).replaceAll(',',', ');
    code.textContent=[`gear = ${list(gear)}`,`colors = ${list(colors)}`,'pairs = list(zip(','  gear, colors))','print(pairs)'].join('\n');
    reveal.hidden=false;
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    reset();colors=options[button.dataset.zipInput];button.setAttribute('aria-pressed','true');
    [...gear].forEach((item,i)=>{
      const row=body.insertRow(), header=document.createElement('th');
      header.scope='row';header.textContent=String(i);row.append(header);
      row.insertCell().textContent=names[item];row.insertCell().textContent=names[colors[i]]??'אין צבע';row.insertCell().textContent='טרם נבדק';
    });
    table.hidden=false;next.hidden=false;next.textContent='בדקו מקום 0';
  }));
  next.addEventListener('click',()=>{
    if(!colors||next.getAttribute('aria-disabled')==='true')return;
    const i=stage++, row=body.rows[i];
    if(i===colors.length){
      row.dataset.zipState='leftover';row.cells[3].textContent='בלי זוג';
      finish('יצאו 2 זוגות. המפתח לא נכנס לתוצאה, כי אין צבע במקום 2. המפתח עדיין ברשימת הציוד.');
    }else{
      row.dataset.zipState='paired';row.cells[3].textContent='נוצר זוג';
      const pair=`במקום ${i} התחברו ${names[gear[i]]} וצבע ${names[colors[i]]}.`;
      if(stage===gear.length)finish(`${pair} יצאו 3 זוגות.`);
      else {note.textContent=pair;next.textContent=`בדקו מקום ${stage}`;}
    }
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('loop-fork');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-loop-mode]')], slots=panel.querySelector('#loop-fork-slots');
  const cells=[...slots.querySelectorAll('li')], next=panel.querySelector('#loop-fork-next');
  const note=panel.querySelector('#loop-fork-note'), code=panel.querySelector('#loop-fork-code'), detail=panel.querySelector('#loop-fork-code-panel');
  const gear=['map','?','lamp','key'], labels=['המפה נאספה','','הפנס נאסף','המפתח נאסף'];
  let mode='', step=0;
  const status=(cell,text,state)=>{
    cell.querySelector('span').textContent=text;
    if(state)cell.dataset.loopState=state;else delete cell.dataset.loopState;
  };
  function reset(){
    mode='';step=0;slots.hidden=true;next.hidden=true;next.removeAttribute('aria-disabled');
    note.textContent='';code.textContent='';detail.open=false;detail.hidden=true;
    cells.forEach(cell=>status(cell,'טרם נבדק',''));
    buttons.forEach(button=>button.setAttribute('aria-pressed','false'));
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    reset();mode=button.dataset.loopMode;button.setAttribute('aria-pressed','true');
    slots.hidden=false;next.hidden=false;next.textContent='בדקו את הפריט הבא';
  }));
  function finish(message){
    next.setAttribute('aria-disabled','true');next.textContent='הלולאה הסתיימה';
    note.textContent=message;
    code.textContent=['gear = ["map", "?",', '        "lamp", "key"]','picked = []','for item in gear:', '    if item == "?":', `        ${mode}`, '    picked.append(item)', 'print(picked)'].join('\n');
    detail.hidden=false;
  }
  next.addEventListener('click',()=>{
    if(!mode||next.getAttribute('aria-disabled')==='true')return;
    const i=step++;
    if(gear[i]==='?'&&mode==='break'){
      status(cells[i],'כאן נעצרה הלולאה','stop');
      cells.slice(step).forEach(cell=>status(cell,'לא נבדק','unvisited'));
      finish('התווית עצרה את הלולאה. הפנס והמפתח לא נבדקו. רק המפה נאספה.');
    }else if(gear[i]==='?'){
      status(cells[i],'דולג','skipped');note.textContent='הלולאה דילגה על הפריט הזה. הפריט הבא הוא הפנס.';
    }else{
      status(cells[i],'נאסף','kept');
      if(step===gear.length)finish('המפה, הפנס והמפתח נאספו. רק הפריט עם התווית הלא קריאה דולג.');
      else note.textContent=`${labels[i]}. הלולאה יכולה לעבור לפריט הבא.`;
    }
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('sort-dispatch');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-sort-guess]')];
  const results=panel.querySelector('#sort-results'), note=panel.querySelector('#sort-note');
  const reveal=panel.querySelector('#sort-reveal'), code=panel.querySelector('#sort-code');
  const distances=['9','10','2'];
  const lex=[...distances].sort(), numeric=[...distances].sort((a,b)=>Number(a)-Number(b));
  const output=list=>`[${list.map(item=>`"${item}"`).join(', ')}]`;
  function reset(){
    results.hidden=true;reveal.hidden=true;reveal.open=false;note.textContent='';
    buttons.forEach(button=>button.setAttribute('aria-pressed','false'));
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    buttons.forEach(choice=>choice.setAttribute('aria-pressed',String(choice===button)));
    panel.querySelector('#sort-text-out').textContent=output(lex);
    panel.querySelector('#sort-num-out').textContent=output(numeric);
    results.hidden=false;reveal.hidden=false;
    code.textContent=['meters = ["9", "10", "2"]','print(sorted(meters))','print(sorted(meters, key=int))'].join('\n');
    const lead=button.dataset.sortGuess===lex[0]?'נכון. ':'בפועל 10 מופיע ראשון. ';
    note.textContent=`${lead}בהשוואת טקסט, הספרה הראשונה של 10 היא 1, והיא באה לפני 2 ו־9. עם key=int משווים ערכים מספריים, אבל הפריטים בתוצאה עדיין טקסט.`;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=results.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('sensor-vote');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-sensor-vote]')];
  const readings=panel.querySelector('#sensor-vote-readings'), list=panel.querySelector('#sensor-vote-list');
  const next=panel.querySelector('#sensor-vote-run'), note=panel.querySelector('#sensor-vote-note');
  const results=panel.querySelector('#sensor-vote-results'), reveal=panel.querySelector('#sensor-vote-reveal');
  const code=panel.querySelector('#sensor-vote-code');
  const snapshots={one:[false,true,false],all:[true,true,true],none:[false,false,false]};
  const pyBool=value=>value?'True':'False';
  let current='';
  function hideResults(){
    results.hidden=true;reveal.hidden=true;reveal.open=false;note.textContent='';
  }
  function reset(){
    current='';readings.hidden=true;next.hidden=true;hideResults();
    buttons.forEach(button=>button.setAttribute('aria-pressed','false'));
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    current=button.dataset.sensorVote;
    hideResults();
    buttons.forEach(choice=>choice.setAttribute('aria-pressed',String(choice===button)));
    list.textContent=`[${snapshots[current].map(pyBool).join(', ')}]`;
    readings.hidden=false;next.hidden=false;
  }));
  next.addEventListener('click',()=>{
    if(!current)return;
    const values=snapshots[current];
    const any=pyBool(values.some(Boolean)), all=pyBool(values.every(Boolean));
    panel.querySelector('#sensor-vote-any').textContent=`any(readings) → ${any}`;
    panel.querySelector('#sensor-vote-all').textContent=`all(readings) → ${all}`;
    note.textContent={
      one:'חיישן אחד מספיק לבדיקה הראשונה, אבל לא לשנייה.',
      all:'כולם מגיבים, ולכן גם לפחות אחד מגיב. שתי הבדיקות מחזירות אמת.',
      none:'אף חיישן לא מגיב. אף אחת משתי הבדיקות לא מחזירה אמת.'
    }[current];
    code.textContent=[`readings = ${list.textContent}`,'print(any(readings))','print(all(readings))'].join('\n');
    results.hidden=false;reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=results.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('conversion-route');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const buttons=[...panel.querySelectorAll('[data-conversion]')];
  const steps=panel.querySelector('#conversion-steps'), cells=[...steps.querySelectorAll('li')];
  const initial=cells.map(cell=>cell.querySelector('span').textContent);
  const next=panel.querySelector('#conversion-next'), note=panel.querySelector('#conversion-note');
  const reveal=panel.querySelector('#conversion-reveal'), code=panel.querySelector('#conversion-code');
  let mode='',frame=0;
  function reset(){
    frame=0;mode='';steps.hidden=true;next.hidden=true;next.removeAttribute('aria-disabled');next.textContent='הריצו צעד';
    note.textContent='';reveal.hidden=true;reveal.open=false;code.textContent='';
    cells.forEach((cell,i)=>{delete cell.dataset.conversionStep;cell.querySelector('span').textContent=initial[i];});
    buttons.forEach(button=>button.setAttribute('aria-pressed','false'));
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    reset();mode=button.dataset.conversion;button.setAttribute('aria-pressed','true');steps.hidden=false;next.hidden=false;
  }));
  next.addEventListener('click',()=>{
    if(!mode||frame>=cells.length)return;
    const bad=mode==='OFF';
    const labels=bad?['ההמרה נכשלה: ValueError','except: מדפיסים BAD READING','מדפיסים NEXT STEP']:['ההמרה הצליחה: 12','else: מדפיסים 12','מדפיסים NEXT STEP'];
    const messages=bad?['אי אפשר להמיר את הקריאה הזאת למספר שלם.','הקוד מטפל בשגיאה במקום לעצור.','אחרי הטיפול, התוכנית ממשיכה לצעד הבא.']:['אפשר להמיר את הקריאה למספר שלם.','לא הייתה שגיאה, ולכן רצים במסלול ההצלחה.','גם במסלול ההצלחה ממשיכים לצעד הבא.'];
    cells[frame].dataset.conversionStep='done';cells[frame].querySelector('span').textContent=labels[frame];note.textContent=messages[frame++];
    if(frame===cells.length){
      next.setAttribute('aria-disabled','true');next.textContent='המעקב הסתיים';reveal.hidden=false;
      code.textContent=[`reading = "${mode}"`,'try:','    value = int(reading)','except ValueError:','    print("BAD READING")','else:','    print(value)','print("NEXT STEP")'].join('\n');
    }
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('stock-lookup');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const keys=[...panel.querySelectorAll('[data-stock-key]')];
  const guesses=[...panel.querySelectorAll('[data-stock-guess]')];
  const choices=panel.querySelector('#stock-guesses');
  const result=panel.querySelector('#stock-result');
  const reveal=panel.querySelector('#stock-reveal'),code=panel.querySelector('#stock-code');
  const stock=new Map([['lamp',4],['map',0]]);
  let item='';
  function mark(buttons,chosen){buttons.forEach(button=>button.setAttribute('aria-pressed',String(button===chosen)));}
  function clearResult(){
    mark(guesses,null);result.textContent='';code.textContent='';reveal.open=false;reveal.hidden=true;
  }
  function reset(){item='';mark(keys,null);choices.hidden=true;clearResult();}
  keys.forEach(button=>button.addEventListener('click',()=>{
    item=button.dataset.stockKey;
    mark(keys,button);clearResult();choices.hidden=false;
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!item)return;
    mark(guesses,button);
    const value=String(stock.get(item)??'missing');
    const lead=button.dataset.stockGuess===value?'נכון. ':'בדקו שוב את הטבלה. ';
    result.textContent=lead+{
      4:'התקבל 4. זה המספר שרשום ליד פנס.',
      0:'התקבל 0. יש רישום למפה, והכמות הרשומה היא אפס.',
      missing:'התקבל ״אין רישום״. מפתח לא מופיע בטבלה, ולכן מוחזר הערך החלופי, בלי להוסיף רישום.'
    }[value];
    code.textContent=['stock = {"lamp": 4, "map": 0}',`item = "${item}"`,'fallback = "NO RECORD"','print(stock.get(item, fallback))'].join('\n');
    reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=result.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('slice-trays');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const guesses=[...panel.querySelectorAll('[data-slice-guess]')];
  const results=panel.querySelector('#slice-results'),note=panel.querySelector('#slice-note');
  const reveal=panel.querySelector('#slice-reveal'),code=panel.querySelector('#slice-code');
  const shelf=['map','rope','lamp','key'];
  function reset(){
    guesses.forEach(button=>button.setAttribute('aria-pressed','false'));
    results.hidden=true;reveal.open=false;reveal.hidden=true;note.textContent='';code.textContent='';
  }
  guesses.forEach(button=>button.addEventListener('click',()=>{
    guesses.forEach(choice=>choice.setAttribute('aria-pressed',String(button===choice)));
    panel.querySelector('#slice-left').textContent=JSON.stringify(shelf.slice(0,2));
    panel.querySelector('#slice-right').textContent=JSON.stringify(shelf.slice(2,4));
    const lead=button.dataset.sliceGuess==='two'?'נכון. ':'הפנס נמצא רק במגש השני. ';
    note.textContent=lead+'בחיתוך הראשון עוצרים לפני מקום 2. בחיתוך השני מתחילים במקום 2, והפנס נכלל בו.';
    code.textContent=['shelf = ["map", "rope",','         "lamp", "key"]','print(shelf[0:2])','print(shelf[2:4])'].join('\n');
    results.hidden=false;reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('packing-remainder');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const totals=[...panel.querySelectorAll('[data-packing-total]')],guesses=[...panel.querySelectorAll('[data-packing-guess]')];
  const choices=panel.querySelector('#packing-guesses'),results=panel.querySelector('#packing-results');
  const note=panel.querySelector('#packing-note'),reveal=panel.querySelector('#packing-reveal'),code=panel.querySelector('#packing-code');
  const size=4;
  let total=0;
  function mark(list,selected){list.forEach(button=>button.setAttribute('aria-pressed',String(button===selected)));}
  function clearResult(){mark(guesses,null);results.hidden=true;note.textContent='';reveal.open=false;reveal.hidden=true;code.textContent='';}
  function reset(){total=0;mark(totals,null);choices.hidden=true;clearResult();}
  totals.forEach(button=>button.addEventListener('click',()=>{
    total=Number(button.dataset.packingTotal);mark(totals,button);clearResult();choices.hidden=false;
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!total)return;
    const boxes=Math.floor(total/size),remainder=total%size,guess=Number(button.dataset.packingGuess);
    mark(guesses,button);panel.querySelector('#packing-left').textContent=`${remainder} חלקים`;
    const lead=guess===remainder?'נכון. ':guess===size?'אם נשארים 4 חלקים, אפשר למלא עוד קופסה. ':'ספרו את החלקים שלא נכנסו לקופסאות. ';
    note.textContent=lead+`מתוך ${total} חלקים, שמונה נכנסו ל־${boxes} קופסאות מלאות, ונשארו ${remainder} מחוץ להן.`;
    code.textContent=[`parts = ${total}`,`size = ${size}`,'print(parts // size)','print(parts % size)'].join('\n');
    results.hidden=false;reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('bay-labels');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const values=[...panel.querySelectorAll('[data-bay-value]')],guesses=[...panel.querySelectorAll('[data-bay-guess]')];
  const choices=panel.querySelector('#bay-guesses'),results=panel.querySelector('#bay-results');
  const note=panel.querySelector('#bay-note'),reveal=panel.querySelector('#bay-reveal'),code=panel.querySelector('#bay-code');
  let number='';
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){mark(guesses,null);note.textContent='';results.hidden=true;reveal.open=false;reveal.hidden=true;code.textContent='';}
  function reset(){number='';mark(values,null);choices.hidden=true;clear();}
  values.forEach(button=>button.addEventListener('click',()=>{
    number=button.dataset.bayValue;mark(values,button);clear();choices.hidden=false;
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!number)return;
    const padded=number.padStart(2,'0');
    mark(guesses,button);
    panel.querySelector('#bay-plain').textContent=`BAY-${number}`;
    panel.querySelector('#bay-padded').textContent=`BAY-${padded}`;
    const feedback=number.length===1?'בתווית נוספה ספרה אפס משמאל.':'כבר יש שתי ספרות, ולכן לא נוסף אפס.';
    note.textContent=`${padded===button.dataset.bayGuess?'נכון. ':''}${feedback} המספר השמור נשאר ${number}.`;
    code.textContent=[`bay = ${number}`,'print(f"BAY-{bay}")','print(f"BAY-{bay:02d}")'].join('\n');
    results.hidden=false;reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('toolkit-sets');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const rules=[...panel.querySelectorAll('[data-toolkit-rule]')],guesses=[...panel.querySelectorAll('[data-toolkit-guess]')];
  const choices=panel.querySelector('#toolkit-guesses'),result=panel.querySelector('#toolkit-result');
  const note=panel.querySelector('#toolkit-note'),reveal=panel.querySelector('#toolkit-reveal'),code=panel.querySelector('#toolkit-code');
  const a=['key','lamp','map'],b=['key','lamp','rope'];
  const labels={key:'מפתח',lamp:'פנס',map:'מפה',rope:'חבל'};
  let rule='';
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){mark(guesses,null);note.textContent='';result.replaceChildren();result.hidden=true;reveal.open=false;reveal.hidden=true;code.textContent='';}
  function reset(){rule='';mark(rules,null);choices.hidden=true;clear();}
  rules.forEach(button=>button.addEventListener('click',()=>{
    rule=button.dataset.toolkitRule;mark(rules,button);clear();choices.hidden=false;
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!rule)return;
    const both=rule==='both',items=(both?a.filter(item=>b.includes(item)):[...new Set([...a,...b])]).sort();
    mark(guesses,button);
    result.replaceChildren(...items.map(item=>{const li=document.createElement('li');li.textContent=labels[item];return li;}));
    const lead=String(items.length)===button.dataset.toolkitGuess?'נכון. ':'';
    note.textContent=lead+(both?'רק מפתח ופנס נמצאים בשתי הערכות.':'יש ארבעה סוגים שונים. מפתח ופנס מופיעים בשתי הערכות, אבל סופרים כל סוג פעם אחת.');
    code.textContent=['a = {"key", "lamp", "map"}','b = {"key", "lamp", "rope"}',`print(sorted(a ${both?'&':'|'} b))`].join('\n');
    result.hidden=false;reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('range-landing');
  if(!panel)return;
  const practice=panel.closest('[data-station-practice]');
  const stops=[...panel.querySelectorAll('[data-landing-stop]')],guesses=[...panel.querySelectorAll('[data-landing-guess]')];
  const choices=panel.querySelector('#landing-guesses'),track=panel.querySelector('#landing-track');
  const note=panel.querySelector('#landing-note'),reveal=panel.querySelector('#landing-reveal'),code=panel.querySelector('#landing-code');
  const start=2,step=3;
  const labels={visit:'ביקור',skip:'דילוג',edge:'גבול',beyond:'מחוץ לטווח'};
  let stop=0;
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){mark(guesses,null);note.textContent='';track.replaceChildren();track.hidden=true;reveal.open=false;reveal.hidden=true;code.textContent='';}
  function reset(){stop=0;mark(stops,null);choices.hidden=true;clear();}
  stops.forEach(button=>button.addEventListener('click',()=>{
    stop=Number(button.dataset.landingStop);mark(stops,button);clear();choices.hidden=false;
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!stop)return;
    const visits=[];
    for(let pos=start;pos<stop;pos+=step)visits.push(pos);
    const reachesEight=visits.includes(8);
    mark(guesses,button);
    track.replaceChildren(...Array.from({length:8},(_,i)=>{
      const pos=i+start,kind=pos===stop?'edge':pos>stop?'beyond':visits.includes(pos)?'visit':'skip';
      const li=document.createElement('li'),number=document.createElement('strong'),label=document.createElement('span');
      number.textContent=String(pos);label.textContent=labels[kind];label.dir='rtl';li.dataset.landingKind=kind;li.append(number,label);return li;
    }));
    const lead=(button.dataset.landingGuess==='yes')===reachesEight?'נכון. ':'';
    note.textContent=lead+(reachesEight?'המסלול כולל 2, 5 ו־8. סימון 8 מגיע לפני הגבול 9.':'המסלול כולל 2 ו־5. הקפיצה הבאה הייתה מגיעה לגבול 8, והגבול לא נכלל.');
    code.textContent=`print(list(range(${start}, ${stop}, ${step})))`;
    track.hidden=false;reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('signal-groups'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const groups=[...panel.querySelectorAll('[data-signal-group]')],guesses=[...panel.querySelectorAll('[data-signal-guess]')];
  const choices=panel.querySelector('#signal-guesses'),result=panel.querySelector('#signal-results');
  const value=panel.querySelector('#signal-group-value'),lamp=panel.querySelector('#signal-lamp'),note=panel.querySelector('#signal-note');
  const reveal=panel.querySelector('#signal-reveal'),code=panel.querySelector('#signal-code');
  const call=true,dark=false,moving=false;
  const py=bool=>bool?'True':'False';
  let group='';
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){mark(guesses,null);result.hidden=true;value.textContent='';lamp.textContent='';delete lamp.dataset.signalState;note.textContent='';reveal.open=false;reveal.hidden=true;code.textContent='';}
  function reset(){group='';mark(groups,null);choices.hidden=true;clear();}
  groups.forEach(button=>button.addEventListener('click',()=>{
    group=button.dataset.signalGroup;mark(groups,button);clear();choices.hidden=false;
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!group)return;
    const andFirst=group==='and',inside=andFirst?(dark&&moving):(call||dark),on=andFirst?(call||inside):(inside&&moving);
    const expr=andFirst?'call or (dark and moving)':'(call or dark) and moving';
    mark(guesses,button);value.textContent=py(inside);lamp.textContent=(on?'דולקת · ':'כבויה · ')+py(on);lamp.dataset.signalState=on?'on':'off';
    const prefix=(button.dataset.signalGuess==='on')===on?'נכון. ':'';
    note.textContent=prefix+(andFirst?'בקשת העזרה לבדה מספיקה להדליק. בלי סוגריים, פייתון גם נותנת ל־and קדימות על פני or.':'בקשת העזרה מספיקה לקבוצה בסוגריים. אבל מחוץ לה, and דורש גם תנועה, ולכן הנורה כבויה.');
    code.textContent=`call = ${py(call)}\ndark = ${py(dark)}\nmoving = ${py(moving)}\nprint(\n    ${expr}\n)`;
    result.hidden=false;reveal.hidden=false;
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=note.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }));
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('bay-search'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const targets=[...panel.querySelectorAll('[data-baysearch-target]')],guesses=[...panel.querySelectorAll('[data-baysearch-guess]')];
  const choices=panel.querySelector('#baysearch-choices'),track=panel.querySelector('#baysearch-track'),controls=panel.querySelector('#baysearch-controls');
  const step=panel.querySelector('#baysearch-step'),note=panel.querySelector('#baysearch-note'),reveal=panel.querySelector('#baysearch-reveal'),code=panel.querySelector('#baysearch-code');
  const bays=[2,4,6],labels={pending:'עוד לא נבדקה',checked:'לא מתאימה',match:'נמצאה'};
  let target=0,guess='',checked=0,match=false,done=false;
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){guess='';checked=0;match=false;done=false;mark(guesses,null);track.replaceChildren();track.hidden=true;controls.hidden=true;step.disabled=false;note.textContent='';reveal.open=false;reveal.hidden=true;code.textContent='';}
  function reset(){target=0;mark(targets,null);choices.hidden=true;clear();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  function render(){
    track.replaceChildren(...bays.map((bay,i)=>{
      const kind=i>=checked?'pending':bay===target?'match':'checked';
      const li=document.createElement('li'),n=document.createElement('strong'),label=document.createElement('span');
      n.textContent=String(bay);label.textContent=labels[kind];label.dir='rtl';li.dataset.searchKind=kind;li.append(n,label);return li;
    }));
  }
  targets.forEach(button=>button.addEventListener('click',()=>{
    target=Number(button.dataset.baysearchTarget);mark(targets,button);clear();choices.hidden=false;
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!target)return;
    clear();guess=button.dataset.baysearchGuess;mark(guesses,button);render();track.hidden=false;controls.hidden=false;fit(step);
  }));
  step.addEventListener('click',()=>{
    if(!guess||done)return;
    const bay=bays[checked];checked+=1;match=bay===target;done=match||checked===bays.length;render();
    if(!done){note.textContent=`עמדה ${bay} לא מתאימה. ממשיכות לעמדה הבאה.`;fit(note);return;}
    step.disabled=true;
    const prefix=(guess==='yes')===!match?'נכון. ':'';
    note.textContent=prefix+(match?'הרובוט מצא את 6 בעמדה האחרונה. גם שם break עוצר את הלולאה ומדלג על ה־else.':'הרובוט לא מצא את 7. הלולאה הסתיימה בלי break, ולכן ה־else הופעל.');
    code.textContent=`target = ${target}\nfor bay in [2, 4, 6]:\n    if bay == target:\n        print("Found", bay)\n        break\nelse:\n    print("Not found")`;
    reveal.hidden=false;fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('reading-filter'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const modes=[...panel.querySelectorAll('[data-readfilter-mode]')],guesses=[...panel.querySelectorAll('[data-readfilter-guess]')];
  const predict=panel.querySelector('#readfilter-predict'),code=panel.querySelector('#readfilter-code'),check=panel.querySelector('#readfilter-check');
  const track=panel.querySelector('#readfilter-track'),note=panel.querySelector('#readfilter-note');
  const values=[2,3,5],rules={high:{op:'>=',pass:n=>n>=3},low:{op:'<',pass:n=>n<3}};
  const format=items=>`[${items.join(', ')}]`;
  let mode='',answer='',pick='';
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clearResult(){track.replaceChildren();track.hidden=true;note.textContent='';}
  function reset(){mode='';answer='';pick='';mark(modes,null);mark(guesses,null);code.textContent='';check.disabled=true;predict.hidden=true;clearResult();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  modes.forEach(button=>button.addEventListener('click',()=>{
    mode=button.dataset.readfilterMode;
    const rule=rules[mode],other=format(values.map(n=>2*n).filter(rule.pass));
    answer=format(values.filter(rule.pass).map(n=>2*n));
    guesses.forEach((guess,i)=>{guess.textContent=(mode==='high'?i===0:i===1)?answer:other;});
    code.textContent=`readings = [2, 3, 5]\nresult = [\n    n * 2 for n in readings\n    if n ${rule.op} 3\n]\nprint(result)`;
    mark(modes,button);mark(guesses,null);pick='';check.disabled=true;clearResult();predict.hidden=false;fit(check);
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!mode)return;
    mark(guesses,button);pick=button.textContent;clearResult();check.disabled=false;
  }));
  check.addEventListener('click',()=>{
    if(!mode||!pick)return;
    const rule=rules[mode];
    track.replaceChildren(...values.map(n=>{
      const li=document.createElement('li'),from=document.createElement('code'),end=document.createElement('span');
      const chosen=rule.pass(n);li.dataset.readfilterKind=chosen?'kept':'skipped';from.textContent=String(n);
      end.textContent=chosen?`נבחר והוכפל ל־${n*2}`:'לא נבחר';end.dir='rtl';li.append(from,end);return li;
    }));
    track.hidden=false;
    note.replaceChildren(document.createTextNode((answer===pick?'נכון. ':'')+'בודקים את המספר המקורי ומכפילים רק את מה שנבחר. התוצאה: '));
    const output=document.createElement('bdi');output.dir='ltr';output.textContent=answer;note.append(output);fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('split-spaces'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const methods=[...panel.querySelectorAll('[data-split-method]')],guesses=[...panel.querySelectorAll('[data-split-count]')];
  const predict=panel.querySelector('#split-predict'),check=panel.querySelector('#split-check'),track=panel.querySelector('#split-track');
  const note=panel.querySelector('#split-note'),reveal=panel.querySelector('#split-reveal'),code=panel.querySelector('#split-code');
  const example='GO  LEFT';
  let method='',guess=0;
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){track.replaceChildren();track.hidden=true;note.textContent='';reveal.open=false;reveal.hidden=true;code.textContent='';}
  function reset(){method='';guess=0;mark(methods,null);mark(guesses,null);check.disabled=true;predict.hidden=true;clear();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  methods.forEach(button=>button.addEventListener('click',()=>{
    method=button.dataset.splitMethod;guess=0;mark(methods,button);mark(guesses,null);check.disabled=true;clear();predict.hidden=false;fit(check);
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!method)return;
    guess=Number(button.dataset.splitCount);mark(guesses,button);check.disabled=false;clear();
  }));
  check.addEventListener('click',()=>{
    if(!method||!guess)return;
    const space=method==='space',tokens=space?example.split(' '):example.split(/\s+/);
    track.replaceChildren(...tokens.map(token=>{
      const li=document.createElement('li'),word=document.createElement('code');
      word.textContent=`'${token}'`;li.append(word);
      if(!token){const label=document.createElement('span');label.textContent='מחרוזת ריקה';label.dir='rtl';li.dataset.splitEmpty='true';li.append(label);}
      return li;
    }));
    track.hidden=false;
    note.textContent=(guess===tokens.length?'נכון. ':'')+(space?'יש 3 חלקים. כל רווח הוא מפריד משלו, ובין שני המפרידים אין אף תו.':'יש 2 חלקים. שני הרווחים הרצופים נחשבים למפריד אחד.');
    code.textContent=`text = 'GO  LEFT'\nprint(text.split(${space?"' '":''}))`;reveal.hidden=false;fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('prefix-check'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const code='STOP-LEFT';
  const checks=[...panel.querySelectorAll('[data-prefix-check]')],guesses=[...panel.querySelectorAll('[data-prefix-guess]')];
  const predict=panel.querySelector('#prefix-predict'),go=panel.querySelector('#prefix-go'),track=panel.querySelector('#prefix-track');
  const note=panel.querySelector('#prefix-note'),reveal=panel.querySelector('#prefix-reveal'),snippet=panel.querySelector('#prefix-snippet');
  let check='',guess='';
  const answers={start:false,inside:true};
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){track.replaceChildren();track.hidden=true;note.textContent='';reveal.open=false;reveal.hidden=true;snippet.textContent='';}
  function reset(){check='';guess='';mark(checks,null);mark(guesses,null);go.disabled=true;predict.hidden=true;clear();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  checks.forEach(button=>button.addEventListener('click',()=>{
    check=button.dataset.prefixCheck;guess='';mark(checks,button);mark(guesses,null);go.disabled=true;clear();predict.hidden=false;fit(go);
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!check)return;
    guess=button.dataset.prefixGuess;mark(guesses,button);go.disabled=false;clear();
  }));
  go.addEventListener('click',()=>{
    if(!check||!guess)return;
    const opens=answers[check];
    const rows=[['code.startswith(\'LEFT\')',answers.start],["'LEFT' in code",answers.inside]];
    track.replaceChildren(...rows.map(([label,value])=>{
      const li=document.createElement('li'),name=document.createElement('code'),result=document.createElement('b');
      name.textContent=label;result.textContent=value?'True':'False';li.append(name,document.createTextNode(' → '),result);
      if(label.startsWith(check==='start'?'code':"'"))li.dataset.prefixChosen='true';
      return li;
    }));
    track.hidden=false;
    const correct=(opens?'open':'closed')===guess;
    note.textContent=(correct?'נכון. ':'')+(check==='start'
      ?'startswith בודק רק את תחילת המחרוזת. LEFT נמצא בסוף, ולכן השער נשאר סגור.'
      :'in בודק אם LEFT מופיע בכל מקום במחרוזת. הוא מופיע בסוף, ולכן השער נפתח.');
    snippet.textContent="code = 'STOP-LEFT'\nprint(code.startswith('LEFT'))\nprint('LEFT' in code)";
    reveal.hidden=false;fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('missing-key'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const checks=[...panel.querySelectorAll('[data-missing-check]')],guesses=[...panel.querySelectorAll('[data-missing-guess]')];
  const predict=panel.querySelector('#missing-predict'),go=panel.querySelector('#missing-go'),track=panel.querySelector('#missing-track');
  const note=panel.querySelector('#missing-note'),reveal=panel.querySelector('#missing-reveal'),snippet=panel.querySelector('#missing-snippet');
  const outcome={bracket:'error',get:'zero'};
  let check='',guess='';
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){track.replaceChildren();track.hidden=true;note.textContent='';reveal.open=false;reveal.hidden=true;snippet.textContent='';}
  function reset(){check='';guess='';mark(checks,null);mark(guesses,null);go.disabled=true;predict.hidden=true;clear();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  checks.forEach(button=>button.addEventListener('click',()=>{
    check=button.dataset.missingCheck;guess='';mark(checks,button);mark(guesses,null);go.disabled=true;clear();predict.hidden=false;fit(go);
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!check)return;
    guess=button.dataset.missingGuess;mark(guesses,button);go.disabled=false;clear();
  }));
  go.addEventListener('click',()=>{
    if(!check||!guess)return;
    const rows=[["parts['battery']",'KeyError'],["parts.get('battery', 0)",'0']];
    track.replaceChildren(...rows.map(([label,value])=>{
      const li=document.createElement('li'),name=document.createElement('code'),result=document.createElement('b');
      name.textContent=label;result.textContent=value;li.append(name,document.createTextNode(' → '),result);
      if((check==='bracket')===label.startsWith("parts['"))li.dataset.missingChosen='true';
      return li;
    }));
    track.hidden=false;
    const correct=outcome[check]===guess;
    note.textContent=(correct?'נכון. ':'')+(check==='bracket'
      ?'סוגריים מרובעים דורשים שהמפתח יהיה במחסן. battery חסר, ולכן הפעולה נעצרת עם KeyError.'
      :'get מחזיר ערך ברירת מחדל כשהמפתח חסר. כאן הוא מחזיר 0 והרובוט ממשיך.');
    snippet.textContent=check==='bracket'?"parts = {'wheel': 2, 'lamp': 1}\nprint(parts['battery'])":"parts = {'wheel': 2, 'lamp': 1}\nprint(parts.get('battery', 0))";
    reveal.hidden=false;fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('catch-key'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const checks=[...panel.querySelectorAll('[data-catch-check]')],guesses=[...panel.querySelectorAll('[data-catch-guess]')];
  const predict=panel.querySelector('#catch-predict'),go=panel.querySelector('#catch-go'),track=panel.querySelector('#catch-track');
  const note=panel.querySelector('#catch-note'),reveal=panel.querySelector('#catch-reveal'),snippet=panel.querySelector('#catch-snippet');
  const outcome={plain:'error',try:'fallback'};
  let check='',guess='';
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){track.replaceChildren();track.hidden=true;note.textContent='';reveal.open=false;reveal.hidden=true;snippet.textContent='';}
  function reset(){check='';guess='';mark(checks,null);mark(guesses,null);go.disabled=true;predict.hidden=true;clear();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  checks.forEach(button=>button.addEventListener('click',()=>{
    check=button.dataset.catchCheck;guess='';mark(checks,button);mark(guesses,null);go.disabled=true;clear();predict.hidden=false;fit(go);
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!check)return;
    guess=button.dataset.catchGuess;mark(guesses,button);go.disabled=false;clear();
  }));
  go.addEventListener('click',()=>{
    if(!check||!guess)return;
    const rows=[["בלי try: parts['battery']",'KeyError, הרובוט עוצר'],['עם try / except','השורה שבתוך except רצה, והרובוט ממשיך']];
    track.replaceChildren(...rows.map(([label,value],index)=>{
      const li=document.createElement('li'),name=document.createElement('code'),result=document.createElement('b');
      name.textContent=label;result.textContent=value;li.append(name,document.createTextNode(' → '),result);
      if((check==='plain')===(index===0))li.dataset.catchChosen='true';
      return li;
    }));
    track.hidden=false;
    const correct=outcome[check]===guess;
    note.textContent=(correct?'נכון. ':'')+(check==='plain'
      ?'בלי try המפתח החסר עוצר את הרובוט עם KeyError, וכל השורות שאחריו לא רצות.'
      :'try מריץ את השורה, except KeyError תופס את השגיאה, והרובוט ממשיך לשורה הבאה.');
    snippet.textContent=check==='plain'
      ?"parts = {'wheel': 2, 'lamp': 1}\nprint(parts['battery'])"
      :"parts = {'wheel': 2, 'lamp': 1}\ntry:\n    print(parts['battery'])\nexcept KeyError:\n    print('no battery')";
    reveal.hidden=false;fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();

(() => {
  const panel=document.getElementById('member-check'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const checks=[...panel.querySelectorAll('[data-member-check]')],guesses=[...panel.querySelectorAll('[data-member-guess]')];
  const predict=panel.querySelector('#member-predict'),go=panel.querySelector('#member-go'),track=panel.querySelector('#member-track');
  const note=panel.querySelector('#member-note'),reveal=panel.querySelector('#member-reveal'),snippet=panel.querySelector('#member-snippet');
  const outcome={plain:'error',guard:'else'};
  let check='',guess='';
  function mark(items,picked){items.forEach(button=>button.setAttribute('aria-pressed',String(button===picked)));}
  function clear(){track.replaceChildren();track.hidden=true;note.textContent='';reveal.open=false;reveal.hidden=true;snippet.textContent='';}
  function reset(){check='';guess='';mark(checks,null);mark(guesses,null);go.disabled=true;predict.hidden=true;clear();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  checks.forEach(button=>button.addEventListener('click',()=>{
    check=button.dataset.memberCheck;guess='';mark(checks,button);mark(guesses,null);go.disabled=true;clear();predict.hidden=false;fit(go);
  }));
  guesses.forEach(button=>button.addEventListener('click',()=>{
    if(!check)return;
    guess=button.dataset.memberGuess;mark(guesses,button);go.disabled=false;clear();
  }));
  go.addEventListener('click',()=>{
    if(!check||!guess)return;
    const rows=[["בלי בדיקה: parts['battery']",'KeyError, הרובוט עוצר'],["עם בדיקה: 'battery' in parts",'התשובה False, הקוד שבתוך else רץ, והרובוט ממשיך']];
    track.replaceChildren(...rows.map(([label,value],index)=>{
      const li=document.createElement('li'),name=document.createElement('code'),result=document.createElement('b');
      name.textContent=label;result.textContent=value;li.append(name,document.createTextNode(' → '),result);
      if((check==='plain')===(index===0))li.dataset.memberChosen='true';
      return li;
    }));
    track.hidden=false;
    const correct=outcome[check]===guess;
    note.textContent=(correct?'נכון. ':'')+(check==='plain'
      ?'בלי בדיקה אין לרובוט דרך לדעת שהמפתח חסר, והבקשה עוצרת אותו עם KeyError.'
      :"בדיקת חברות מחזירה False, ולכן הקוד שבתוך else רץ והרובוט ממשיך. זו הדרך הארוכה, אבל היא מסבירה לעצמה למה.");
    snippet.textContent=check==='plain'
      ?"parts = {'wheel': 2, 'lamp': 1}\nprint(parts['battery'])"
      :"parts = {'wheel': 2, 'lamp': 1}\nif 'battery' in parts:\n    print(parts['battery'])\nelse:\n    print('no battery')";
    reveal.hidden=false;fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  practice.addEventListener('toggle',()=>{if(!practice.open)close();});
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
})();
// Optional: one closing check that folds bracket access, membership test and try/except into a single habit.
(() => {
  const panel=document.getElementById('key-recap'),practice=document.getElementById('practice-06');
  if(!panel||!practice)return;
  const buttons=[...panel.querySelectorAll('[data-recap-item]')],go=panel.querySelector('#recap-go');
  const track=panel.querySelector('#recap-track'),note=panel.querySelector('#recap-note');
  const reveal=panel.querySelector('#recap-reveal'),snippet=panel.querySelector('#recap-snippet');
  const right={1:'bracket',2:'member',3:'try'};
  const label={
    1:{bracket:"parts['wheel']",member:"if 'wheel' in parts",try:'try / except KeyError'},
    2:{bracket:"parts['battery']",member:"if 'battery' in parts",try:'try / except KeyError'},
    3:{bracket:"parts['battery']",member:"if 'battery' in parts",try:'try / except KeyError'}
  };
  const scenario={1:'המפתח בטוח במחסן',2:'אולי חסר, וממשיכים הלאה',3:'אולי חסר, ותופסים את זה'};
  const picked={};
  function clear(){track.replaceChildren();track.hidden=true;note.textContent='';reveal.open=false;reveal.hidden=true;snippet.textContent='';}
  function reset(){Object.keys(picked).forEach(key=>delete picked[key]);buttons.forEach(b=>b.setAttribute('aria-pressed','false'));go.disabled=true;clear();}
  function fit(el){
    const top=document.querySelector('.race-return-nav .race-return-map')?.getBoundingClientRect().top??innerHeight;
    const shift=el.getBoundingClientRect().bottom-top+8;
    if(shift>0)window.scrollBy({top:shift,behavior:'instant'});
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const item=button.dataset.recapItem;
    picked[item]=button.dataset.recapPick;
    buttons.filter(other=>other.dataset.recapItem===item).forEach(other=>other.setAttribute('aria-pressed',String(other===button)));
    go.disabled=Object.keys(picked).length<3;
    clear();
  }));
  go.addEventListener('click',()=>{
    if(Object.keys(picked).length<3)return;
    const rows=['1','2','3'].map(item=>{
      const li=document.createElement('li'),name=document.createElement('b'),value=document.createElement('code');
      name.textContent=picked[item]===right[item]?'מתאים':'לא מתאים';
      value.textContent=label[item][picked[item]];
      value.dir='ltr';
      li.append(name,document.createTextNode(' · '+scenario[item]+': '),value);
      li.dataset.recapItem=item;
      li.dataset.recapOk=String(picked[item]===right[item]);
      if(picked[item]===right[item])li.dataset.recapChosen='true';
      return li;
    });
    track.replaceChildren(...rows);
    track.hidden=false;
    const score=rows.filter(row=>row.dataset.recapOk==='true').length;
    note.textContent=(score===3?'כל השלוש נכונות. ':'נכון ב־'+score+' מתוך 3. ')+
      'סוגריים ישרים כשהמפתח בטוח שם. בדיקת חברות כשאולי חסר וממשיכים הלאה. try ו־except כשאולי חסר ורוצים לתפוס את זה.';
    snippet.textContent="parts = {'wheel': 2, 'lamp': 1}\nprint(parts['wheel'])\nif 'battery' in parts:\n    print(parts['battery'])\nelse:\n    print('no battery')\ntry:\n    print(parts['battery'])\nexcept KeyError:\n    print('no battery')";
    reveal.hidden=false;fit(note);
  });
  const close=()=>{panel.open=false;reset();};
  practice.querySelector('[data-practice-skip]').addEventListener('click',close);
  panel.addEventListener('toggle',()=>{if(!panel.open)reset();});
  document.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',close));
})();
// Optional: keep the three key rules next to the robot's program, with a jump back into the recap.
(() => {
  const panel=document.getElementById('key-checklist');
  if(!panel)return;
  const jump=panel.querySelector('#checklist-open-recap');
  jump.addEventListener('click',()=>{
    const practice=document.getElementById('practice-06'),recap=document.getElementById('key-recap');
    if(!practice||!recap)return;
    practice.open=true;recap.open=true;
    const heading=recap.querySelector(':scope > summary');
    heading?.focus({preventScroll:true});
    heading?.scrollIntoView({block:'center',behavior:'instant'});
  });
})();
