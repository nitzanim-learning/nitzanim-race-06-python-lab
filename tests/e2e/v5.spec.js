const {test,expect}=require('@playwright/test');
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
const endpoint='https://dqskpereaqhyyqgpgmkz.supabase.co/rest/v1/race_progress*';
test.beforeEach(async ({page}) => {
  await mockFacilitatorPin(page);
  await page.route("**/*supabase.co/**", r=>r.fulfill({json:[],headers:{'access-control-allow-origin':'*'}}));
});
const team='בדיקה בדיונית';
const progress='nitzanim_v1_station06_complete';
async function pin(page){
  await page.locator('#badge').focus(); await page.keyboard.down('Enter');
  await expect(page.locator('#staff')).toBeVisible(); await page.keyboard.up('Enter');
  await page.locator('#staff-pin').fill(facilitatorPin); await page.locator('#staff-form button[type=submit]').click();
}
test('demo makes no writes, explicit authorization reports only one nickname and station',async({page})=>{
  const posts=[], errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.route(endpoint,async r=>{
    if(r.request().method()==='POST') {posts.push(r.request().postDataJSON()); return r.fulfill({status:201,body:'',headers:{'access-control-allow-origin':'*'}});}
    const six=Array.from({length:6},(_,i)=>({id:i+1,team_name:'synthetic',station:i+1}));
    return r.fulfill({json:[...six,{id:7,team_name:'synthetic',station:6},{id:8,team_name:'incomplete',station:1}],headers:{'access-control-allow-origin':'*'}});
  });
  await page.emulateMedia({reducedMotion:'reduce'}); await page.goto('./');
  test.skip(!await page.locator('#race-global').count(),'Compatible with pre-activation V4');
  await page.evaluate(t=>{localStorage.setItem('nitzanim_v1_team_name',t);localStorage.setItem('nitzanim_v1_hub_registered_team',t);localStorage.setItem('nitzanim_v1_start_time',String(Date.now()-93000));},team);
  await expect(page.locator('#race-global')).toHaveText('1 קבוצות כבר סיימו את המרוץ');
  await expect(page.locator('#race-timer')).toBeVisible();
  await pin(page); expect(posts).toEqual([]);
  await page.locator('[data-demo=pulse]').click();
  await expect(page.locator('#demo-banner')).toBeVisible();
  for(let i=0;i<10;i++)await page.locator('#pulse-tap').click();
  await expect(page.locator('#finish-title')).toBeVisible();
  await expect(page.locator('#practice-06')).toBeHidden();
  expect(posts).toEqual([]);
  expect(await page.evaluate(k=>localStorage.getItem(k),progress)).toBeNull();
  await page.locator('#demo-exit').click(); await expect(page.locator('#arcade-title')).toBeVisible();
  await pin(page); expect(posts).toEqual([]);
  await page.locator('#staff-release').click(); await expect(page.locator('#finish-title')).toBeVisible();
  await expect.poll(()=>posts).toEqual([{team_name:team,station:6}]);
  await page.reload(); await expect(page.locator('#finish-title')).toBeVisible();
  expect(posts).toHaveLength(1); expect(errors).toEqual([]);
});

