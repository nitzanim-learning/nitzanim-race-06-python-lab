'use strict';
(() => {
  const KEY = 'nitzanim_v1_station06_progress';
  const TOTAL = 8;
  const get = id => document.getElementById(id);
  const stage = get('stage'), form = get('answer-form'), choices = get('options'), text = get('answer-text');
  const check = get('check'), hint = get('hint'), advance = get('advance'), hints = get('hints'), feedback = get('feedback');
  const title = get('question-title'), label = get('stage-label'), track = get('track');
  const loading = get('loading'), retry = get('retry'), note = get('load-note');
  const steps = Array.from({length:TOTAL}, () => track.appendChild(document.createElement('i')));
  let questions = [], question, chosen = '', persistence = true;
  let state = {index:0, solved:false, hints:0};
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Number.isInteger(saved.index) && saved.index >= 0 && saved.index <= TOTAL) {
      state = {index:saved.index, solved:saved.solved === true, hints:[0,1,2,3].includes(saved.hints) ? saved.hints : 0};
    }
  } catch { /* Unavailable or old state; writes are checked below. */ }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch {
      if (persistence) get('storage-note').textContent = 'הדפדפן לא שומר התקדמות. השאירו את הדף פתוח עד הסיום.';
      persistence = false;
    }
  }
  function valid(list) {
    return Array.isArray(list) && list.length === TOTAL && list.every((q,i) => q && q.id === i+1 &&
      (q.answerLabel === undefined || (typeof q.answerLabel === 'string' && q.answerLabel.trim())) &&
      ['topic','title','prompt','code','answer','explanation'].every(k => typeof q[k] === 'string' && q[k].trim()) &&
      ['text','choice'].includes(q.type) && Array.isArray(q.options) && q.options.every(x => typeof x === 'string') &&
      (q.type !== 'choice' || (new Set(q.options).size === q.options.length && q.options.length > 1 && q.options.includes(q.answer))) &&
      Array.isArray(q.hints) && q.hints.length === 2 && q.hints.every(x => typeof x === 'string' && x.trim()) && q.hints[1].includes('___'));
  }
  const tokens = /(f?"[^"\n]*"|f?'[^'\n]*'|\b(?:if|elif|else|not|and|or|for|in|def|return|True|False)\b|\b(?:print|enumerate|append|copy|get|strip|lower)\b|\b\d+\b)/g;
  function codeView(source) {
    const list = get('code'); list.replaceChildren(); list.scrollLeft = 0;
    source.split('\n').forEach((line,i) => {
      const row = list.appendChild(document.createElement('li'));
      const number = row.appendChild(document.createElement('span'));
      number.className = 'line-no'; number.setAttribute('aria-hidden','true'); number.textContent = i+1;
      const code = row.appendChild(document.createElement('code'));
      let end=0;
      for (const hit of line.matchAll(tokens)) {
        const [value] = hit;
        code.append(line.slice(end, hit.index));
        const token = code.appendChild(document.createElement('span'));
        token.className = /^[f]?["']/.test(value) ? 'str' : /^\d/.test(value) ? 'num' : /^(print|enumerate|append|copy|get|strip|lower)$/.test(value) ? 'builtin' : 'kw';
        token.textContent = value;
        end = hit.index + value.length;
      }
      code.append(line.slice(end) || (line ? '' : '\u00a0'));
    });
  }
  function normalize(value, exact) {
    const clean = value.normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'').replace(/\r\n?/g,'\n').trim();
    return exact ? clean : clean.toLowerCase();
  }
  function progress() {
    steps.forEach((el,i) => {
      el.classList.toggle('done', i < state.index || (i === state.index && state.solved));
      el.classList.toggle('current', i === state.index && !state.solved);
    });
    label.textContent = state.index >= TOTAL ? 'הושלמו כל 8 השלבים' : `שלב ${state.index+1} מתוך ${TOTAL}`;
  }
  const levels = ['כיוון חשיבה', 'תבנית קוד להשלמה', 'הפתרון המלא'];
  function solutionCode() {
    const code = document.createElement('pre'); code.dir = 'ltr'; code.textContent = question.answer;
    code.setAttribute('aria-label', question.answerLabel || 'תשובה נכונה');
    return code;
  }
  function renderHints() {
    hints.hidden = !state.hints;
    hints.replaceChildren(...levels.slice(0,state.hints).map((level,i) => {
      const li = document.createElement('li');
      const title = li.appendChild(document.createElement('strong')); title.textContent = level;
      if (i === 0) {
        const detail = li.appendChild(document.createElement('p')); detail.textContent = question.hints[0];
      } else if (i === 1) {
        const template = li.appendChild(document.createElement('pre')); template.dir = 'ltr'; template.textContent = question.hints[1];
      } else {
        li.appendChild(solutionCode());
        const detail = li.appendChild(document.createElement('p')); detail.textContent = 'למה זה עובד? ' + question.explanation;
      }
      return li;
    }));
    hint.textContent = state.hints >= 3 ? 'כל הרמזים פתוחים' : `רמז ${state.hints+1}`;
    hint.disabled = state.solved || state.hints >= 3;
  }
  function showSolved(animate) {
    check.hidden = true; hint.hidden = true; advance.hidden = false;
    advance.textContent = state.index === TOTAL-1 ? 'לסיום המעבדה ←' : 'לשלב הבא ←';
    text.disabled = true;
    for (const button of choices.children) {
      button.disabled = true; button.setAttribute('aria-pressed', String(button.textContent === question.answer));
    }
    if (question.type === 'text') text.value = question.answer;
    feedback.className = animate ? 'feedback good pop' : 'feedback good';
    const summary = document.createElement('strong'); summary.textContent = '✓ נכון!';
    const detail = document.createElement('span'); detail.textContent = question.explanation;
    feedback.replaceChildren(summary,detail,solutionCode());
  }
  function go(focus=false) {
    progress();
    if (state.index >= TOTAL) {
      stage.hidden = true; get('finish').hidden = false;
      document.dispatchEvent(new Event('lab:completed'));
      if (focus) get('finish-title').focus();
      return;
    }
    get('finish').hidden = true;
    stage.hidden = false; question = questions[state.index]; chosen = '';
    get('topic').textContent = question.topic;
    get('filename').textContent = `lab_${String(question.id).padStart(2,'0')}.py`;
    title.textContent = question.title; get('prompt').textContent = question.prompt;
    codeView(question.code);
    choices.hidden = question.type !== 'choice'; choices.replaceChildren();
    if (question.type === 'choice') for (const option of question.options) {
      const button = choices.appendChild(document.createElement('button'));
      button.type='button'; button.className='option'; button.dir='ltr'; button.textContent=option;
      button.setAttribute('aria-pressed','false');
      button.addEventListener('click', () => {
        chosen = option;
        for (const b of choices.children) b.setAttribute('aria-pressed',String(b===button));
        feedback.textContent = '';
      });
    }
    text.hidden = get('text-label').hidden = question.type !== 'text'; text.value = ''; text.disabled = false;
    check.hidden = hint.hidden = false; advance.hidden = true;
    feedback.className = 'feedback'; feedback.textContent = '';
    renderHints();
    if (state.solved) showSolved(false);
    if (focus) title.focus();
  }
  hint.addEventListener('click', () => {
    if (state.solved || state.hints >= 3) return;
    state.hints++; save(); renderHints();
    if (hint.disabled) check.focus();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!question || state.solved) return;
    const value = normalize(question.type === 'choice' ? chosen : text.value, question.caseSensitive);
    if (value !== normalize(question.answer, question.caseSensitive)) {
      feedback.className = 'feedback';
      feedback.textContent = !value ? (question.type === 'choice' ? 'בחרו תשובה לפני הבדיקה.' : 'כתבו תשובה לפני הבדיקה.') : 'זה עוד לא זה. עברו שוב על השורות, או פתחו רמז.';
      return;
    }
    state.solved = true; save(); progress(); showSolved(true); advance.focus();
  });
  advance.addEventListener('click', () => {
    if (!state.solved) return;
    state = {index:state.index+1, solved:false, hints:0}; save(); go(true);
  });
  function networkNotice() {
    const downloaded = location.protocol === 'file:';
    note.hidden = !downloaded && navigator.onLine;
    note.textContent = downloaded ? 'אתן בעותק המקומי. כל שלבי המעבדה זמינים בלי חיבור לרשת.' : 'אין חיבור לרשת. כל שלבי המעבדה כבר זמינים בדף.';
  }
  function start() {
    loading.hidden = false; retry.hidden = true;
    // GitHub Actions verifies this bundled copy against data/python-lab.json.
    try { questions = JSON.parse(get('offline-questions').textContent); } catch { questions = []; }
    loading.hidden = true; networkNotice();
    if (!valid(questions)) { retry.hidden = false; return; }
    get('progress').hidden = false; save(); go();
  }
  window.addEventListener('offline', networkNotice);
  window.addEventListener('online', networkNotice);
  get('retry-button').addEventListener('click', start);
  start();
})();
