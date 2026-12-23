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
