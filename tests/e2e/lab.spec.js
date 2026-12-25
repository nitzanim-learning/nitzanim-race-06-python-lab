const {expect,test}=require('@playwright/test');
const facilitatorPin = '7096';
async function mockFacilitatorPin(page) {
  await page.addInitScript(({pin, publishedDigest}) => {
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = (algorithm, bytes) => {
      if (algorithm === 'SHA-256' && new TextDecoder().decode(bytes) === pin) {
        return Promise.resolve(Uint8Array.from(publishedDigest.match(/../g), pair => parseInt(pair, 16)).buffer);
      }
      return digest(algorithm, bytes);
    };
  }, {pin: facilitatorPin, publishedDigest: '712dca40936b39ce670dc803736fe3735cf99311030a928de039a36f77926230'});
}
const {default:AxeBuilder}=require('@axe-core/playwright');
const fs=require('node:fs/promises');
const fixtures=require('../../data/python_challenges.json');
const key='nitzanim_v1_station06_complete';
const previous='nitzanim_v1_station05_complete';
const stateKey='nitzanim_v1_station06_v3';
let errors;
const axe=async (page, include) => {
  const builder=new AxeBuilder({page});
  if(include)builder.include(include);
  const results=await builder.analyze();
  expect(results.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))).toEqual([]);
};
test.beforeEach(async ({page})=>{
  errors=[];
  await mockFacilitatorPin(page);
  await page.route("**/*supabase.co/**", r=>r.fulfill({json:[],headers:{'access-control-allow-origin':'*'}}));
  page.on('console', msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://dqskpereaqhyyqgpgmkz.supabase.co/rest/v1/race_progress*', r=>r.fulfill({json:[],headers:{'access-control-allow-origin':'*'}}));
  await page.goto('./');
  await expect(page.locator('#arcade-title')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
});
test.afterEach(async()=>{expect(errors).toEqual([]);});

test('map, audio opt-in, PIN gate, and accessibility',async({page})=>{
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','false');
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','true');
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','false');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('#v4-toast')).toContainText('תנועה מופחתת');
  await page.locator('#race-map summary').click();
  await expect(page.locator('#map-count')).toContainText('0 מתוך 6');
  await page.evaluate(([flag])=>localStorage.setItem(flag,'true'),[previous]);
  await page.reload();
  if(!await page.locator('#race-map').evaluate(d=>d.open))await page.locator('#race-map summary').click();
  await expect(page.locator('#map-count')).toContainText('1 מתוך 6');
  await page.locator('.map-node').nth(4).click();
  await expect(page.locator('#map-detail')).toContainText('הושלמה');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>innerWidth));
  await axe(page);
  const badge=page.locator('#badge');
  await badge.click();
  await expect(page.locator('#staff')).not.toBeVisible();
  await badge.focus();await page.keyboard.down('Enter');
  await expect(page.locator('#staff')).toBeVisible({timeout:3000});
  await page.keyboard.up('Enter');
  await page.locator('#staff-pin').fill('0000');await page.locator('#staff-form button[type=submit]').click();
  await expect(page.locator('#staff-feedback')).toContainText('אינו תואם');
  await expect(page.locator('#staff-code')).toBeHidden();
  await page.locator('#staff-pin').fill(facilitatorPin);await page.locator('#staff-form button[type=submit]').click();
  await expect(page.locator('#staff-code')).toHaveText('NIZ-6P8');
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBeNull();
  await axe(page);
  await page.locator('#staff-close').click();
  await expect(badge).toBeFocused();
});

test('persistent race return does not cover a focused mobile activity control',async({page},testInfo)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  const link=page.locator('.race-return-nav > .race-return-map');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href','https://nitzanim-learning.github.io/nitzanim-race-hub/#stations-heading');
  if (page.viewportSize().width > 640) return;
  await page.evaluate(({key,choice})=>localStorage.setItem(key,JSON.stringify({phase:'python',index:0,solved:true,testRan:true,testChoice:choice})),{key:stateKey,choice:fixtures.checks[0].answer});
  await page.reload();
  await expect(page.locator('#check-next')).toBeEnabled();
  await expect(page.locator('#check-counter')).toContainText('1 מתוך 7');
  const result=await page.evaluate(() => {
    const target=document.querySelector('#check-next');
    document.activeElement.blur();
    const link=document.querySelector('.race-return-nav > .race-return-map');
    const b=link.getBoundingClientRect();
    scrollBy({top:target.getBoundingClientRect().top-b.top-5,behavior:'instant'});
    const a=target.getBoundingClientRect();
    target.focus({preventScroll:true});
    return a.bottom > b.top && a.top < b.bottom && a.right > b.left && a.left < b.right;
  });
  expect(result).toBe(true);
  await expect.poll(()=>page.evaluate(() => {
    const a=document.activeElement.getBoundingClientRect();
    const b=document.querySelector('.race-return-nav > .race-return-map').getBoundingClientRect();
    return a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right;
  })).toBe(true);
  await page.screenshot({path:testInfo.outputPath('station-06-round4.png')});
});

function pathFor(g){
  const dirs={left:[0,-1],up:[-1,0],down:[1,0],right:[0,1]};
  const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  function steps(at,path,heard){
    if(path.length===g.steps)return heard===3&&equal(at,g.target)?path:null;
    for(const [k,ds] of Object.entries(dirs)){
      const target=at.map((v,i)=>v+ds[i]);
      if(target.some((v,i)=>v<0||v>=[g.rows,g.cols][i])||g.blocked.some(w=>equal(target,w)))continue;
      const index=[g.charge,g.collect,g.target].findIndex(w=>equal(target,w));
      if(index>heard)continue;
      const next=steps(target,[...path,k],heard+(index===heard?1:0));
      if(next)return next;
    }
    return null;
  }
  return steps(g.start,[],0);
}

test('robot undoes a single step, restores the count, and still finishes',async({page},testInfo)=>{
  const index=fixtures.checks.findIndex(q=>q.grid), grid=fixtures.checks[index].grid;
  await page.evaluate(({key,index})=>localStorage.setItem(key,JSON.stringify({phase:'python',index})),{key:stateKey,index});
  await page.reload();
  const undo=page.locator('#grid-undo'), info=page.locator('#robot-info');
  const route=pathFor(grid);
  const step=direction=>page.locator(`#robot-controls [data-dir=${direction}]`).click();
  await expect(undo).toBeDisabled();
  await step(route[0]); await step(route[1]);
  await expect(info).toContainText('צעדים: 2 מתוך 6');
  await undo.click(); await expect(info).toContainText('צעדים: 1 מתוך 6');
  await expect(info).toContainText('הצעד האחרון בוטל');
  await page.locator('#grid-area').screenshot({path:testInfo.outputPath('station-06-round5.png')});
  await page.reload(); await expect(info).toContainText('צעדים: 1 מתוך 6');
  for (const direction of route.slice(1)) await step(direction);
  await expect(page.locator('#check-next')).toBeEnabled(); await expect(undo).toBeHidden();
});