test('journey reads the offline opt-in photo for the current nickname only and prints a paper sheet',async({page,context},info)=>{
  await page.route(endpoint,r=>r.fulfill({json:[],headers:{'access-control-allow-origin':'*'}}));
  await page.emulateMedia({reducedMotion:'reduce'}); await page.goto('./');
  test.skip(!await page.locator('#v5-journey').count(),'Compatible with pre-activation V4');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.evaluate(async current=>{
    localStorage.setItem('nitzanim_v1_station06_v3',JSON.stringify({phase:'finish',pulse:100,finishedAt:Date.now()}));
    localStorage.setItem('nitzanim_v1_team_name',current);
    const art=document.createElement('canvas'); art.width=320;art.height=150;
    const ctx=art.getContext('2d'); ctx.fillStyle='#6048ac';ctx.fillRect(0,0,320,150);
    ctx.fillStyle='#fcf7ff';ctx.font='bold 23px Arial';ctx.textAlign='center';ctx.direction='rtl';ctx.fillText('כרטיס קבוצתי לדוגמה',160,82);
    const blob=await new Promise(resolve=>art.toBlob(resolve));
    await new Promise((resolve,reject)=>{
      const req=indexedDB.open('nitzanim_v5_journey',1);req.onerror=reject;
      req.onupgradeneeded=()=>req.result.createObjectStore('artifacts');
      req.onsuccess=()=>{const db=req.result,tx=db.transaction('artifacts','readwrite');tx.objectStore('artifacts').put({blob,team:current,savedAt:Date.now()},'station02-photo');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=reject;};
    });
  },team);
  await context.setOffline(true); await page.reload(); await page.locator('#journey-open').click();
  await expect(page.locator('#journey-photo')).toBeVisible();
  await expect(page.locator('#journey-file-status')).toContainText('הכרטיס שנשמר');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(await page.evaluate(()=>innerWidth));
  await page.screenshot({path:info.outputPath('journey-photo-verified.png')});
  await page.locator('#journey-close').click();
  await page.evaluate(()=>localStorage.setItem('nitzanim_v1_team_name','קבוצה אחרת')); await page.locator('#journey-open').click();
  await expect(page.locator('#journey-team')).toHaveText('קבוצה אחרת');
  await expect(page.locator('#journey-photo')).toBeHidden();
  await page.locator('#journey-close').click();
  await page.emulateMedia({media:'print'}); await expect(page.locator('#v5-paper')).toBeVisible();
  await expect(page.locator('#paper-checks article > strong')).toHaveText(['1. תנאי עם גבול', '2. ספירה ברשימה', '3. ניווט: הרובוט חוזר הביתה']);
  const printedBoundary=page.locator('#paper-checks article').first();
  await expect(printedBoundary.getByText('קלט: [59] | צפוי: False',{exact:true})).toBeVisible();
  await expect(printedBoundary.getByText('קלט: [60] | צפוי: True',{exact:true})).toBeVisible();
  if(info.project.name==='desktop-1440') await page.pdf({path:info.outputPath('paper.pdf'),printBackground:false,preferCSSPageSize:true});
});

test('one shared PIN advances one phase; code reveal is not completion or practice', async ({page}) => {
  const posts = [];
  await page.route(endpoint, route => {
    const headers = {'access-control-allow-origin':'*'};
    if (route.request().method() === 'POST') {
      posts.push(route.request().postDataJSON());
      return route.fulfill({status:201,headers});
    }
    return route.fulfill({json:[],headers});
  });
  await page.addInitScript(name => {
    localStorage.setItem('nitzanim_v1_team_name',name);
    localStorage.setItem('nitzanim_v1_hub_registered_team',name);
    localStorage.setItem('nitzanim_v1_start_time','1700000000000');
  }, team);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('./');
  const practice = page.locator('#practice-06');
  await expect(practice).toBeHidden();
  await page.locator('#view-arcade .race-assist-button').click();
  const assist = page.locator('.race-assist-dialog');
  await assist.locator('input').fill('0000');
  await assist.locator('button[type=submit]').click();
  await expect(assist.getByRole('status')).toContainText('הקוד לא מתאים');
  await expect(page.locator('#view-python')).toBeHidden();
  await assist.locator('input').fill(facilitatorPin);
  await assist.locator('button[type=submit]').click();
  await expect(page.locator('#view-python')).toBeVisible();
  await expect(page.locator('#view-team')).toBeHidden();
  await expect(practice).toBeHidden();
  expect(await page.evaluate(key => localStorage.getItem(key),progress)).toBeNull();
  expect(posts).toEqual([]);
  await pin(page);
  await expect(page.locator('#staff-code')).toHaveText('NIZ-6P8');
  await expect(practice).toBeHidden();
  expect(await page.evaluate(key => localStorage.getItem(key),progress)).toBeNull();
  expect(posts).toEqual([]);
  await page.locator('#staff-release').click();
  await expect(practice).toBeVisible();
  await expect.poll(() => posts).toEqual([{team_name:team,station:6}]);
  const before = await page.evaluate(() => JSON.stringify(localStorage));
  await practice.locator(':scope > summary').click();
  await practice.locator('[data-practice-answer=false]').first().click();
  await expect(practice.locator('[data-practice-feedback]')).not.toBeEmpty();
  await practice.locator('[data-practice-answer=true]').click();
  await expect(practice.locator('[data-practice-feedback]')).toContainText('IndexError');
  await practice.locator('[data-practice-skip]').click();
  await expect(practice).not.toHaveAttribute('open','');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(before);
  await page.reload();
  await expect(practice).toBeVisible();
  expect(posts).toHaveLength(1);
});
