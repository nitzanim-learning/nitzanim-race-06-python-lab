'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const prefix = 'nitzanim_v1_station0';
  const names = ['כספת ניצנים', 'קליק קבוצתי', 'מכבש מניפסטים', 'קיר הקולות של ניצנים', 'מעגל האמון והקול', 'מעבדת Python'];
  const titles = names.map((name, i) => `תחנה 0${i + 1} · ${name}`);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let selected = 5, toastTimer = 0;
  const nodes = [...document.querySelectorAll('.map-node')];
  function renderMap() {
    let blocked = false;
    let complete = [];
    try { complete = names.map((_, i) => localStorage.getItem(`${prefix}${i + 1}_complete`) === 'true'); }
    catch { blocked = true; }
    const count = complete.filter(Boolean).length;
    $('map-count').textContent = blocked ? 'שמירה לא זמינה' : `${count} מתוך 6 הושלמו`;
    $('map-status').textContent = blocked ? 'אין גישה להתקדמות שנשמרה בדפדפן הזה.' : count === 0 ? 'אין עדיין תחנות שהושלמו בדפדפן הזה.' : 'המפה מתעדכנת לפי ההתקדמות השמורה בדפדפן הזה.';
    nodes.forEach((node, i) => {
      node.dataset.done = String(Boolean(complete[i]));
      node.setAttribute('aria-pressed', String(i === selected));
      node.setAttribute('aria-label', `${titles[i]}: ${complete[i] ? 'הושלמה' : 'אין סימון סיום'}${i === 5 ? ', התחנה הזו' : ''}`);
      node.querySelector('.map-icon').setAttribute('d', complete[i] ? 'M3 8l3 3 7-7' : 'M8 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z');
    });
    const suffix = complete[selected] ? 'הושלמה' : blocked ? 'המצב השמור אינו זמין' : 'אין סימון סיום';
    $('map-detail').textContent = `${titles[selected]}: ${suffix}.`;
    $('map-skeleton').hidden = true;
    $('map-list').hidden = false;
  }
  nodes.forEach((node, i) => node.addEventListener('click', () => { selected = i; renderMap(); }));
  addEventListener('pageshow', renderMap);
  addEventListener('focus', renderMap);
  addEventListener('storage', e => { if (!e.key || e.key.startsWith(prefix)) renderMap(); });

  const soundButton = $('sound-toggle');
  let audio, enabled = false;
  const updateAudio = () => {
    soundButton.setAttribute('aria-pressed', String(enabled));
    soundButton.textContent = enabled ? 'צליל: פועל' : 'צליל: כבוי';
  };
  const mute = () => { enabled = false; updateAudio(); if (audio?.state === 'running') void audio.suspend().catch(() => {}); };
  const beep = (pitch = 520, offset = 0, victory = false) => {
    if (!enabled || reduce.matches || audio?.state !== 'running') return;
    const tone = audio.createOscillator(), volume = audio.createGain(), t = audio.currentTime + offset;
    tone.type = victory ? 'sine' : 'square'; tone.frequency.value = pitch;
    volume.gain.setValueAtTime(.0001, t);
    volume.gain.exponentialRampToValueAtTime(.035, t + .009);
    volume.gain.exponentialRampToValueAtTime(.0001, t + .125);
    tone.connect(volume).connect(audio.destination);
    tone.start(t); tone.stop(t + .13);
  };
  soundButton.addEventListener('click', async () => {
    if (enabled) { mute(); return; }
    if (reduce.matches) { toast('הצליל נשאר כבוי בגלל העדפת תנועה מופחתת במכשיר.'); return; }
    try {
      audio ||= new AudioContext();
      enabled = true; updateAudio();
      await audio.resume(); beep();
    } catch { mute(); toast('לא ניתן להפעיל צליל בדפדפן הזה.'); }
  });
  reduce.addEventListener('change', e => { if (e.matches) mute(); });

  function toast(text) {
    clearTimeout(toastTimer);
    $('v4-toast').textContent = text;
    toastTimer = setTimeout(() => { $('v4-toast').textContent = ''; }, 4500);
  }
  document.addEventListener('lab:phase', event => {
    if (event.detail === 'finish') { toast('הפולס הושלם. התעודה מוכנה להורדה.'); }
    else beep(630);
  });
  document.addEventListener('lab:feedback', event => beep(event.detail));
  document.addEventListener('lab:completed', renderMap);
  let won = false;
  document.addEventListener('lab:confirmed-completion', () => {
    if (won) return;
    won = true;
    [587.33, 739.99, 880, 1174.66].forEach((pitch, i) => beep(pitch, i * .09, true));
  });
  $('discussion-open').addEventListener('click', () => $('discussion').showModal());
  $('discussion-close').addEventListener('click', () => $('discussion').close());
  renderMap();
})();