test('offline full activity, timed hints, three core checks, finale and certificate',async({page,context},testInfo)=>{
  test.setTimeout(90000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(([p])=>{
    localStorage.setItem(p,'true');
    localStorage.setItem('nitzanim_v1_team_name','צוות בדיקה');
    localStorage.setItem('nitzanim_v1_hub_registered_team','צוות בדיקה');
    localStorage.setItem('nitzanim_v1_start_time',String(Date.now()-151000));
    localStorage.setItem('nitzanim_v1_station03_manifesto','לומדות יחד בהקשבה.');
  },[previous]);
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#arcade-title')).toBeVisible();
  await page.locator('#race-map summary').click();
  await expect(page.locator('#map-count')).toContainText('1 מתוך 6');
  await page.screenshot({path:testInfo.outputPath('map-offline.png'),fullPage:true});
  await page.locator('#race-map summary').click();
  await page.locator('#flight-op').selectOption('==');
  await page.locator('#flight-value').selectOption('rock');
  await page.locator('#flight-cmd').selectOption('append');
  await page.locator('#arcade-play').click();
  await expect(page.locator('#arcade-status')).toContainText('3 סלעים');
  await expect(page.locator('#flight-next')).toBeHidden();
  await page.locator('#flight-value').selectOption('diamond');
  await page.locator('#arcade-play').click();
  await expect(page.locator('#flight-route [data-visit=collected]')).toHaveCount(3);
  await expect(page.locator('#flight-route [data-active]')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#flight-value')).toHaveValue('diamond');
  await expect(page.locator('#flight-next')).toBeVisible();
  await page.locator('#flight-next').click();
  await expect(page.locator('#check-title')).toBeVisible();
  await page.clock.install();
  const core=fixtures.checks.filter(q=>[2,5,7].includes(q.id));
  await expect(page.locator('#paper-checks > *')).toHaveCount(3);
  for(const [index,q] of core.entries()){
    await expect(page.locator('#check-counter')).toContainText(`${index+1} מתוך 3`);
    if(index===0){
      await page.locator('#hint-next').click();
      await expect(page.locator('#hint-log li')).toHaveCount(1);
      await expect(page.locator('#hint-next')).toBeDisabled();
      await page.reload();
      await expect(page.locator('#hint-next')).toBeDisabled();
      await page.clock.fastForward(15100);
      await page.locator('#hint-next').click();
      await expect(page.locator('#hint-log li')).toHaveCount(2);
      await page.clock.fastForward(15100);
      await page.locator('#hint-next').click();
      await expect(page.locator('#hint-log li')).toHaveCount(3);
      await axe(page);
    }
    await expect(page.locator('#check-title')).toHaveText(q.title);
    if(q.grid){
      const path=pathFor(q.grid);expect(path).toHaveLength(6);
      await page.locator('#grid-area').screenshot({path:testInfo.outputPath('station-06-r54-robot.png')});
      for(const direction of path) await page.locator(`[data-dir=${direction}]`).click();
    } else if (q.tests) {
      const incorrect = (q.answer + 1) % q.options.length;
      await page.locator('#check-token').selectOption(String(incorrect));
      await page.locator('#check-run').click();
      const details=page.locator('#check-test-details');
      await expect(details).not.toHaveAttribute('open','');
      await expect(page.locator('#check-test-results li')).toHaveCount(q.tests.length - 1);
      const failure=page.locator('#check-first-failure [data-pass=false]');
      await expect(failure).toBeVisible();
      await expect(failure).toHaveAttribute('data-first-failure','true');
      const failureNumber=await failure.locator('strong').textContent();
      await expect(page.locator('#check-feedback')).toContainText(failureNumber.match(/\d+/)[0]);
      expect(await page.locator('#check-feedback').evaluate(node=>Boolean(node.compareDocumentPosition(document.querySelector('#check-first-failure')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
      if (q.id===2) await page.locator('#view-python').screenshot({path:testInfo.outputPath('station-06-r54-boundary.png')});
      for (const label of ['קלט:', 'צפוי:', 'בפועל:']) await expect(failure).toContainText(label);
      await expect(page.locator('#check-test-results li').first()).toBeHidden();
      await details.locator('summary').press('Enter');
      await expect(page.locator('#check-test-results li').first()).toBeVisible();
      await expect(page.locator('#check-next')).toBeDisabled();
      await page.reload();
      await expect(failure).toBeVisible();
      await expect(details).not.toHaveAttribute('open','');
      await page.locator('#check-token').selectOption(String(q.answer));
      await page.locator('#check-run').click();
      await expect(page.locator('#check-first-failure')).toBeHidden();
      await expect(page.locator('#check-feedback')).toContainText(`${q.tests.length} מתוך ${q.tests.length} בדיקות עברו`);
      await expect(details).not.toHaveAttribute('open','');
      await expect(page.locator('#check-test-results [data-pass=true]')).toHaveCount(q.tests.length);
      if (q.id===2) await page.locator('#view-python').screenshot({path:testInfo.outputPath('station-06-r55-success.png')});
      await details.locator('summary').press('Enter');
      await expect(page.locator('#check-test-results li').first()).toBeVisible();
    } else await page.locator('#check-options button').nth(q.answer).click();
    await page.locator('#check-next').click();
  }
  if (await page.locator('#view-team').count()) {
    await expect(page.locator('#team-title')).toBeVisible();
    const correction = page.locator('#debug-status code');
    await expect(page.locator('.debug-pick').first()).toBeDisabled();
    await expect(correction).toHaveCount(0);
    for (const claim of await page.locator('.debug-claim').all()) await claim.click();
    await page.locator('.debug-pick').first().click();
    await expect(page.locator('#predict-card')).toBeHidden();
    await expect(correction).toHaveCount(0);
    await page.locator('.debug-pick').nth(1).click();
    await expect(page.locator('#debug-lines code').nth(1)).toHaveText('battery = battery - 3');
    await expect(correction).toHaveText(['battery = battery + 3','7 + 3 = 10']);
    await expect(page.locator('#predict-card')).toBeVisible();
    await expect(page.locator('#predict-main-run')).toBeDisabled();
    await page.locator('#predict-main-change').selectOption('1');
    await expect(page.locator('#predict-main-run')).toBeDisabled();
    await page.locator('#predict-main-guess').fill('20');
    await page.screenshot({path:testInfo.outputPath('team-offline.png'),fullPage:true});
    await page.locator('#predict-main-run').click();
    await expect(page.locator('#predict-main-result')).toContainText('הפלט: 20');
    await axe(page);
    await page.reload();
    await expect(correction).toHaveText(['battery = battery + 3','7 + 3 = 10']);
    await page.locator('#team-next').click();
  }
  await expect(page.locator('#pulse-title')).toBeVisible();
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBeNull();
  if((await page.locator('#pulse-mode').getAttribute('aria-pressed'))==='false')await page.locator('#pulse-mode').click();
  for(let i=0;i<10;i++)await page.locator('#pulse-tap').click();
  await expect(page.locator('#finish-title')).toBeVisible();
  await expect(page.locator('.race-return-nav > .race-return-map')).toBeVisible();
  await expect(page.locator('#finish .race-finish-link')).toHaveAttribute('href','https://nitzanim-learning.github.io/nitzanim-race-hub/#stations-heading');
  await expect(page.locator('#cert-team')).toHaveText('צוות בדיקה');
  await expect(page.locator('#cert-duration')).toContainText('זמן מתחילת המרוץ עד לסיום תחנה 06:');
  await expect(page.locator('#cert-manifesto')).toHaveText('לומדות יחד בהקשבה.');
  await expect(page.locator('#map-count')).toContainText('2 מתוך 6');
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe('true');
  expect(await page.evaluate(k=>localStorage.getItem(k),previous)).toBe('true');
  await page.locator('#discussion-open').click();
  await expect(page.locator('#discussion-question')).toContainText('באיזה שלב');
  await axe(page);
  await page.locator('#discussion-close').click();
  await page.locator('#next-station').click();
  await expect(page.locator('#finish-code')).toHaveText('NIZ-6P8');
  if (await page.locator('#v5-trivia').count()) {
    await expect(page.locator('#v5-trivia')).toBeVisible();
    await page.locator('#trivia-skip').click();
    await page.locator('#secret-word').fill('אבגדהו');
    await page.locator('#secret-form button').click();
    await expect(page.locator('#secret-status')).toContainText('זה עוד לא התחבר');
    await page.locator('#secret-word').fill('ניצנים');
    await page.locator('#secret-form button').click();
    await expect(page.locator('#v5-surprise')).toBeVisible();
    await axe(page);
    await page.screenshot({path:testInfo.outputPath('surprise-offline.png')});
    await page.locator('#surprise-close').click();
    await page.locator('#journey-open').click();
    await expect(page.locator('#journey-team')).toHaveText('צוות בדיקה');
    await expect(page.locator('#journey-manifesto')).toHaveText('לומדות יחד בהקשבה.');
    await expect(page.locator('.v5-journey-badges [data-done=true]')).toHaveCount(2);
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=','base64');
    await page.locator('#journey-file').setInputFiles({name:'station02.png',mimeType:'image/png',buffer:png});
    await expect(page.locator('#journey-photo')).toBeVisible();
    await axe(page);
    await page.screenshot({path:testInfo.outputPath('journey-offline.png')});
    await page.locator('#journey-close').click();
    await page.locator('#bonus-open').click();
    await page.locator('#predict-bonus-change').selectOption('1');
    await page.locator('#predict-bonus-guess').fill('29');
    await page.locator('#predict-bonus-run').click();
    await expect(page.locator('#predict-bonus-result')).toContainText('הפלט: 29');
    await page.locator('#bonus-close').click();
  }
  const download=page.waitForEvent('download'); await page.locator('#save-certificate').click();
  const file=await download;
  await file.saveAs(testInfo.outputPath('certificate.png'));
  const png=await fs.readFile(testInfo.outputPath('certificate.png'));
  expect(png.subarray(1,4).toString()).toBe('PNG');
  expect(png.readUInt32BE(16)).toBe(1200);
  await axe(page);
  await page.screenshot({path:testInfo.outputPath('finish-offline.png'),fullPage:true});
  await page.reload();
  await expect(page.locator('#finish-code')).toHaveText('NIZ-6P8');
  await page.locator('#legacy-start').click();
  await expect(page.locator('#check-counter')).toContainText('1 מתוך 8');
  await page.getByRole('button',{name:'חזרה לתעודה',exact:true}).click();
  await expect(page.locator('#finish-title')).toBeVisible();
  expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).pulse,stateKey)).toBe(100);
});

test('existing completed session upgrades without overwriting other stations and supports certificate fallback',async({page})=>{
  await page.evaluate(([state,other])=>{
    localStorage.setItem(state,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()}));
    localStorage.setItem(other,'legacy-status');
  },[stateKey,previous]);
  await page.reload();
  await expect(page.locator('#finish-title')).toBeVisible();
  await expect(page.locator('#cert-name')).toBeVisible();
  await expect(page.locator('#cert-duration')).toBeHidden();
  await expect(page.locator('#cert-manifesto')).toContainText('אנחנו שואלות שאלות');
  await page.locator('#cert-name').fill('צוות מקומי');
  await page.reload();
  await expect(page.locator('#cert-name')).toHaveValue('צוות מקומי');
  expect(await page.evaluate(k=>localStorage.getItem(k),key)).toBe('true');
  expect(await page.evaluate(k=>localStorage.getItem(k),previous)).toBe('legacy-status');
  expect(await page.evaluate(()=>localStorage.getItem('nitzanim_v1_team_name'))).toBeNull();
  await page.locator('#legacy-start').click();
  const extra=require('../../data/python-lab.json');
  for(const q of extra){
    await expect(page.locator('#check-counter')).toContainText(`${q.id} מתוך 8`);
    await page.locator('#check-options').getByRole('button',{name:q.answer,exact:true}).click();
    await page.locator('#check-next').click();
  }
  await expect(page.locator('#finish-title')).toBeVisible();
});

test('optional robot workshop checks a queued program and pinpoints its first bad step', async ({page,context},testInfo) => {
  const workshop=page.locator('#robot-workshop');
  await expect(workshop).toBeHidden();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.evaluate(key => localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})), stateKey);
  await context.setOffline(true); await page.reload();
  const saved=await page.evaluate(key=>localStorage.getItem(key),stateKey);
  await expect(workshop).toBeVisible(); await expect(workshop).not.toHaveAttribute('open','');
  await expect(workshop).toContainText('הזמן הכללי ממשיך לרוץ גם אחרי סיום התחנה');
  await workshop.locator(':scope > summary').press('Enter');
  const slots=workshop.locator('#queue-slots select');
  const run=workshop.locator('#queue-run'), message=workshop.locator('#queue-status');
  await expect(run).toBeDisabled();
  await slots.nth(0).selectOption('right-2'); await slots.nth(1).selectOption('right-2');
  await run.click(); await expect(message).toContainText('פקודה 2 נעצרה בצעד 2');
  await expect(slots.nth(1)).toHaveAttribute('aria-invalid','true');
  await slots.nth(0).selectOption('right-1'); await slots.nth(1).selectOption('up-2');
  await slots.nth(2).selectOption('up-1'); await slots.nth(3).selectOption('right-2');
  await run.click(); await expect(message).toContainText('ליעד בלי סוללה');
  await slots.nth(0).selectOption('up-1'); await run.click();
  await expect(message).toContainText('פקודה 1 נעצרה בצעד 1: יש קיר');
  await slots.nth(0).selectOption('right-2'); await slots.nth(1).selectOption('right-1');
  await slots.nth(2).selectOption('up-2'); await slots.nth(3).selectOption('up-1');
  await run.press('Enter'); await expect(message).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await expect(slots.nth(1)).not.toHaveAttribute('aria-invalid');
  await expect(workshop.locator('#queue-map')).toHaveAttribute('aria-label',/סוללה נאספה/);
  await axe(page,'#robot-workshop');
  expect(await page.evaluate(key=>localStorage.getItem(key),stateKey)).toBe(saved);
  await workshop.screenshot({path:testInfo.outputPath('station-06-round6.png')});
  await workshop.locator('#queue-reset').click(); await expect(slots.first()).toBeFocused(); await expect(run).toBeDisabled();
  await expect(page.locator('#next-station')).toBeEnabled();
});

test('robot workshop has a second board with a conditional gate and preserves separate programs',async ({page,context},testInfo)=>{
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.evaluate(key => localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})), stateKey);
  await context.setOffline(true); await page.reload();
  const saved=await page.evaluate(key=>localStorage.getItem(key),stateKey);
  const workshop=page.locator('#robot-workshop'); await workshop.locator(':scope > summary').click();
  const level=workshop.locator('#queue-level'), slots=workshop.locator('#queue-slots select');
  const note=workshop.locator('#queue-gate-note'), map=workshop.locator('#queue-map');
  const run=workshop.locator('#queue-run'), message=workshop.locator('#queue-status');
  await expect(note).toBeHidden(); await slots.first().selectOption('right-2');
  await level.selectOption('gate'); await expect(note).toBeVisible();
  await expect(map).toHaveAttribute('aria-label',/שער סגור/);
  await slots.nth(0).selectOption('up-2'); await slots.nth(1).selectOption('right-2');
  await run.click(); await expect(message).toContainText('פקודה 2 נעצרה בצעד 2: השער סגור');
  await expect(slots.nth(1)).toHaveAttribute('aria-invalid','true');
  const trace=workshop.locator('#queue-trace'); await trace.locator('summary').click();
  const prev=trace.locator('#trace-prev'), next=trace.locator('#trace-next'), position=trace.getByRole('status');
  await expect(position).toContainText('הפקודה 2 נעצרה בצעד 2');
  await prev.press('Enter'); await expect(position).toContainText('שלב 4 מתוך 5');
  await level.selectOption('basic'); await expect(trace).toBeHidden(); await expect(slots.nth(0)).toHaveValue('right-2'); await expect(slots.nth(1)).toHaveValue('');
  await level.selectOption('gate'); await expect(slots.nth(1)).toHaveValue('right-2');
  const solution=['up-2','up-1','down-1','right-2','up-1'];
  for (const [i,command] of solution.entries()) await slots.nth(i).selectOption(command);
  await run.press('Enter'); await expect(message).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await expect(map).toHaveAttribute('aria-label',/שער פתוח/);
  await trace.locator('summary').click();
  await expect(position).toContainText('שלב 8 מתוך 8');
  for(let i=0;i<5;i++) await prev.press('Enter');
  await expect(position).toContainText('שלב 3 מתוך 8');
  await expect(map).toHaveAttribute('aria-label',/שער סגור/);
  await next.press('Enter'); await expect(position).toContainText('הסוללה נאספה');
  await expect(map).toHaveAttribute('aria-label',/שער פתוח/);
  await expect(trace.locator('#trace-map .current')).toContainText('✓');
  await trace.screenshot({path:testInfo.outputPath('station-06-round8.png')});
  await trace.locator('summary').click();
  await workshop.locator('#queue-view-map').press('Enter'); await expect(map).toBeFocused(); await expect(map).toBeInViewport();
  await axe(page,'#robot-workshop');
  expect(await page.evaluate(key=>localStorage.getItem(key),stateKey)).toBe(saved);
  await workshop.screenshot({path:testInfo.outputPath('station-06-round7.png')});
});

test('blocked storage does not prevent play and reports an unavailable map',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage disabled','SecurityError');}}));
  await page.reload();
  await page.locator('#race-map summary').click();
  await expect(page.locator('#map-count')).toHaveText('שמירה לא זמינה');
  await expect(page.locator('#map-detail')).toContainText('אינו זמין');
  await page.locator('#flight-op').selectOption('!=');
  await page.locator('#flight-value').selectOption('rock');
  await page.locator('#flight-cmd').selectOption('append');
  await page.locator('#arcade-play').click();
  await expect(page.locator('#flight-next')).toBeVisible();
});

test('keyboard facilitator access and two inactivity clues for the arcade', async ({page}) => {
  if (await page.locator('#v5-splash').isVisible()) await page.locator('#v5-splash').click();
  for (const key of ['Enter','Space']) {
    await page.locator('#badge').press(key);
    await expect(page.locator('#staff')).toBeVisible({timeout:600});
    await expect(page.locator('#staff-pin')).toBeFocused();
    await page.locator('#staff-close').click();
  }
  await page.clock.install();
  const hint = page.locator('#view-arcade #station-hint');
  await expect(hint).toBeHidden();
  // Create ordinary team activity after the fake clock is installed.
  await page.locator('#arcade-title').click();
  await page.clock.fastForward(181000);
  await hint.locator('button').click();
  await expect(hint.locator('[role=status]')).toContainText('המסלול');
  await hint.locator('button').click();
  await expect(hint.locator('[role=status]')).toContainText('בהודעה');
});

test('victory chime occurs once on confirmed completion, not on restored or demo state', async ({page}) => {
  await page.addInitScript(() => {
    window.victoryTones = [];
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function() {
      const tone=original.call(this), start=tone.start;
      tone.start=(...args)=>{ if (tone.type==='sine') window.victoryTones.push(Math.round(tone.frequency.value)); start.apply(tone,args); };
      return tone;
    };
  });
  await page.reload();
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed','true');
  await page.evaluate(()=>document.dispatchEvent(new CustomEvent('lab:phase',{detail:'finish'})));
  expect(await page.evaluate(()=>window.victoryTones)).toEqual([]);
  await page.locator('#badge').press('Enter');
  await page.locator('#staff-pin').fill(facilitatorPin);
  await page.locator('#staff-form button[type=submit]').click();
  await page.locator('#staff-release').click();
  await expect(page.locator('#finish-title')).toBeVisible();
  expect(await page.evaluate(()=>window.victoryTones)).toEqual([587,740,880,1175]);
  await page.reload();
  await expect(page.locator('#finish-title')).toBeVisible();
  expect(await page.evaluate(()=>window.victoryTones)).toEqual([]);
});

