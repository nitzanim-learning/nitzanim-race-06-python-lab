'use strict';
(() => {
  // Printed event convenience. This is not authentication or a protected secret.
  const NEXT_CODE = 'NIZ-6P8';
  const key = 'nitzanim_v1_station06_gate';
  const get = id => document.getElementById(id);
  const badge = get('badge'), dialog = get('staff'), form = get('staff-form');
  const pin = get('staff-pin'), feedback = get('staff-feedback'), staffCode = get('staff-code');
  const next = get('next-station'), finishCode = get('finish-code');
  let attempt = 0;
  let timer, x, y, pressed = false, completed = false, revealed = false;
  try { revealed = localStorage.getItem(key) === 'revealed'; } catch { /* private browser */ }
  function cancel() {
    clearTimeout(timer); pressed = false; badge.classList.remove('holding');
  }
  function open() {
    if (!pressed || dialog.open) return;
    ++attempt; cancel(); form.reset(); staffCode.hidden = true; feedback.textContent = '';
    dialog.showModal(); pin.focus();
  }
  function arm() {
    if (pressed || dialog.open) return;
    pressed = true; badge.classList.add('holding'); timer = setTimeout(open, 1500);
  }
  badge.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    x = e.clientX; y = e.clientY; arm();
  });
  badge.addEventListener('pointermove', e => {
    if (pressed && Math.hypot(e.clientX - x, e.clientY - y) > 13) cancel();
  });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) badge.addEventListener(event, cancel);
  window.addEventListener('blur', cancel);
  badge.addEventListener('contextmenu', e => e.preventDefault());
  const isHoldKey = e => e.key === ' ' || e.key === 'Enter';
  badge.addEventListener('keydown', e => { if (isHoldKey(e)) { e.preventDefault(); if (!e.repeat) arm(); } });
  badge.addEventListener('keyup', e => { if (isHoldKey(e)) { e.preventDefault(); cancel(); } });
  get('staff-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { form.reset(); staffCode.hidden = true; staffCode.textContent = ''; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const current = ++attempt;
    const submitted = pin.value;
    const valid = await window.RaceAssist?.verifyLocalPin(submitted).catch(() => false);
    if (!dialog.open || current !== attempt || pin.value !== submitted) return;
    if (!valid) {
      feedback.textContent = 'קוד המדריכה אינו תואם.'; staffCode.hidden = true; pin.select(); return;
    }
    feedback.textContent = 'קוד המעבר לתחנה:';
    staffCode.hidden = false; staffCode.textContent = NEXT_CODE; pin.value = '';
  });
  function showFinishCode() { finishCode.hidden = false; finishCode.textContent = NEXT_CODE; }
  next.addEventListener('click', () => {
    if (!completed) return;
    revealed = true;
    try { localStorage.setItem(key, 'revealed'); } catch { /* private browser */ }
    showFinishCode();
  });
  document.addEventListener('lab:completed', () => {
    completed = true;
    if (revealed) showFinishCode();
  });
})();
