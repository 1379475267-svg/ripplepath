'use strict';
// Optional development test. Run from project root with playwright resolvable.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
const report=[];
try{
  for(const file of ['index.html','涟途.html']){
    const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:900},acceptDownloads:true});
    const p=await ctx.newPage();
    const url=pathToFileURL(path.resolve(file)).href;
    const errs=[];
    p.on('pageerror',e=>errs.push(e.message));
    p.on('console',msg=>{if(msg.type()==='error')errs.push(msg.text())});
    p.on('request',r=>{if(/^https?:/.test(r.url()))errs.push(r.url())});
    p.setDefaultTimeout(4800);
    await p.goto(url);
    const text=s=>p.locator('#'+s).textContent();
    const click=s=>p.locator('#'+s).click();
    async function drag(x,y,x2,y2){
      const b=await p.locator('#map').boundingBox();
      const move=(x,y,steps)=>p.mouse.move(b.x+(x+.5)*b.width/48,b.y+(y+.5)*b.height/30,{steps});
      await move(x,y,2);await p.mouse.down();await move(x2,y2,7);await p.mouse.up();
    }
    async function download(id){
      await click('save');
      const event=p.waitForEvent('download');await click(id);const d=await event;
      return fs.readFileSync(await d.path());
    }
    assert.equal(await text('weight'),'61');
    assert.equal(await text('length'),'53');
    assert.equal(await text('arrival'),'61');
    const initial=await download('saveMap');
    assert.equal(JSON.parse(initial).grid.length,1440);
    const image=await download('saveImage');
    assert.equal(image.readUInt32BE(16),1536);assert.equal(image.readUInt32BE(20),960);
    const csv=String(await download('saveRoute')).split('\r\n');
    assert.equal(csv.length,55);assert(csv.at(-1).endsWith(',61,61'));
    if(file==='涟途.html'&&process.env.SCREENS){
      await p.mouse.move(0,0);
      await p.screenshot({path:'docs/workshop.png',fullPage:true});
    }
    await click('play');await p.waitForTimeout(380);await click('play');
    const tick=await p.locator('#time').inputValue();assert(+tick>0&&+tick<102);
    await click('next');assert.equal(+(await p.locator('#time').inputValue()),+tick+1);
    await click('speed');assert.equal(await text('speed'),'2×');
    await click('grid');await click('heat');assert(await p.isVisible('#legend'));
    await click('expand');await p.keyboard.press('Escape');assert(await p.isVisible('header'));
    await click('grid');await click('heat');
    await drag(6,23,4,20);
    assert.notEqual(await text('weight'),'61');
    await click('undo');assert.equal(await text('weight'),'61');
    await click('scenes');await p.locator('#presets button').nth(2).click();
    assert.equal(await text('weight'),'—');
    assert(await p.isDisabled('#saveRoute'));
    await drag(22,15,24,15);
    const connected=await text('weight');assert.notEqual(connected,'—');
    await click('undo');assert.equal(await text('weight'),'—');
    await click('redo');assert.equal(await text('weight'),connected);
    await p.reload();assert.equal(await text('weight'),connected);
    const importMap=async(buffer)=>p.locator('#input').setInputFiles({name:'map.json',mimeType:'application/json',buffer});
    await importMap(Buffer.from('{"format":"bogus"}'));
    await p.waitForFunction(()=>document.querySelector('#tip').textContent.includes('48'));
    assert.equal(await text('weight'),connected);
    await importMap(initial);
    await p.waitForFunction(()=>document.querySelector('#weight').textContent==='61');
    await click('lab');await p.check('#async');
    assert.equal(await text('weight'),'65');assert((await text('comparison')).includes('多花 4'));
    await click('resetNet');await p.check('#memory');assert.notEqual(await text('arrival'),'61');
    await click('resetNet');
    await p.selectOption('#frame','0');assert.equal(await text('weight'),'—');
    await click('resetNet');
    await p.locator('#map').click({position:{x:33/48*(await p.locator('#map').boundingBox()).width,y:6.5/30*(await p.locator('#map').boundingBox()).height}});
    assert((await text('probeName')).includes('松林'));
    await click('prevPulse');assert((await text('probeText')).includes('等待'));
    await click('nextPulse');assert((await text('probeText')).includes('点亮'));
    await click('info');assert(await p.isVisible('dialog'));await click('close');
    await click('guide');await p.keyboard.press('Escape');
    if(file==='涟途.html'){
      await click('learn');await p.waitForTimeout(850);await click('learn');
      const step=await text('liveStep');await p.waitForTimeout(320);assert.equal(await text('liveStep'),step);
      await click('learn');
      await p.waitForFunction(()=>document.querySelector('#liveStep').textContent==='240 / 240',null,{timeout:25000});
      assert.equal(await text('weight'),'61');assert.equal(await text('learnScore'),'规则 861 / 861');
      if(process.env.SCREENS){
        await p.check('#async');await p.mouse.move(0,0);await p.waitForTimeout(3150);
        await p.screenshot({path:'docs/lab.png',fullPage:true});
      }
    }
    for(const [width,height] of [[1920,1080],[1366,768],[1024,768],[768,1024],[390,844],[360,740],[320,720]]){
      await p.setViewportSize({width,height});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'width '+width);
    }
    await click('edit');
    if(process.env.SCREENS&&file==='涟途.html'){
      await click('lab');await click('resetNet');await p.uncheck('#compare');await click('edit');
      await p.setViewportSize({width:390,height:844});await p.mouse.move(0,0);
      await p.screenshot({path:'docs/mobile.png',fullPage:true});
    }
    assert.deepEqual(errs,[]);
    await ctx.close();report.push(file+' offline E2E');
  }
  const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,offline:true});
  const p=await mobile.newPage();
  await p.goto(pathToFileURL(path.resolve('涟途.html')).href);
  await p.tap('#scenes');await p.locator('#presets button').nth(2).tap();
  const bb=await p.locator('#map').boundingBox();
  for(let i=22;i<=24;i++)await p.touchscreen.tap(bb.x+(i+.5)*bb.width/48,bb.y+15.5*bb.height/30);
  assert.notEqual(await p.locator('#weight').textContent(),'—');
  await mobile.close();report.push('mobile touch bridge');
  console.log('PASS:',report.join(', '));
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