test('local six-station completion stops only the display and points to official results', async ({page}) => {
  await page.goto('./');
  await page.evaluate(() => {
    const seed=(key,value)=>localStorage.setItem(`nitzanim_v1_${key}`,value);
    seed('team_name','Local test'); seed('hub_registered_team','Local test'); seed('start_time',Date.now()-30000);
    for(let i=1;i<=5;i++) seed(`station0${i}_complete`,i===1?'1':'true');
  });
  await page.reload();
  const timer=page.locator('#race-time'), finish=page.locator('#race-local-finish');
  await expect(timer).toBeVisible(); await expect(finish).toBeHidden();
  const before=await timer.textContent(); await expect(timer).not.toHaveText(before);
  await page.evaluate(() => {localStorage.setItem('nitzanim_v1_station06_complete','true');window.dispatchEvent(new Event('race:station-complete'));});
  await expect(timer).toBeHidden(); await expect(timer).toHaveText('');
  await expect(finish).toBeVisible(); await expect(finish).toContainText('6 מתוך 6 שמורות במכשיר');
  await expect(finish.getByRole('link')).toHaveAttribute('href','https://nitzanim-learning.github.io/nitzanim-race-hub/scoreboard.html');
  await expect(page.locator('[data-race-entry-summary]')).toContainText('6 מתוך 6 במכשיר');
  await page.reload(); await expect(finish).toBeVisible(); await expect(timer).toBeHidden();
  await page.evaluate(() => {localStorage.removeItem('nitzanim_v1_station06_complete');window.dispatchEvent(new Event('storage'));});
  await expect(timer).toBeVisible(); await expect(finish).toBeHidden();
});

test('mobile persistent return is in a separate touch-safe workshop tray',async({page},testInfo)=>{
  test.skip(!testInfo.project.name.includes('mobile'));
  for(const width of [320,375]) {
    await page.setViewportSize({width,height:width===320?568:812});
    await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
    await page.reload();
    const summary=page.locator('#robot-workshop > summary');
    await summary.tap(); await expect(page.locator('body')).toHaveClass(/workshop-docked/);
    const first=page.locator('#queue-slots select').first(), link=page.locator('.race-return-nav > .race-return-map');
    const target=await first.evaluate(el=>{
      const scroll=document.querySelector('.wrap'), tray=document.querySelector('.race-return-nav');
      const desiredBottom=scroll.getBoundingClientRect().bottom-2;
      scroll.scrollBy(0,el.getBoundingClientRect().bottom-desiredBottom);
      const r=el.getBoundingClientRect();
      const y=r.top+r.height/2, x=r.left+r.width*.1;
      window.reached=false;el.addEventListener('touchstart',e=>{if(e.isTrusted) window.reached=true;},{once:true});
      return {x,y,noOverlap:r.bottom<tray.getBoundingClientRect().top,pointIsControl:document.elementFromPoint(x,y)===el};
    });
    expect(target.noOverlap).toBe(true); expect(target.pointIsControl).toBe(true);
    await page.touchscreen.tap(target.x,target.y);
    await expect.poll(()=>page.evaluate(()=>window.reached)).toBe(true);
    await expect(link).toBeInViewport();
    await expect(link).toHaveAttribute('href','https://nitzanim-learning.github.io/nitzanim-race-hub/#stations-heading');
    await page.keyboard.press('Escape'); await summary.tap();
    await expect(page.locator('body')).not.toHaveClass(/workshop-docked/);
    await expect(summary).toBeInViewport();
  }
});

test('optional repair preset preserves existing programs and needs one correction',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const workshop=page.locator('#robot-workshop');await workshop.locator(':scope > summary').click();
  const repair=workshop.locator('#queue-repair');await repair.locator('summary').click();
  const preset=repair.locator('#queue-preset'), slots=workshop.locator('#queue-slots select'), level=workshop.locator('#queue-level');
  const status=workshop.locator('#queue-status'), run=workshop.locator('#queue-run');
  await slots.first().selectOption('right-1');await expect(preset).toBeDisabled();
  await level.selectOption('gate');await expect(preset).toBeEnabled();await preset.press('Enter');
  await expect(slots.first()).toBeFocused();await expect(preset).toBeDisabled();
  await run.click();await expect(status).toContainText('פקודה 2 נעצרה בצעד 2: השער סגור');
  await slots.nth(1).selectOption('up-1');await run.click();await expect(status).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await level.selectOption('basic');await expect(slots.first()).toHaveValue('right-1');await expect(preset).toBeDisabled();
  await workshop.locator('#queue-reset').click();await preset.click();await run.click();
  await expect(status).toContainText('פקודה 2 נעצרה בצעד 2: יש קיר');
  await slots.nth(1).selectOption('right-1');await run.click();await expect(status).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await repair.screenshot({path:testInfo.outputPath('station-06-round10.png')});
});

test('compares separate commands and grid steps for successful distinct programs only',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();const shop=page.locator('#robot-workshop');await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), run=shop.locator('#queue-run'), level=shop.locator('#queue-level');
  const comparison=shop.locator('#queue-compare'), table=comparison.locator('table'), state=comparison.getByRole('status');
  const use=async steps=>{for(let i=0;i<5;i++) await slots.nth(i).selectOption(steps[i]||'');await run.click();};
  await use(['left-1']);await expect(comparison).toBeHidden();
  await use(['right-2','right-1','up-2','up-1']);await comparison.locator('summary').click();
  await expect(state).toContainText('הריצו תוכנית אחרת');await expect(table).toBeHidden();
  await run.click();await expect(table).toBeHidden();
  await use(['right-1','right-1','right-1','up-2','up-1']);
  await expect(table.locator('tbody tr').first().getByRole('cell')).toHaveText(['ראשונה','4','6']);
  await expect(table.locator('tbody tr').last().getByRole('cell')).toHaveText(['שנייה','5','6']);
  await expect(state).toContainText('פחות פקודות בתוכנית הראשונה; אותו מספר צעדים');
  await comparison.screenshot({path:testInfo.outputPath('station-06-round11.png')});
  await use(['right-2','left-1','right-2','up-2','up-1']);
  await expect(state).toContainText('אותו מספר פקודות; פחות צעדים בתוכנית הראשונה');
  await level.selectOption('gate');await expect(comparison).toBeHidden();
  await level.selectOption('basic');await comparison.locator('summary').click();await expect(table.locator('tbody tr')).toHaveCount(2);
  await page.reload();await shop.locator(':scope > summary').click();await expect(comparison).toBeHidden();
});

test('optional command budget distinguishes successful routes without blocking exit',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();const shop=page.locator('#robot-workshop');await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), run=shop.locator('#queue-run'), level=shop.locator('#queue-level');
  const comparison=shop.locator('#queue-compare'), budget=shop.locator('#queue-budget'), result=budget.locator('#queue-budget-status');
  const use=async steps=>{for(let i=0;i<5;i++) await slots.nth(i).selectOption(steps[i]||'');await run.click();};
  await expect(comparison).toBeHidden();
  const five=['right-1','right-1','right-1','up-2','up-1'];
  await use(five); await comparison.locator('summary').click(); await budget.getByRole('checkbox').check();
  await run.click();await expect(result).toContainText('המסלול הצליח עם 5 פקודות');
  await expect(shop.locator('#queue-status')).toContainText('הצלחתן');
  await use(['right-2','right-1','up-2','up-1']);
  await expect(result).toContainText('אתגר הפקודות הושלם');
  await budget.screenshot({path:testInfo.outputPath('station-06-round12.png')});
  await budget.getByRole('checkbox').uncheck(); await expect(result).toBeEmpty();
  await level.selectOption('gate'); await expect(budget).toBeHidden();
});

test('third workshop board requires a checkpoint before collecting the battery',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();const shop=page.locator('#robot-workshop');await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), run=shop.locator('#queue-run'), level=shop.locator('#queue-level'), board=shop.locator('#queue-map');
  const note=shop.locator('#queue-checkpoint-note'), status=shop.locator('#queue-status');
  await slots.first().selectOption('right-1');await expect(note).toBeHidden();
  await level.selectOption('checkpoint');await expect(note).toBeVisible();await expect(shop.locator('#queue-repair')).toBeHidden();
  await expect(board).toHaveAttribute('aria-label',/תחנת בדיקה שטרם בוקר בה/);
  const use=async steps=>{for(let i=0;i<5;i++) await slots.nth(i).selectOption(steps[i]||'');await run.click();};
  await use(['up-2','up-1','right-1']);await expect(status).toContainText('צריך לבקר בתחנת הבדיקה לפני הסוללה');
  await expect(slots.nth(2)).toHaveAttribute('aria-invalid','true');
  await use(['right-2','up-2','up-1','left-1','right-2']);await expect(status).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await expect(board).toHaveAttribute('aria-label',/תחנת בדיקה שבוקר בה/);
  const replay=shop.locator('#queue-trace'); await replay.locator('summary').click();
  await expect(replay.getByRole('status')).toContainText('הרובוט ביקר בתחנת הבדיקה');
  await replay.screenshot({path:testInfo.outputPath('station-06-round13.png')});
  for(let i=0;i<7;i++) await replay.getByRole('button',{name:'צעד קודם'}).click();
  await expect(replay.getByRole('status')).toContainText('עוד לא ביקר בתחנת הבדיקה');
  await level.selectOption('basic');await expect(slots.first()).toHaveValue('right-1');
  await expect(note).toBeHidden();await expect(shop.locator('#queue-repair')).toBeVisible();
});

test('optional prediction uses the final location for successful and failed robot programs',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();const shop=page.locator('#robot-workshop');await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), run=shop.locator('#queue-run'), level=shop.locator('#queue-level');
  const predictor=shop.locator('#queue-predict'), row=predictor.locator('#queue-predict-row'), col=predictor.locator('#queue-predict-col'), report=predictor.locator('#queue-predict-status');
  await predictor.locator('summary').click(); await expect(row).toBeDisabled();
  await slots.first().selectOption('up-2');
  await row.selectOption({value:'4'});await col.selectOption({value:'1'});await run.click();
  await expect(shop.locator('#queue-status')).toContainText('יש קיר');await expect(report).toContainText('התחזית התאימה');
  await slots.first().selectOption('right-2');await expect(row).toHaveValue('');await expect(report).toBeEmpty();
  await slots.nth(1).selectOption('right-1');await slots.nth(2).selectOption('up-2');await slots.nth(3).selectOption('up-1');
  await row.selectOption({value:'1'});await col.selectOption({value:'3'});await run.click();
  await expect(shop.locator('#queue-status')).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await expect(report).toContainText('שורה 1 מלמעלה, טור 4 משמאל');
  await col.selectOption({value:'4'});await run.click();await expect(report).toContainText('התחזית התאימה');
  await predictor.screenshot({path:testInfo.outputPath('station-06-round14.png')});
  await level.selectOption('gate');await expect(row).toHaveValue('');await expect(row).toBeDisabled();
  await page.reload();await shop.locator(':scope > summary').click();
  await predictor.locator('summary').click();await expect(row).toHaveValue('');await expect(col).toHaveValue('');
});

test('loop board repeats the same ordered pair and keeps other drafts',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const shop=page.locator('#robot-workshop'); await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), level=shop.locator('#queue-level'), run=shop.locator('#queue-run');
  const code=shop.locator('#queue-code'), status=shop.locator('#queue-status'), trace=shop.locator('#queue-trace');
  await slots.first().selectOption('right-2'); await level.selectOption('loop');
  await expect(slots.nth(2)).toBeHidden(); await expect(shop.locator('#queue-loop-note')).toBeVisible();
  await slots.first().selectOption('up-2'); await expect(run).toBeDisabled();
  await slots.nth(1).selectOption('right-1'); await expect(run).toBeEnabled();
  await run.click(); await expect(status).toContainText('חזרה 1, פקודה 1 נעצרה בצעד 2: יש קיר');
  await expect(slots.first()).toHaveAttribute('aria-invalid','true');
  await slots.first().selectOption('up-1');
  expect(await code.textContent()).toBe('for _ in range(2):\n    move("up", steps=1)\n    move("right", steps=1)');
  await run.click(); await expect(status).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await trace.locator('summary').click(); await expect(trace.getByRole('status')).toContainText('חזרה 2, פקודה 2');
  await expect(trace.getByRole('status')).toContainText('שלב 5 מתוך 5');
  await shop.locator('#queue-loop-note').screenshot({path:testInfo.outputPath('station-06-round15-note.png')});
  await trace.screenshot({path:testInfo.outputPath('station-06-round15.png')});
  await level.selectOption('basic'); await expect(slots.first()).toHaveValue('right-2'); await expect(slots.nth(2)).toBeVisible();
  await level.selectOption('loop'); await expect(slots.first()).toHaveValue('up-1'); await expect(slots.nth(1)).toHaveValue('right-1');
});

test('optional boundary suite needs both thresholds to catch two distinct bugs',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const practice=page.locator('#practice-06'); await practice.locator(':scope > summary').click();
  const suite=practice.locator('#boundary-suite'), check=suite.locator('#suite-run');
  const report=suite.getByRole('status'), table=suite.getByRole('table');
  const pick=x=>suite.locator(`[data-charge="${x}"]`);
  await suite.locator('summary').press('Enter'); await expect(check).toBeDisabled();
  await pick(2).click(); await pick(5).click(); await pick(3).click();
  await expect(report).toContainText('כבר בחרתן'); await check.click();
  await expect(report).toContainText('שתי התוכניות עברו');
  await pick(2).click(); await expect(table).toBeHidden(); await pick(3).click(); await check.click();
  await expect(report).toContainText('חשפתן את התקלה בתוכנית א׳');
  await pick(5).click(); await pick(7).press('Enter'); await check.click();
  await expect(report).toContainText('הבדיקות חשפו את שתי התקלות');
  await expect(table.locator('tbody tr').nth(0)).toHaveText('3פתוחסגורפתוח');
  await expect(table.locator('tbody tr').nth(1)).toHaveText('7פתוחפתוחסגור');
  await suite.screenshot({path:testInfo.outputPath('station-06-round16.png')});
  await practice.locator(':scope > summary').click(); await practice.locator(':scope > summary').click();
  await suite.locator('summary').click(); await expect(check).toBeDisabled(); await expect(table).toBeHidden();
  await expect(practice.locator('button[data-practice-answer]')).toHaveCount(3);
});

test('helper board calls the same function before and after an independent command',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const shop=page.locator('#robot-workshop'); await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), level=shop.locator('#queue-level'), run=shop.locator('#queue-run');
  const code=shop.locator('#queue-code'), status=shop.locator('#queue-status'), trace=shop.locator('#queue-trace');
  await slots.first().selectOption('right-2'); await level.selectOption('helper');
  await expect(shop.getByRole('combobox',{name:'פקודה בין הקריאות'})).toBeVisible(); await expect(slots.nth(3)).toBeHidden();
  await slots.first().selectOption('up-1'); await slots.nth(1).selectOption('right-1'); await expect(run).toBeDisabled();
  await slots.nth(2).selectOption('down-1'); await run.click();
  await expect(status).toContainText('הפקודה בין הקריאות נעצרה בצעד 1: יש קיר');
  await expect(slots.nth(2)).toHaveAttribute('aria-invalid','true');
  await slots.nth(2).selectOption('right-1');
  expect(await code.textContent()).toBe('def hop():\n    move("up", steps=1)\n    move("right", steps=1)\n\nhop()\nmove("right", steps=1)\nhop()');
  await run.click(); await expect(status).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await trace.locator('summary').click(); await expect(trace.getByRole('status')).toContainText('קריאה 2 לפונקציה, פקודה 2');
  await expect(trace.getByRole('status')).toContainText('שלב 6 מתוך 6');
  await trace.screenshot({path:testInfo.outputPath('station-06-round17.png')});
  await code.screenshot({path:testInfo.outputPath('station-06-round17-code.png')});
  await trace.locator('#trace-prev').click(); await trace.locator('#trace-prev').click();
  await expect(trace.getByRole('status')).toContainText('הפקודה בין הקריאות');
  await level.selectOption('basic'); await expect(slots.first()).toHaveValue('right-2');
  await expect(shop.getByRole('combobox',{name:'פקודה 3'})).toBeVisible();
});

test('optional variable trace predicts each assignment and preserves the unchanged value',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const practice=page.locator('#practice-06'); await practice.locator(':scope > summary').click();
  const trace=practice.locator('#variable-trace'); await trace.locator('summary').click();
  const x=trace.locator('#variable-x'), y=trace.locator('#variable-y'), check=trace.locator('#variable-check');
  const row=trace.locator('tbody tr'), mark=trace.locator('mark'), status=trace.getByRole('status');
  await expect(mark).toHaveText('x = x + y'); await expect(row).toHaveCount(1);
  await x.selectOption('7'); await expect(check).toBeDisabled(); await y.selectOption('7'); await check.click();
  await expect(status).toContainText('רק המשתנה'); await expect(row).toHaveCount(1);
  await y.selectOption('5'); await check.press('Enter'); await expect(row.nth(1)).toHaveText('שורת עדכון 175');
  await expect(mark).toHaveText('y = x - y'); await expect(x).toBeFocused();
  await trace.locator('#variable-reveal').click(); await expect(row.nth(2)).toHaveText('שורת עדכון 272');
  await trace.screenshot({path:testInfo.outputPath('station-06-round18.png')});
  await x.selectOption('5'); await y.selectOption('2'); await check.click();
  await expect(row.nth(3)).toHaveText('שורת עדכון 352'); await expect(status).toContainText('הערכים התחלפו');
  await expect(check).toBeHidden(); await trace.locator('#variable-reset').click();
  await expect(row).toHaveCount(1); await expect(mark).toHaveText('x = x + y');
  await trace.locator('#variable-reveal').click(); await practice.locator(':scope > summary').click();
  await practice.locator(':scope > summary').press('Enter'); await trace.locator('summary').press('Enter');
  await expect(row).toHaveCount(1); await expect(practice.locator('[data-practice-answer]')).toHaveCount(3);
});

test('parameter board uses two distinct inputs in the same function and keeps drafts separate',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const shop=page.locator('#robot-workshop'); await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), level=shop.locator('#queue-level'), run=shop.locator('#queue-run');
  const code=shop.locator('#queue-code'), status=shop.locator('#queue-status'), trace=shop.locator('#queue-trace');
  await slots.first().selectOption('right-2'); await level.selectOption('parameter');
  await expect(shop.locator('#queue-parameter-note')).toBeVisible(); await expect(slots.nth(2)).toBeHidden();
  await expect(slots.first().locator('option')).toHaveText(['בחרו מספר','1','2']);
  await slots.first().selectOption('up-2'); await expect(run).toBeDisabled();
  await slots.nth(1).selectOption('up-2'); await run.click();
  await expect(status).toContainText('קריאה 1 לפונקציה, עלייה נעצרה בצעד 2'); await expect(slots.first()).toHaveAttribute('aria-invalid','true');
  await slots.first().selectOption('up-1'); await slots.nth(1).selectOption('up-1'); await run.click();
  await expect(status).toContainText('הסוללה נאספה. הרובוט עדיין לא ביעד');
  await slots.nth(1).selectOption('up-2'); await expect(code).toHaveText('def climb(distance):\n    move("up", steps=distance)\n    move("right", steps=1)\n\nclimb(1)\nclimb(2)');
  await run.click(); await expect(status).toContainText('הצלחתן');
  await trace.locator('summary').click(); await expect(trace.getByRole('status')).toContainText('קריאה 2 לפונקציה, פנייה ימינה');
  await expect(trace.getByRole('status')).toContainText('שלב 6 מתוך 6');
  await code.screenshot({path:testInfo.outputPath('station-06-round19-code.png')});
  await trace.screenshot({path:testInfo.outputPath('station-06-round19.png')});
  await level.selectOption('basic'); await expect(slots.first()).toHaveValue('right-2');
  await level.selectOption('parameter'); await expect(slots.first()).toHaveValue('up-1'); await expect(slots.nth(1)).toHaveValue('up-2');
});

test('workshop route menu groups concepts and offers a next route only after success',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const shop=page.locator('#robot-workshop'); await shop.locator(':scope > summary').click();
  const slots=shop.locator('#queue-slots select'), level=shop.locator('#queue-level'), run=shop.locator('#queue-run');
  const next=shop.locator('#queue-next'), status=shop.locator('#queue-status');
  await expect(level.locator('optgroup').first()).toHaveAttribute('label','פקודות ותנאים');
  await expect(level.locator('optgroup').last()).toHaveAttribute('label','לולאות ופונקציות');
  await expect(level.locator('option')).toHaveCount(6); await expect(next).toBeHidden();
  await slots.first().selectOption('left-1'); await run.click(); await expect(next).toBeHidden();
  const good=['right-2','right-1','up-2','up-1'];
  for(const [i,command] of good.entries()) await slots.nth(i).selectOption(command);
  await run.click(); await expect(status).toContainText('הצלחתן'); await expect(level).toHaveValue('basic');
  await expect(next).toHaveText('למסלול נוסף: שער עם תנאי');
  await shop.locator('#queue-next-wrap').screenshot({path:testInfo.outputPath('station-06-round20.png')});
  await next.press('Enter'); await expect(level).toHaveValue('gate'); await expect(level).toBeFocused();
  await expect(next).toBeHidden(); await level.selectOption('basic');
  await expect(slots.first()).toHaveValue('right-2'); await expect(slots.nth(3)).toHaveValue('up-1');
  await run.click(); await expect(next).toBeVisible();
  await slots.first().selectOption('right-1'); await expect(next).toBeHidden();
  await level.selectOption('parameter'); await slots.first().selectOption('up-1'); await slots.nth(1).selectOption('up-2');
  await run.click(); await expect(status).toContainText('הצלחתן'); await expect(next).toBeHidden();
});

test('optional program comparison finds different outputs after the matching example',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const practice=page.locator('#practice-06'); await practice.locator(':scope > summary').click();
  const card=practice.locator('#compare-programs'); await card.locator('summary').press('Enter');
  const input=card.locator('#compare-input'), predict=card.locator('#compare-predict'), run=card.locator('#compare-run');
  const status=card.locator('#compare-status'), rows=card.locator('#compare-table tbody tr');
  await expect(rows.first().locator('td')).toHaveText(['8','8']);
  await input.selectOption('1'); await expect(run).toBeDisabled(); await predict.selectOption('same'); await run.press('Enter');
  await expect(status).toContainText('הפעם הניבוי לא התאים'); await expect(rows.nth(1).locator('td')).toHaveText(['5','6']);
  await expect(input.locator('[value="1"]')).toBeDisabled(); await expect(input).toBeFocused();
  await input.selectOption('4'); await predict.selectOption('different'); await run.click();
  await expect(status).toContainText('נכון.'); await expect(rows.nth(2).locator('td')).toHaveText(['14','12']);
  await expect(run).toBeHidden(); const restart=card.locator('#compare-reset'); await expect(restart).toBeFocused();
  await card.evaluate(node=>node.scrollIntoView({block:'center'}));
  await card.screenshot({path:testInfo.outputPath('station-06-round21.png')});
  await restart.click(); await expect(rows).toHaveCount(1); await expect(input.locator('[value="1"]')).toBeEnabled();
  await input.selectOption('4'); await predict.selectOption('different'); await run.click();
  await practice.locator(':scope > summary').click(); await expect(card).not.toHaveAttribute('open','');
  await practice.locator(':scope > summary').click(); await card.locator('summary').click(); await expect(rows).toHaveCount(1);
});

test('optional repair checks the failing example and the example that already worked',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const practice=page.locator('#practice-06'); await practice.locator(':scope > summary').click();
  const card=practice.locator('#compare-programs'); await card.locator('summary').click();
  const fix=card.locator('#compare-repair'), run=fix.locator('#compare-fix-run'), pick=fix.locator('select'), rows=fix.locator('tbody tr');
  await expect(fix).toBeHidden();
  for(const x of ['1','4']) {
    await card.locator('#compare-input').selectOption(x); await card.locator('#compare-predict').selectOption('different');
    await card.locator('#compare-run').click();
  }
  await expect(fix).toBeVisible(); await expect(run).toBeDisabled(); await pick.selectOption('one'); await run.press('Enter');
  await expect(fix.getByRole('status')).toContainText('כבר לא מתאים');
  await expect(rows.nth(0).locator('td')).toHaveText(['6','6']); await expect(rows.nth(1).locator('td')).toHaveText(['9','8']);
  await pick.selectOption('both'); await expect(rows).toHaveCount(0); await run.click();
  await expect(rows.nth(1).locator('td')).toHaveText(['8','8']); await expect(fix.getByRole('status')).toContainText('שני הקלטים עברו');
  await fix.evaluate(el=>el.scrollIntoView({block:'center'})); await fix.screenshot({path:testInfo.outputPath('station-06-round22.png')});
  await card.locator('#compare-reset').click(); await expect(fix).toBeHidden(); await expect(rows).toHaveCount(0);
});

test('trace milestones jump to actual battery and stop frames without losing step controls',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const shop=page.locator('#robot-workshop'); await shop.locator(':scope > summary').click();
  const level=shop.locator('#queue-level'), slots=shop.locator('#queue-slots select'), run=shop.locator('#queue-run');
  const trace=shop.locator('#queue-trace'), jumps=trace.locator('#trace-milestones'), info=trace.locator('#trace-position');
  const jump=name=>jumps.locator(`[data-trace-jump=${name}]`);
  await slots.first().selectOption('left-1'); await run.click(); await trace.locator('summary').click();
  await expect(jump('battery')).toBeHidden(); await expect(jump('checkpoint')).toBeHidden();
  await expect(jump('end')).toHaveText('מקום העצירה'); await expect(jump('end')).toHaveAttribute('aria-current','step');
  await jump('start').press('Enter'); await expect(info).toContainText('שלב 1 מתוך 2');
  await trace.locator('#trace-next').click(); await expect(jump('end')).toHaveAttribute('aria-current','step');
  await level.selectOption('gate'); await expect(jumps).toBeHidden();
  for(const [i,cmd] of ['up-2','up-1','down-1','right-2','up-1'].entries()) await slots.nth(i).selectOption(cmd);
  await run.click(); await trace.locator('summary').click(); await expect(jump('end')).toHaveText('סיום הרצה');
  await jump('battery').click(); await expect(info).toContainText('שלב 4 מתוך 8'); await expect(info).toContainText('הסוללה נאספה');
  await expect(jump('battery')).toBeFocused(); await expect(jump('battery')).toHaveAttribute('aria-current','step');
  await trace.locator('#trace-prev').click(); await expect(info).toContainText('בלי סוללה');
  await expect(jump('battery')).not.toHaveAttribute('aria-current','step');
  await jump('battery').click(); await trace.evaluate(el=>el.scrollIntoView({block:'center'}));
  await trace.screenshot({path:testInfo.outputPath('station-06-round23.png')});
  await jump('end').click(); await expect(info).toContainText('שלב 8 מתוך 8');
  await level.selectOption('checkpoint');
  for(const [i,cmd] of ['right-2','up-2','up-1','left-1','right-2'].entries()) await slots.nth(i).selectOption(cmd);
  await run.click(); await trace.locator('summary').click(); await jump('checkpoint').click();
  await expect(info).toContainText('שלב 4 מתוך 9'); await expect(info).toContainText('הרובוט ביקר בתחנת הבדיקה');
  await expect(info).toContainText('בלי סוללה'); await expect(jump('checkpoint')).toHaveAttribute('aria-current','step');
});

test('optional swap trace contrasts keeping the original value and overwriting it',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const practice=page.locator('#practice-06'); await practice.locator(':scope > summary').click();
  const card=practice.locator('#swap-trace'); await card.locator(':scope > summary').press('Enter');
  const pick=card.locator('#swap-pick'), run=card.locator('#swap-run'), table=card.locator('#swap-table'), rows=table.locator('tbody tr');
  await expect(run).toBeDisabled(); await expect(table).toBeHidden();
  await pick.selectOption('late'); await run.click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first().locator('td')).toHaveText(['x = y','5','5','—']);
  await run.click(); await expect(rows).toHaveCount(2); await run.click();
  await expect(rows.last().locator('td')).toHaveText(['y = saved','5','5','5']);
  await expect(card.getByRole('status')).toContainText('אבד כבר בשורה הראשונה');
  await pick.selectOption('early'); await expect(table).toBeHidden(); await run.press('Enter');
  await expect(rows).toHaveCount(1);
  await expect(rows.first().locator('td')).toHaveText(['saved = x','2','5','2']);
  await run.press('Enter'); await run.press('Enter'); await expect(run).toBeDisabled();
  await expect(rows.last().locator('td')).toHaveText(['y = saved','5','2','2']);
  await expect(card.getByRole('status')).toContainText('הערכים התחלפו');
  await card.screenshot({path:testInfo.outputPath('station-06-round24.png')});
  await practice.locator(':scope > summary').click(); await practice.locator(':scope > summary').click();
  await card.locator(':scope > summary').click(); await expect(run).toBeDisabled(); await expect(table).toBeHidden();
});

test('optional list sharing compares the original list and a separate copy',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const practice=page.locator('#practice-06'); await practice.locator(':scope > summary').click();
  const card=practice.locator('#list-sharing'); await card.locator(':scope > summary').press('Enter');
  const pick=card.locator('#sharing-mode'), results=card.locator('#sharing-results'), reply=card.getByRole('status');
  const predict=key=>card.locator(`[data-sharing=${key}]`);
  await expect(predict('yes')).toBeDisabled(); await expect(results).toBeHidden();
  await pick.selectOption('alias'); await expect(card.locator('#sharing-code')).toContainText('spare = cargo');
  await predict('no').click(); await expect(reply).toContainText('הפלט שונה מהניבוי');
  await expect(card.locator('#sharing-cargo')).toHaveText('["map", "lamp"]'); await expect(card.locator('#sharing-spare')).toHaveText('["map", "lamp"]');
  await pick.selectOption('copy'); await expect(results).toBeHidden(); await predict('no').press('Enter');
  await expect(reply).toContainText('נוצר עותק נפרד'); await expect(card.locator('#sharing-cargo')).toHaveText('["map"]');
  await expect(card.locator('#sharing-spare')).toHaveText('["map", "lamp"]');
  await card.screenshot({path:testInfo.outputPath('station-06-round25.png')});
  await practice.locator(':scope > summary').click(); await practice.locator(':scope > summary').click();
  await card.locator(':scope > summary').click(); await expect(predict('yes')).toBeDisabled(); await expect(results).toBeHidden();
});

test('optional boundary lab finds the equality mismatch and checks both neighboring values',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload(); const practice=page.locator('#practice-06'); await practice.locator(':scope > summary').click();
  const card=practice.locator('#boundary-check'); await card.locator(':scope > summary').press('Enter');
  const fix=card.locator('#boundary-fix'), result=card.locator('#boundary-status'), repaired=fix.getByRole('status');
  const input=n=>card.locator(`[data-boundary="${n}"]`);
  for(const n of [2,4]) {
    await input(n).click(); await expect(fix).toBeHidden();
    await expect(result).toContainText(n===2?'אי אפשר לבנות':'אפשר לבנות');
  }
  await input(3).press('Enter'); await expect(fix).toBeVisible(); await expect(result).toContainText('הכלל מאפשר לבנות, אבל הקוד לא');
  await fix.locator('[data-boundary-fix=strict]').click(); await expect(repaired).toContainText('עדיין יש הבדל');
  await fix.locator('[data-boundary-fix=inclusive]').press('Enter'); await expect(repaired).toContainText('לא ב־2, כן ב־3 וב־4');
  await card.screenshot({path:testInfo.outputPath('station-06-round26.png')});
  await practice.locator(':scope > summary').click(); await practice.locator(':scope > summary').click();
  await card.locator(':scope > summary').click(); await expect(fix).toBeHidden(); await expect(input(3)).toHaveAttribute('aria-pressed','false');
});

test('optional text total predicts joining versus adding quoted digits',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary');
  await outer.click();
  const card=practice.locator('#text-or-total'), inner=card.locator(':scope > summary');
  await inner.press('Enter');
  await expect(card.locator('#total-example')).toContainText('left = "8"');
  const results=card.locator('#total-results'), feedback=card.locator('#total-feedback');
  const sum=card.locator('[data-text-total=sum]'), join=card.locator('[data-text-total=join]');
  const state=await page.evaluate(()=>JSON.stringify(localStorage));
  await expect(results).toBeHidden();
  await sum.click(); await expect(results).toBeVisible(); await expect(feedback).toContainText('אילו שני הערכים היו מספרים');
  await expect(card.locator('#total-joined')).toHaveText('84'); await expect(card.locator('#total-summed')).toHaveText('12');
  await expect(results).toContainText('int(left) + int(right)');
  await join.press('Enter'); await expect(join).toHaveAttribute('aria-pressed','true'); await expect(sum).toHaveAttribute('aria-pressed','false');
  await expect(feedback).toContainText('מצמיד את שני קטעי הטקסט');
  const audit=await new AxeBuilder({page}).include('#text-or-total').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await card.screenshot({path:testInfo.outputPath('station-06-round27.png')});
  await outer.click(); await outer.click(); await inner.click();
  await expect(results).toBeHidden(); await expect(card.locator('[aria-pressed=true]')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
});

test('optional return trace shows which items early return skips',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary');
  await outer.click();
  const card=practice.locator('#return-trace'), inner=card.locator(':scope > summary');
  await inner.press('Enter');
  const results=card.locator('#return-trace-results'), feedback=card.locator('#return-trace-output'), code=card.locator('#return-trace-code');
  const early=card.locator('[data-return-trace=early]'), after=card.locator('[data-return-trace=after]');
  const state=await page.evaluate(()=>JSON.stringify(localStorage));
  await expect(results).toBeHidden();
  await early.press('Enter'); await expect(results).toBeVisible(); await expect(feedback).toContainText('הוחזר 0');
  expect((await code.textContent()).split('\n').at(-1)).toBe('        return count');
  await expect(results.locator('[data-return-item]')).toHaveText(['לא נספרה','לא הגיעו','לא הגיעו']);
  await after.click(); await expect(after).toHaveAttribute('aria-pressed','true'); await expect(early).toHaveAttribute('aria-pressed','false');
  expect((await code.textContent()).split('\n').at(-1)).toBe('    return count');
  await expect(results.locator('[data-return-item]')).toHaveText(['לא נספרה','נספר','נספר']);
  await expect(feedback).toContainText('הוחזר 2');
  const audit=await new AxeBuilder({page}).include('#return-trace').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await card.screenshot({path:testInfo.outputPath('station-06-round28.png')});
  await outer.click(); await outer.click(); await inner.click();
  await expect(results).toBeHidden(); await expect(card.locator('[aria-pressed=true]')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
});

test('optional and or card filter includes both conditions in or',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary'); await outer.click();
  const card=practice.locator('#logic-filter'), inner=card.locator(':scope > summary'); await inner.press('Enter');
  const outputs=card.locator('[data-logic-card]'), feedback=card.locator('#logic-filter-result');
  const and=card.locator('[data-logic-filter=and]'), or=card.locator('[data-logic-filter=or]');
  const source=card.locator('#logic-see-code'); const state=await page.evaluate(()=>JSON.stringify(localStorage));
  await expect(outputs).toHaveText(Array(4).fill('טרם נבדק')); await expect(source).toBeHidden();
  await and.press('Enter'); await expect(outputs).toHaveText(['כן','לא','לא','לא']); await expect(feedback).toContainText('1 מתוך 4');
  await source.locator('summary').press('Enter'); await expect(source.locator('code')).toContainText('"blue" and shape');
  await or.click(); await expect(outputs).toHaveText(['כן','כן','כן','לא']); await expect(feedback).toContainText('3 מתוך 4');
  await expect(source.locator('code')).toContainText('"blue" or shape'); await expect(and).toHaveAttribute('aria-pressed','false');
  await source.locator('summary').click();
  const audit=await new AxeBuilder({page}).include('#logic-filter').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await card.screenshot({path:testInfo.outputPath('station-06-round29.png')});
  await outer.click(); await outer.click(); await inner.click();
  await expect(outputs).toHaveText(Array(4).fill('טרם נבדק')); await expect(source).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
});

test('optional packing tray keeps a list together or adds both items separately',async({page},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary'); await outer.click();
  const card=practice.locator('#packing-tray'), inner=card.locator(':scope > summary'); await inner.press('Enter');
  const results=card.locator('#tray-results'), feedback=card.locator('#tray-feedback');
  const src=card.locator('#tray-code'), codes=card.locator('#tray-code-details'), items=card.locator('#tray-slots > li:visible');
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));
  await expect(results).toBeHidden();
  await card.locator('[data-tray-method=append]').press('Enter');
  await expect(items).toHaveText(['מפה','חבילה: פנס ומפתח']); await expect(feedback).toContainText('2');
  await expect(card.locator('#tray-output')).toHaveText("['map', ['lamp', 'key']]");
  await codes.locator('summary').press('Enter'); await expect(src).toContainText('tray.append(pack)');
  await card.locator('[data-tray-method=extend]').click();
  await expect(items).toHaveText(['מפה','פנס','מפתח']); await expect(feedback).toContainText('3');
  const positions=await items.evaluateAll(cells=>cells.map(cell=>cell.getBoundingClientRect().left));
  expect(positions[0]).toBeLessThan(positions[1]); expect(positions[1]).toBeLessThan(positions[2]);
  await expect(src).toContainText('tray.extend(pack)'); await expect(card.locator('#tray-output')).toHaveText("['map', 'lamp', 'key']");
  const audit=await new AxeBuilder({page}).include('#packing-tray').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]); await card.screenshot({path:testInfo.outputPath('station-06-round30.png')});
  await outer.click(); await outer.click(); await inner.click(); await expect(results).toBeHidden();
  await expect(card.locator('[aria-pressed=true]')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved);
});

test('optional removal row compares the first value match with exact position',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary'); await outer.click();
  const card=practice.locator('#removal-row'); await card.locator(':scope > summary').click();
  const result=card.locator('#removal-result'), original=card.locator('#removal-original > li');
  const outlet=card.locator('#removal-output'), reveal=card.locator('#removal-reveal > summary'), source=card.locator('#removal-code');
  const wanted={remove:{index:0,result:"['map', 'lamp', 'key']",line:'row.remove("lamp")'},pop:{index:2,result:"['lamp', 'map', 'key']",line:'row.pop(2)'}};
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));
  await expect(result).toBeHidden(); await expect(card.locator('[data-removed]')).toHaveCount(0);
  const positions=await original.evaluateAll(items=>items.map(item=>item.getBoundingClientRect().x));
  expect(positions).toEqual([...positions].sort((a,b)=>a-b));
  for(const [method,info] of Object.entries(wanted)){
    const button=card.locator(`[data-removal-method=${method}]`);
    if(testInfo.project.use.hasTouch)await button.tap(); else await button.press('Enter');
    await expect(card.locator('[data-removed]')).toHaveCount(1);
    await expect(original.nth(info.index)).toHaveAttribute('data-removed','');
    await expect(original.nth(info.index).locator('b')).toBeVisible();
    await expect(outlet).toHaveText(info.result);
    await expect(card.locator('[role=status]')).toContainText(String(info.index));
    if(method==='remove')await reveal.click();
    await expect(source).toContainText(info.line);
    await testInfo.attach(`removal-python-${method}`,{body:await source.textContent(),contentType:'text/plain'});
  }
  const audit=await new AxeBuilder({page}).include('#removal-row').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await card.screenshot({path:testInfo.outputPath('station-06-round31.png')});
  await practice.locator('[data-practice-skip]').click(); await outer.click(); await card.locator(':scope > summary').click();
  await expect(result).toBeHidden(); await expect(card.locator('[data-removed]')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller && await caches.match('./js/race-practice.js')));
  await context.setOffline(true); await page.reload(); await outer.click(); await card.locator(':scope > summary').click();
  await card.locator('[data-removal-method=pop]').click(); await expect(outlet).toHaveText(wanted.pop.result);
});

test('optional guard trace skips the second check only on an empty list',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#guard-trace'), heading=panel.locator(':scope > summary');await heading.click();
  const next=panel.locator('#guard-next'), left=panel.locator('#guard-left'), right=panel.locator('#guard-right');
  const code=panel.locator('#guard-code'), reveal=panel.locator('#guard-reveal'), feedback=panel.locator('#guard-feedback');
  const select=input=>panel.locator(`[data-guard-input=${input}]`);
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));await expect(next).toBeHidden();
  for(const [input,expected] of [['empty','לא נבדק'],['lamp','True'],['map','False']]){
    await select(input).click();await expect(right).toHaveText('טרם נבדק');await expect(reveal).toBeHidden();
    if(testInfo.project.use.hasTouch)await next.tap();else await next.press('Enter');
    if(input!=='empty'){
      await expect(left).toHaveText('True');await expect(right).toHaveText('טרם נבדק');
      await expect(next).toHaveText('הריצו בדיקה שנייה');await next.press('Enter');
    }else await expect(left).toHaveText('False');
    await expect(next).toHaveAttribute('aria-disabled','true');await expect(right).toHaveText(expected);
    await expect(feedback).toContainText(input==='lamp'?'True':'False');
    await reveal.locator('summary').click();await expect(code).toContainText('and items[0] == "lamp"');
    if(input==='empty'){
      const audit=await new AxeBuilder({page}).include('#guard-trace').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      expect(audit.violations.map(issue=>[issue.id,issue.nodes.map(node=>node.target)])).toEqual([]);
      await panel.screenshot({path:testInfo.outputPath('station-06-round32.png')});
    }
  }
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(next).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller && await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await select('empty').click();await next.click();
  await expect(right).toHaveText('לא נבדק');
});

test('optional zip trace pairs by position and identifies a leftover',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#zip-trace'), heading=panel.locator(':scope > summary');await heading.click();
  const next=panel.locator('#zip-next'), table=panel.locator('#zip-table'), rows=table.locator('tbody tr');
  const note=panel.locator('#zip-note'), reveal=panel.locator('#zip-reveal'), code=panel.locator('#zip-code');
  const select=id=>panel.locator(`[data-zip-input=${id}]`);
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));await expect(next).toBeHidden();
  for(const [input,color,count] of [['full','אדום',3],['reverse','ירוק',3],['short','אדום',2]]){
    await select(input).click();await expect(rows).toHaveCount(3);await expect(reveal).toBeHidden();
    await expect(rows.first().locator('td').nth(1)).toHaveText(color);
    if(testInfo.project.use.hasTouch)await next.tap();else await next.press('Enter');
    await expect(note).toContainText(`מפה וצבע ${color}`);
    await expect(rows.nth(1).locator('td').last()).toHaveText('טרם נבדק');
    await next.press('Enter');await next.press('Enter');
    await expect(next).toHaveAttribute('aria-disabled','true');await expect(rows.filter({hasText:'נוצר זוג'})).toHaveCount(count);
    if(input==='short'){
      await expect(rows.last()).toContainText('מפתח');await expect(rows.last()).toContainText('אין צבע');
      await expect(rows.last()).toContainText('בלי זוג');await expect(note).toContainText('המפתח עדיין ברשימת הציוד');
    }
    await reveal.locator('summary').click();await expect(code).toContainText('pairs = list(zip(');
  }
  const audit=await new AxeBuilder({page}).include('#zip-trace').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>[issue.id,issue.nodes.map(node=>node.target)])).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round33.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(table).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await select('short').click();
  await next.click();await next.click();await next.click();await expect(rows.last()).toContainText('בלי זוג');
});

test('optional loop fork shows the difference between breaking and skipping one item',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#loop-fork'), heading=panel.locator(':scope > summary');await heading.click();
  const next=panel.locator('#loop-fork-next'), slots=panel.locator('ol li'), note=panel.locator('#loop-fork-note');
  const detail=panel.locator('#loop-fork-code-panel'), code=detail.locator('code');
  const select=mode=>panel.locator(`[data-loop-mode=${mode}]`);
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));await expect(next).toBeHidden();
  await select('break').click();await expect(detail).toBeHidden();
  if(testInfo.project.use.hasTouch)await next.tap();else await next.press('Enter');
  await expect(slots.first()).toContainText('נאסף');await expect(slots.last()).toContainText('טרם נבדק');
  await next.press('Enter');await expect(slots.nth(1)).toContainText('כאן נעצרה הלולאה');
  await expect(slots.nth(2)).toContainText('לא נבדק');await expect(slots.last()).toContainText('לא נבדק');
  await expect(next).toHaveAttribute('aria-disabled','true');await expect(note).toContainText('רק המפה נאספה');
  await detail.locator('summary').click();await expect(code).toContainText('break');
  await select('continue').click();await expect(detail).toBeHidden();await expect(slots.first()).toContainText('טרם נבדק');
  await next.press('Enter');await next.press('Enter');await expect(slots.nth(1)).toContainText('דולג');
  await expect(note).toContainText('הפריט הבא הוא הפנס');await expect(next).not.toHaveAttribute('aria-disabled');
  await next.press('Enter');await next.press('Enter');await expect(slots.last()).toContainText('נאסף');
  await expect(panel.locator('[data-loop-state=kept]')).toHaveCount(3);await expect(next).toHaveAttribute('aria-disabled','true');
  await detail.locator('summary').click();await expect(code).toContainText('continue');
  await select('break').click();await next.click();await next.click();await detail.locator('summary').click();
  const audit=await new AxeBuilder({page}).include('#loop-fork').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round34.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(next).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await select('break').click();
  await next.click();await next.click();await expect(slots.last()).toContainText('לא נבדק');
});

test('optional sort dispatch compares string order against numeric keys',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'), outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#sort-dispatch'),heading=panel.locator(':scope > summary');await heading.click();
  const note=panel.locator('#sort-note'),results=panel.locator('#sort-results'),reveal=panel.locator('#sort-reveal');
  const guess=value=>panel.locator(`[data-sort-guess="${value}"]`);
  const saved=await page.evaluate(()=>JSON.stringify(localStorage));await expect(results).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess(2).tap();else await guess(2).press('Enter');
  await expect(note).toContainText('בפועל 10');await expect(guess(2)).toHaveAttribute('aria-pressed','true');
  await expect(panel.locator('#sort-text-out')).toHaveText('["10", "2", "9"]');
  await expect(panel.locator('#sort-num-out')).toHaveText('["2", "9", "10"]');
  await guess(9).click();await expect(note).toContainText('בפועל 10');
  await guess(10).click();await expect(note).toContainText('נכון');await expect(guess(2)).toHaveAttribute('aria-pressed','false');
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('sorted(meters, key=int)');
  const audit=await new AxeBuilder({page}).include('#sort-dispatch').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round35.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(results).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(saved);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await guess(10).click();
  await expect(panel.locator('#sort-num-out')).toHaveText('["2", "9", "10"]');
});

test('optional sensor vote shows any and all against the same readings',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#sensor-vote'),heading=panel.locator(':scope > summary');await heading.click();
  const next=panel.locator('#sensor-vote-run'),results=panel.locator('#sensor-vote-results'),reveal=panel.locator('#sensor-vote-reveal');
  const choose=which=>panel.locator(`[data-sensor-vote=${which}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(next).toBeHidden();
  for(const [choice,a,b] of [['none','False','False'],['all','True','True'],['one','True','False']]){
    await choose(choice).click();await expect(choose(choice)).toHaveAttribute('aria-pressed','true');
    await expect(results).toBeHidden();await expect(reveal).toBeHidden();
    if(testInfo.project.use.hasTouch)await next.tap();else await next.press('Enter');
    await expect(panel.locator('#sensor-vote-any')).toHaveText(`any(readings) → ${a}`);
    await expect(panel.locator('#sensor-vote-all')).toHaveText(`all(readings) → ${b}`);
    if(choice==='all')await expect(panel.getByRole('status')).toContainText('גם לפחות אחד');
  }
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('[False, True, False]');
  const audit=await new AxeBuilder({page}).include('#sensor-vote').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round36.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(next).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await choose('one').click();await next.click();
  await expect(panel.locator('#sensor-vote-all')).toHaveText('all(readings) → False');
});

test('optional conversion route follows both handled ValueError and a valid integer',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#conversion-route'),heading=panel.locator(':scope > summary');await heading.click();
  const next=panel.locator('#conversion-next'),cells=panel.locator('#conversion-steps li'),reveal=panel.locator('#conversion-reveal');
  const choose=which=>panel.locator(`[data-conversion="${which}"]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(next).toBeHidden();
  for(const [choice,first,second] of [['12','ההמרה הצליחה','else'],['OFF','ValueError','except']]){
    await choose(choice).click();await expect(reveal).toBeHidden();
    if(testInfo.project.use.hasTouch)await next.tap();else await next.press('Enter');
    await expect(cells.nth(0)).toContainText(first);await expect(panel.locator('[data-conversion-step=done]')).toHaveCount(1);
    await next.press('Enter');await expect(cells.nth(1).locator('span')).toContainText(second);
    await expect(cells.nth(2)).toContainText('עוד לא הגענו');await next.press('Enter');
    await expect(cells.nth(2)).toContainText('NEXT STEP');await expect(next).toHaveAttribute('aria-disabled','true');
    await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText(`reading = "${choice}"`);
  }
  const audit=await new AxeBuilder({page}).include('#conversion-route').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round37.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(next).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await choose('OFF').click();await next.click();
  await expect(cells.nth(0)).toContainText('ValueError');
});

test('optional stock lookup distinguishes a stored zero from a missing key',async({page,context},testInfo)=>{
  const writes=[];page.on('request',request=>{if(!['GET','HEAD','OPTIONS'].includes(request.method()))writes.push(request.method());});
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#stock-lookup'),heading=panel.locator(':scope > summary');await heading.click();
  const guesses=panel.locator('#stock-guesses'),result=panel.getByRole('status'),reveal=panel.locator('#stock-reveal');
  const key=which=>panel.locator(`[data-stock-key=${which}]`),guess=which=>panel.locator(`[data-stock-guess="${which}"]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(guesses).toBeHidden();
  for(const [item,option,text] of [['lamp','4','התקבל 4'],['map','missing','התקבל 0'],['key','missing','מפתח לא מופיע']]){
    await key(item).click();await expect(key(item)).toHaveAttribute('aria-pressed','true');await expect(reveal).toBeHidden();
    if(testInfo.project.use.hasTouch)await guess(option).tap();else await guess(option).press('Enter');
    await expect(guess(option)).toHaveAttribute('aria-pressed','true');await expect(result).toContainText(text);
    await expect(panel.locator('#stock-records > div')).toHaveCount(2);
  }
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('item = "key"');
  await expect(reveal.locator('code')).toContainText('stock.get(item, fallback)');
  const audit=await new AxeBuilder({page}).include('#stock-lookup').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round38.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(guesses).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await key('map').click();await guess('0').click();
  await expect(result).toContainText('התקבל 0');expect(writes).toEqual([]);
});

test('optional slice trays put the boundary item only in the second slice',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#slice-trays'),heading=panel.locator(':scope > summary');await heading.click();
  const results=panel.locator('#slice-results'),note=panel.getByRole('status'),reveal=panel.locator('#slice-reveal');
  const guess=which=>panel.locator(`[data-slice-guess=${which}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(results).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess('both').tap();else await guess('both').press('Enter');
  await expect(note).toContainText('רק במגש השני');
  await expect(panel.locator('#slice-left')).toHaveText('["map","rope"]');
  await expect(panel.locator('#slice-right')).toHaveText('["lamp","key"]');
  await expect(panel.locator('#slice-shelf li').nth(2)).toHaveText('2lamp');
  await guess('one').click();await expect(guess('both')).toHaveAttribute('aria-pressed','false');
  await guess('two').click();await expect(note).toContainText('נכון');
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('print(shelf[2:4])');
  const audit=await new AxeBuilder({page}).include('#slice-trays').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round39.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(results).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await guess('two').click();
  await expect(panel.locator('#slice-right')).toHaveText('["lamp","key"]');
});

test('optional packing remainder keeps whole boxes separate from leftover parts',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#packing-remainder'),heading=panel.locator(':scope > summary');await heading.click();
  const choices=panel.locator('#packing-guesses'),results=panel.locator('#packing-results');
  const note=panel.locator('#packing-note'),reveal=panel.locator('#packing-reveal');
  const total=which=>panel.locator(`[data-packing-total="${which}"]`),guess=which=>panel.locator(`[data-packing-guess="${which}"]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(choices).toBeHidden();
  await total(8).click();await expect(results).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess(4).tap();else await guess(4).press('Enter');
  await expect(note).toContainText('אפשר למלא עוד קופסה');await expect(panel.locator('#packing-left')).toHaveText('0 חלקים');
  await total(10).click();await expect(results).toBeHidden();await expect(guess(4)).toHaveAttribute('aria-pressed','false');
  await guess(2).click();await expect(note).toContainText('נכון');await expect(panel.locator('#packing-left')).toHaveText('2 חלקים');
  await expect(results.locator('dd')).toHaveText(['4 חלקים','4 חלקים','2 חלקים']);
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('print(parts // size)');
  await expect(reveal.locator('code')).toContainText('print(parts % size)');
  const audit=await new AxeBuilder({page}).include('#packing-remainder').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round40.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(choices).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await total(8).click();await guess(0).click();
  await expect(note).toContainText('נכון');await expect(panel.locator('#packing-left')).toHaveText('0 חלקים');
});

test('optional bay labels change display width without changing the saved number',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#bay-labels'),heading=panel.locator(':scope > summary');await heading.click();
  const choices=panel.locator('#bay-guesses'),results=panel.locator('#bay-results'),note=panel.getByRole('status'),reveal=panel.locator('#bay-reveal');
  const select=which=>panel.locator(`[data-bay-value="${which}"]`),guess=which=>panel.locator(`[data-bay-guess="${which}"]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(choices).toBeHidden();
  await select(12).click();await expect(results).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess('012').tap();else await guess('012').press('Enter');
  await expect(note).toContainText('לא נוסף אפס');await expect(results.locator('code')).toHaveText(['BAY-12','BAY-12']);
  await select(7).click();await expect(results).toBeHidden();await expect(guess('012')).toHaveAttribute('aria-pressed','false');
  await guess('07').click();await expect(note).toContainText('המספר השמור נשאר 7');
  await expect(results.locator('code')).toHaveText(['BAY-7','BAY-07']);
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('print(f"BAY-{bay:02d}")');
  const audit=await new AxeBuilder({page}).include('#bay-labels').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round41.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(choices).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await select(12).click();await guess('12').click();
  await expect(note).toContainText('נכון');await expect(results.locator('code')).toHaveText(['BAY-12','BAY-12']);
});

test('optional toolkit sets distinguish shared types from types present in either kit',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#toolkit-sets'),heading=panel.locator(':scope > summary');await heading.click();
  const choices=panel.locator('#toolkit-guesses'),result=panel.locator('#toolkit-result'),note=panel.getByRole('status'),reveal=panel.locator('#toolkit-reveal');
  const select=which=>panel.locator(`[data-toolkit-rule="${which}"]`),guess=which=>panel.locator(`[data-toolkit-guess="${which}"]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(choices).toBeHidden();
  await select('both').click();await expect(result).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess(3).tap();else await guess(3).press('Enter');
  await expect(note).toContainText('רק מפתח ופנס');await expect(result.locator('li')).toHaveText(['מפתח','פנס']);
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('sorted(a & b)');
  await select('either').click();await expect(result).toBeHidden();await expect(guess(3)).toHaveAttribute('aria-pressed','false');
  await guess(4).click();await expect(note).toContainText('סופרים כל סוג פעם אחת');
  await expect(result.locator('li')).toHaveText(['מפתח','פנס','מפה','חבל']);
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('sorted(a | b)');
  const audit=await new AxeBuilder({page}).include('#toolkit-sets').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round42.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(choices).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await select('both').click();await guess(2).click();
  await expect(note).toContainText('נכון');await expect(result.locator('li')).toHaveText(['מפתח','פנס']);
});

test('optional range landing moves the boundary without changing the step length',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#range-landing'),heading=panel.locator(':scope > summary');await heading.click();
  const choices=panel.locator('#landing-guesses'),track=panel.locator('#landing-track'),note=panel.getByRole('status'),reveal=panel.locator('#landing-reveal');
  const select=which=>panel.locator(`[data-landing-stop="${which}"]`),guess=which=>panel.locator(`[data-landing-guess="${which}"]`);
  const visited=track.locator('[data-landing-kind=visit] strong'),edge=track.locator('[data-landing-kind=edge] strong');
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(choices).toBeHidden();
  await select(8).click();await expect(track).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess('yes').tap();else await guess('yes').press('Enter');
  await expect(note).toContainText('הגבול לא נכלל');await expect(visited).toHaveText(['2','5']);await expect(edge).toHaveText('8');
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('range(2, 8, 3)');
  await select(9).click();await expect(track).toBeHidden();await expect(guess('yes')).toHaveAttribute('aria-pressed','false');
  await guess('yes').click();await expect(note).toContainText('סימון 8 מגיע לפני הגבול 9');
  await expect(visited).toHaveText(['2','5','8']);await expect(edge).toHaveText('9');
  await expect(track.locator('[data-landing-kind=skip] strong')).toHaveText(['3','4','6','7']);
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('range(2, 9, 3)');
  const audit=await new AxeBuilder({page}).include('#range-landing').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round43.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(choices).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await select(8).click();await guess('no').click();
  await expect(note).toContainText('נכון');await expect(visited).toHaveText(['2','5']);
});

test('optional signal groups explain how parentheses change the same robot inputs',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#signal-groups'),heading=panel.locator(':scope > summary');await heading.click();
  const choices=panel.locator('#signal-guesses'),results=panel.locator('#signal-results'),note=panel.getByRole('status'),reveal=panel.locator('#signal-reveal');
  const value=panel.locator('#signal-group-value'),lamp=panel.locator('#signal-lamp');
  const group=key=>panel.locator(`[data-signal-group=${key}]`),guess=key=>panel.locator(`[data-signal-guess=${key}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(choices).toBeHidden();
  await group('or').click();await expect(results).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess('on').tap();else await guess('on').press('Enter');
  await expect(value).toHaveText('True');await expect(lamp).toContainText('כבויה');await expect(note).toContainText('דורש גם תנועה');
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('    (call or dark) and moving');
  await group('and').click();await expect(results).toBeHidden();await expect(guess('on')).toHaveAttribute('aria-pressed','false');
  await guess('on').click();await expect(value).toHaveText('False');await expect(lamp).toContainText('דולקת');await expect(note).toContainText('קדימות');
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('    call or (dark and moving)');
  const audit=await new AxeBuilder({page}).include('#signal-groups').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round44.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(choices).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await group('or').click();await guess('off').click();
  await expect(note).toContainText('נכון');await expect(lamp).toContainText('כבויה');
});

test('optional last bay search marks identical visits but different loop else outcomes',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#bay-search'),heading=panel.locator(':scope > summary');await heading.click();
  const choices=panel.locator('#baysearch-choices'),track=panel.locator('#baysearch-track'),note=panel.getByRole('status'),reveal=panel.locator('#baysearch-reveal');
  const step=panel.locator('#baysearch-step'),target=key=>panel.locator(`[data-baysearch-target="${key}"]`),guess=key=>panel.locator(`[data-baysearch-guess=${key}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(choices).toBeHidden();
  await target(6).click();await expect(track).toBeHidden();
  if(testInfo.project.use.hasTouch)await guess('yes').tap();else await guess('yes').press('Enter');
  await expect(track.locator('[data-search-kind=pending]')).toHaveCount(3);
  await step.click();await expect(note).toContainText('עמדה 2 לא מתאימה');await expect(reveal).toBeHidden();
  await step.click();await expect(note).toContainText('עמדה 4 לא מתאימה');await expect(reveal).toBeHidden();
  await step.click();await expect(step).toBeDisabled();await expect(track.locator('[data-search-kind=match] strong')).toHaveText('6');
  await expect(note).toContainText('גם שם break עוצר');await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('target = 6');
  await target(7).click();await expect(track).toBeHidden();await expect(guess('yes')).toHaveAttribute('aria-pressed','false');
  await guess('yes').click();for(let i=0;i<3;i++)await step.click();
  await expect(track.locator('[data-search-kind=checked] strong')).toHaveText(['2','4','6']);
  await expect(step).toBeDisabled();await expect(note).toContainText('הלולאה הסתיימה בלי break');
  await reveal.locator('summary').click();await expect(reveal.locator('code')).toContainText('else:\n    print("Not found")');
  const audit=await new AxeBuilder({page}).include('#bay-search').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round45.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(choices).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await target(6).click();await guess('no').click();
  for(let i=0;i<3;i++)await step.click();await expect(note).toContainText('נכון');await expect(track.locator('[data-search-kind=match] strong')).toHaveText('6');
});

test('optional reading filter tests each original reading before doubling',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#reading-filter'),heading=panel.locator(':scope > summary');await heading.click();
  const predict=panel.locator('#readfilter-predict'),code=panel.locator('#readfilter-code'),track=panel.locator('#readfilter-track');
  const check=panel.locator('#readfilter-check'),note=panel.getByRole('status'),output=note.locator('bdi');
  const mode=key=>panel.locator(`[data-readfilter-mode=${key}]`),guess=key=>panel.locator(`[data-readfilter-guess=${key}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(predict).toBeHidden();
  await mode('high').click();await expect(check).toBeDisabled();await expect(code).toContainText('if n >= 3');
  await expect(guess('second')).toHaveText('[4, 6, 10]');
  if(testInfo.project.use.hasTouch)await guess('second').tap();else await guess('second').press('Enter');
  await expect(track).toBeHidden();await check.click();
  await expect(track.locator('li code')).toHaveText(['2','3','5']);
  await expect(track.locator('[data-readfilter-kind=kept] code')).toHaveText(['3','5']);
  await expect(output).toHaveText('[6, 10]');await expect(note).not.toContainText('נכון');
  await mode('low').click();await expect(track).toBeHidden();await expect(guess('second')).toHaveAttribute('aria-pressed','false');
  await expect(guess('first')).toHaveText('[]');await guess('second').click();await check.click();
  await expect(track.locator('[data-readfilter-kind=kept] code')).toHaveText('2');await expect(output).toHaveText('[4]');
  await expect(note).toContainText('נכון');await expect(code).toContainText('if n < 3');
  const audit=await new AxeBuilder({page}).include('#reading-filter').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round46.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(predict).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await mode('high').click();await guess('first').click();await check.click();
  await expect(output).toHaveText('[6, 10]');await expect(note).toContainText('נכון');
});

test('optional split spaces distinguishes two words from an empty middle item',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#split-spaces'),heading=panel.locator(':scope > summary');await heading.click();
  const predict=panel.locator('#split-predict'),track=panel.locator('#split-track'),note=panel.getByRole('status');
  const check=panel.locator('#split-check'),reveal=panel.locator('#split-reveal'),code=panel.locator('#split-code');
  const method=key=>panel.locator(`[data-split-method=${key}]`),guess=key=>panel.locator(`[data-split-count="${key}"]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(predict).toBeHidden();
  await method('auto').click();await expect(check).toBeDisabled();await expect(panel.locator('.split-input span')).toHaveCount(2);
  if(testInfo.project.use.hasTouch)await guess(3).tap();else await guess(3).press('Enter');
  await expect(track).toBeHidden();await check.click();await expect(track.locator('li code')).toHaveText(["'GO'","'LEFT'"]);
  await expect(note).toContainText('למפריד אחד');await expect(note).not.toContainText('נכון');
  await reveal.locator('summary').click();expect(await code.textContent()).toContain("text = 'GO  LEFT'\nprint(text.split())");
  await method('space').click();await expect(track).toBeHidden();await expect(guess(3)).toHaveAttribute('aria-pressed','false');
  await guess(3).click();await check.click();await expect(track.locator('li code')).toHaveText(["'GO'","''","'LEFT'"]);
  await expect(track.locator('[data-split-empty]')).toContainText('מחרוזת ריקה');await expect(note).toContainText('נכון');
  await reveal.locator('summary').click();expect(await code.textContent()).toContain("text = 'GO  LEFT'\nprint(text.split(' '))");
  const audit=await new AxeBuilder({page}).include('#split-spaces').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round47.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(predict).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await method('space').click();await guess(3).click();await check.click();
  await expect(track.locator('[data-split-empty]')).toContainText('מחרוזת ריקה');
});

test('optional prefix check separates startswith from membership',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#prefix-check'),heading=panel.locator(':scope > summary');await heading.click();
  const predict=panel.locator('#prefix-predict'),track=panel.locator('#prefix-track'),note=panel.getByRole('status');
  const go=panel.locator('#prefix-go'),reveal=panel.locator('#prefix-reveal'),snippet=panel.locator('#prefix-snippet');
  const check=key=>panel.locator(`[data-prefix-check=${key}]`),guess=key=>panel.locator(`[data-prefix-guess=${key}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(predict).toBeHidden();
  await check('start').click();await expect(go).toBeDisabled();await expect(panel.locator('.prefix-code code')).toHaveText('STOP-LEFT');
  if(testInfo.project.use.hasTouch)await guess('closed').tap();else await guess('closed').press('Enter');
  await expect(track).toBeHidden();await go.click();
  await expect(track.locator('li')).toHaveCount(2);await expect(track.locator('li').first()).toContainText("code.startswith('LEFT') → False");
  await expect(track.locator('li').nth(1)).toContainText("'LEFT' in code → True");
  await expect(note).toContainText('נכון');await expect(note).toContainText('LEFT נמצא בסוף');
  await reveal.locator('summary').click();expect(await snippet.textContent()).toBe("code = 'STOP-LEFT'\nprint(code.startswith('LEFT'))\nprint('LEFT' in code)");
  await check('inside').click();await expect(track).toBeHidden();await expect(guess('closed')).toHaveAttribute('aria-pressed','false');
  await guess('open').click();await go.click();
  await expect(note).toContainText('in בודק אם LEFT מופיע בכל מקום');await expect(note).toContainText('נכון');await expect(note).toContainText('השער נפתח');
  const audit=await new AxeBuilder({page}).include('#prefix-check').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round48.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(predict).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await check('inside').click();await guess('open').click();await go.click();
  await expect(note).toContainText('השער נפתח');
});

test('optional missing key separates brackets from get',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#missing-key'),heading=panel.locator(':scope > summary');await heading.click();
  const predict=panel.locator('#missing-predict'),track=panel.locator('#missing-track'),note=panel.getByRole('status');
  const go=panel.locator('#missing-go'),reveal=panel.locator('#missing-reveal'),snippet=panel.locator('#missing-snippet');
  const check=key=>panel.locator(`[data-missing-check=${key}]`),guess=key=>panel.locator(`[data-missing-guess=${key}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(predict).toBeHidden();
  await check('bracket').click();await expect(go).toBeDisabled();
  if(testInfo.project.use.hasTouch)await guess('error').tap();else await guess('error').press('Enter');
  await expect(track).toBeHidden();await go.click();
  await expect(track.locator('li')).toHaveCount(2);
  await expect(track.locator('li').first()).toContainText("parts['battery'] → KeyError");
  await expect(track.locator('li').nth(1)).toContainText("parts.get('battery', 0) → 0");
  await expect(note).toContainText('נכון');await expect(note).toContainText('KeyError');
  await reveal.locator('summary').click();expect(await snippet.textContent()).toBe("parts = {'wheel': 2, 'lamp': 1}\nprint(parts['battery'])");
  await check('get').click();await expect(track).toBeHidden();await expect(guess('error')).toHaveAttribute('aria-pressed','false');
  await guess('zero').click();await go.click();
  await expect(note).toContainText('get מחזיר ערך ברירת מחדל');await expect(note).toContainText('נכון');
  expect(await snippet.textContent()).toContain("print(parts.get('battery', 0))");
  const audit=await new AxeBuilder({page}).include('#missing-key').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round49.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(predict).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await check('get').click();await guess('zero').click();await go.click();
  await expect(note).toContainText('הרובוט ממשיך');
});

test('optional catch key shows try except keeping the robot going',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#catch-key'),heading=panel.locator(':scope > summary');await heading.click();
  const predict=panel.locator('#catch-predict'),track=panel.locator('#catch-track'),note=panel.getByRole('status');
  const go=panel.locator('#catch-go'),reveal=panel.locator('#catch-reveal'),snippet=panel.locator('#catch-snippet');
  const check=key=>panel.locator(`[data-catch-check=${key}]`),guess=key=>panel.locator(`[data-catch-guess=${key}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(predict).toBeHidden();
  await check('try').click();await expect(go).toBeDisabled();
  if(testInfo.project.use.hasTouch)await guess('fallback').tap();else await guess('fallback').press('Enter');
  await go.click();
  await expect(track.locator('li')).toHaveCount(2);
  await expect(track.locator('li').nth(1)).toHaveAttribute('data-catch-chosen','true');
  await expect(note).toContainText('נכון');await expect(note).toContainText('except KeyError');
  await reveal.locator('summary').click();
  expect(await snippet.textContent()).toBe("parts = {'wheel': 2, 'lamp': 1}\ntry:\n    print(parts['battery'])\nexcept KeyError:\n    print('no battery')");
  await check('plain').click();await expect(track).toBeHidden();
  await guess('fallback').click();await go.click();
  await expect(note).toContainText('KeyError');
  const audit=await new AxeBuilder({page}).include('#catch-key').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round50.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(predict).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await check('try').click();await guess('fallback').click();await go.click();
  await expect(note).toContainText('הרובוט ממשיך');
});

test('optional member check guards the missing key with membership',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#member-check'),heading=panel.locator(':scope > summary');await heading.click();
  const predict=panel.locator('#member-predict'),track=panel.locator('#member-track'),note=panel.getByRole('status');
  const go=panel.locator('#member-go'),reveal=panel.locator('#member-reveal'),snippet=panel.locator('#member-snippet');
  const check=key=>panel.locator(`[data-member-check=${key}]`),guess=key=>panel.locator(`[data-member-guess=${key}]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));await expect(predict).toBeHidden();
  await check('guard').click();await expect(go).toBeDisabled();
  if(testInfo.project.use.hasTouch)await guess('else').tap();else await guess('else').press('Enter');
  await go.click();
  await expect(track.locator('li')).toHaveCount(2);
  await expect(track.locator('li').nth(1)).toHaveAttribute('data-member-chosen','true');
  await expect(note).toContainText('נכון');await expect(note).toContainText('else');
  await reveal.locator('summary').click();
  expect(await snippet.textContent()).toBe("parts = {'wheel': 2, 'lamp': 1}\nif 'battery' in parts:\n    print(parts['battery'])\nelse:\n    print('no battery')");
  await check('plain').click();await expect(track).toBeHidden();
  await guess('else').click();await go.click();await expect(note).toContainText('KeyError');
  const audit=await new AxeBuilder({page}).include('#member-check').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round51.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(predict).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();await check('guard').click();await guess('else').click();await go.click();
  await expect(note).toContainText('הרובוט ממשיך');
});

test('optional closing check folds the three missing-key answers into one habit',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  const practice=page.locator('#practice-06'),outer=practice.locator(':scope > summary');await outer.click();
  const panel=practice.locator('#key-recap'),heading=panel.locator(':scope > summary');await heading.click();
  const track=panel.locator('#recap-track'),note=panel.getByRole('status'),go=panel.locator('#recap-go');
  const reveal=panel.locator('#recap-reveal'),snippet=panel.locator('#recap-snippet');
  const pick=(item,key)=>panel.locator(`[data-recap-item="${item}"][data-recap-pick="${key}"]`);
  const state=await page.evaluate(()=>JSON.stringify(localStorage));
  await expect(go).toBeDisabled();await expect(track).toBeHidden();
  await pick('1','bracket').click();await expect(go).toBeDisabled();
  await pick('2','member').click();await expect(go).toBeDisabled();
  await pick('3','try').click();await expect(go).toBeEnabled();
  await go.click();
  await expect(track.locator('li')).toHaveCount(3);
  await expect(track.locator('li[data-recap-ok="true"]')).toHaveCount(3);
  await expect(note).toContainText('כל השלוש נכונות');
  await reveal.locator('summary').click();
  expect(await snippet.textContent()).toContain("except KeyError:");
  await pick('3','bracket').click();await expect(track).toBeHidden();
  await go.click();await expect(note).toContainText('2 מתוך 3');
  await expect(track.locator('li[data-recap-ok="false"]')).toHaveCount(1);
  const audit=await new AxeBuilder({page}).include('#key-recap').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  await panel.screenshot({path:testInfo.outputPath('station-06-round52.png')});
  await practice.locator('[data-practice-skip]').click();await outer.click();await heading.click();await expect(track).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./js/race-practice.js')));
  await context.setOffline(true);await page.reload();await outer.click();await heading.click();
  await pick('1','bracket').click();await pick('2','member').click();await pick('3','try').click();await go.click();
  await expect(note).toContainText('כל השלוש נכונות');
});

test('optional key checklist preserves the successful robot program and opens the recap',async({page,context},testInfo)=>{
  await page.evaluate(key=>localStorage.setItem(key,JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()})),stateKey);
  await page.reload();
  await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller&&await caches.match('./')&&await caches.match('./js/race-practice.js')));
  // A cached asset and a controller do not prove the browser is routing requests through the worker yet.
  const practiceURL=new URL('./js/race-practice.js',page.url()).href;
  await expect.poll(async()=>{
    const [response]=await Promise.all([
      page.waitForResponse(r=>r.url()===practiceURL,{timeout:2000}),
      page.evaluate(async url=>{await (await fetch(url)).text();},practiceURL)
    ]);
    return response.fromServiceWorker();
  },{message:'the active service worker is serving the practice asset',timeout:6000}).toBe(true);
  await context.setOffline(true);
  const offlineDocument=await page.goto('./');
  expect(offlineDocument?.fromServiceWorker()).toBe(true);
  const workshop=page.locator('#finish #robot-workshop'),panel=workshop.locator('#key-checklist');
  const track=workshop.locator('#queue-code'),snapshot=panel.locator('#queue-success-code');
  const slots=workshop.locator('#queue-slots select'),run=workshop.locator('#queue-run');
  const state=await page.evaluate(()=>JSON.stringify(localStorage));
  await workshop.locator(':scope > summary').click();await expect(panel).toBeHidden();
  await slots.nth(0).selectOption('up-1');await run.click();await expect(panel).toBeHidden();
  for (const [i,move] of ['right-2','right-1','up-2','up-1'].entries()) await slots.nth(i).selectOption(move);
  const successful=await track.textContent();expect(successful).toContain('move("right", steps=2)');
  await run.click();await expect(panel).toBeVisible();await panel.locator(':scope > summary').click();
  await expect(snapshot).toHaveText(successful);
  await slots.nth(0).selectOption('up-1');await run.click();
  await expect(track).not.toHaveText(successful);await expect(snapshot).toHaveText(successful);
  const items=panel.locator('#checklist-items li');await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("parts['wheel']");await expect(items.nth(2)).toContainText('try / except');
  const audit=await new AxeBuilder({page}).include('#key-checklist').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(issue=>issue.id)).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>document.documentElement.clientWidth));
  await panel.screenshot({path:testInfo.outputPath('station-06-round53.png')});
  await panel.locator('#checklist-open-recap').click();
  const recap=page.locator('#practice-06 #key-recap');
  await expect(recap).toHaveAttribute('open','');await expect(recap.locator(':scope > summary')).toBeFocused();
  await expect(recap.locator('#recap-go')).toBeDisabled();
  expect(await page.evaluate(()=>JSON.stringify(localStorage))).toBe(state);
  await expect(page.locator('#next-station')).toBeEnabled();
});

test('one participant can complete the whole isolated solo lab and open post-finish practice', async ({page},testInfo) => {
  test.setTimeout(75000);
  await page.emulateMedia({reducedMotion:'reduce'});
  const prior = {'nitzanim_v1_team_name':'צוות שמור','nitzanim_v1_hub_registered_team':'צוות שמור','nitzanim_v1_start_time':'1700000000000','nitzanim_v1_station05_complete':'true',[stateKey]:JSON.stringify({phase:'team',routeVersion:2,teamDebug:true})};
  await page.evaluate(prior=>{for (const [k,v] of Object.entries(prior))localStorage.setItem(k,v);},prior);
  const before=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
  const requests=[];
  await page.route('**/*supabase.co/**', r=>{requests.push(r.request().method());return r.fulfill({json:[],headers:{'access-control-allow-origin':'*'}});});
  await page.goto('?solo=1');
  await expect(page.locator('#arcade-title')).toBeVisible();
  await expect(page.locator('#solo-banner')).toBeVisible();
  for(const id of ['[data-race-entry]','#race-timer','#demo-banner','#finish','#practice-06','#robot-workshop']) await expect(page.locator(id)).toBeHidden();
  await expect(page.locator('#badge')).toBeDisabled();
  await page.locator('#solo-banner').screenshot({path:testInfo.outputPath('station06-solo-entry.png')});
  await page.locator('#flight-op').selectOption('==');
  await page.locator('#flight-value').selectOption('diamond');
  await page.locator('#flight-cmd').selectOption('append');
  await page.locator('#arcade-play').click();
  await page.locator('#flight-next').click();
  for(const q of fixtures.checks.filter(q=>[2,5,7].includes(q.id))){
    await expect(page.locator('#check-title')).toHaveText(q.title);
    await expect(page.locator('#check-next')).toBeDisabled();
    if(q.grid) for(const d of pathFor(q.grid)) await page.locator(`[data-dir=${d}]`).click();
    else { await page.locator('#check-token').selectOption(String(q.answer)); await page.locator('#check-run').click(); }
    await page.locator('#check-next').click();
  }
  await expect(page.locator('#solo-debug')).toBeVisible();
  await page.locator('#solo-debug').screenshot({path:testInfo.outputPath('station06-solo-debug.png')});
  await expect(page.locator('#predict-card')).toBeHidden();
  for(const claim of await page.locator('.debug-claim').all())await claim.click();
  await page.locator('.debug-pick').nth(1).click();
  await expect(page.locator('#debug-status code')).toHaveText(['battery = battery + 3','7 + 3 = 10']);
  await expect(page.locator('#debug-status')).toContainText('וזה הערך שמודפס בשורה 3');
  expect(await page.locator('#debug-status code').evaluateAll(nodes => nodes.every(node => node.getClientRects().length === 1))).toBe(true);
  await page.locator('#debug-status').screenshot({path:testInfo.outputPath('station06-r59-debug-trace.png')});
  await page.locator('#predict-main-change').selectOption('1');
  await page.locator('#predict-main-guess').fill('20');
  await page.locator('#predict-main-run').click();
  await page.locator('#team-next').click();
  await expect(page.locator('#solo-pulse')).toBeVisible();
  if((await page.locator('#pulse-mode').getAttribute('aria-pressed'))==='false')await page.locator('#pulse-mode').click();
  for(let i=0;i<10;i++)await page.locator('#pulse-tap').click();
  await expect(page.locator('#finish-title')).toBeVisible();
  await expect(page.locator('#cert-duration,#cert-team')).toHaveCount(2);
  await expect(page.locator('#cert-duration')).toBeHidden();
  await expect(page.locator('#cert-team')).toBeHidden();
  await expect(page.locator('#practice-06')).toBeVisible();
  await expect(page.locator('#robot-workshop')).toBeVisible();
  const order=await page.evaluate(() => {const items=['.ux-finish','.certificate','.v5-letter','#practice-06','#robot-workshop'].map(sel=>document.querySelector(sel));return items.slice(1).every((item,i)=>Boolean(items[i].compareDocumentPosition(item)&Node.DOCUMENT_POSITION_FOLLOWING));});
  expect(order).toBe(true);
  await expect(page.locator('#save-certificate')).toBeVisible();
  await page.locator('.certificate').screenshot({path:testInfo.outputPath('r61-certificate-before-practice.png')});
  await page.locator('#robot-workshop summary').first().click();
  await expect(page.locator('#queue-map')).toBeVisible();
  const slots=page.locator('#queue-slots select');
  for(const [i,move] of ['right-2','right-1','up-2','up-1'].entries())await slots.nth(i).selectOption(move);
  await page.locator('#queue-run').click();
  await expect(page.locator('#queue-status')).toContainText('הרובוט אסף את הסוללה והגיע ליעד');
  await page.locator('#next-station').click();
  await expect(page.locator('#finish-code')).toHaveText('NIZ-6P8');
  await expect(page.locator('#v5-trivia')).toBeVisible();
  await page.locator('#trivia-skip').click();
  await expect(page.locator('#v5-trivia')).toBeHidden();
  await expect(page.locator('.race-return-nav .race-return-map')).toBeVisible();
  expect(await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)))).toEqual(before);
  expect(requests).toEqual([]);
  await page.locator('#solo-banner a').click();
  await expect(page.locator('#solo-banner')).toBeHidden();
  await expect(page.locator('[data-race-entry]')).toBeVisible();
  await expect(page.locator('#team-title')).toBeVisible();
  expect(new URL(page.url()).searchParams.has('solo')).toBe(false);
});


test('spaceship identifies each missing choice and explains an empty pass run', async ({page},testInfo) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  const run=page.locator('#arcade-play'), status=page.locator('#arcade-status');
  for (const [field,copy,choice] of [
    ['flight-op','בחרו סימן השוואה בתנאי.','=='],
    ['flight-value','בחרו לאיזה סוג עצם משווים.','diamond'],
    ['flight-cmd','בחרו מה הקוד יעשה כשהתנאי מתקיים.','pass']
  ]) {
    await run.click();
    await expect(status).toHaveText(copy);
    await expect(page.locator(`#${field}`)).toBeFocused();
    await expect(page.locator('#flight-result')).toBeHidden();
    await page.locator(`#${field}`).selectOption(choice);
  }
  await run.click();
  await expect(status).toContainText('לא מוסיפה עצם לרשימה');
  await expect(page.locator('#flight-result')).toHaveText('collected = []');
  await expect(page.locator('#flight-next')).toBeHidden();
  await status.screenshot({path:testInfo.outputPath('r60-flight-retry.png')});
  await page.locator('#flight-cmd').selectOption('append');
  await run.click();
  await expect(page.locator('#flight-next')).toBeVisible();
});
