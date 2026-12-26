// Optional recording of the actual offline app. Playwright performs all actions.
// Add only a cursor ring and the caption strip in the page bottom margin.
// Feed browser frames to ffmpeg directly; never capture the user's desktop.
'use strict';
const {chromium}=require('playwright'),{spawn}=require('node:child_process');
const path=require('node:path'),{pathToFileURL}=require('node:url'),{once}=require('node:events');
const wait=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const enc=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-framerate','15','-i','pipe:0','-an','-c:v','libx264','-threads','4','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart','docs/demo.mp4'],
      {stdio:['pipe','ignore','inherit'],windowsHide:true});
  const complete=once(enc,'close');
  let finish=false,rec;
  try{
    const page=await browser.newPage({viewport:{width:1440,height:1000},offline:true});
    await page.goto(pathToFileURL(path.resolve('涟途.html')).href);
    page.setDefaultTimeout(4000);
    await page.evaluate(()=>{
      const cursor=document.createElement('div');cursor.id='cursor';
      cursor.style.cssText='width:28px;height:28px;position:fixed;pointer-events:none;border:3px solid #f57535;background:#fcbb5944;box-shadow:0 0 0 2px white;border-radius:50%;transform:translate(-50%,-50%);z-index:900;left:-50px';
      const note=document.createElement('div');note.id='note';
      note.style.cssText='position:fixed;bottom:0;left:0;width:100%;background:#143f3a;color:white;display:flex;align-items:center;padding:0 40px;gap:30px;height:62px;z-index:800;pointer-events:none;font:600 21px "Microsoft YaHei UI",sans-serif;letter-spacing:.03em';
      note.innerHTML='<b style="color:#99e1bd;font:18px Consolas"></b><span></span>';
      document.body.append(cursor,note);
      window.addEventListener('pointermove',e=>{cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px'});
      window.addEventListener('pointerdown',()=>cursor.style.background='#f57636bb');
      window.addEventListener('pointerup',()=>cursor.style.background='#fcbb5944');
    });
    const note=(title,txt)=>page.evaluate(([a,b])=>{document.querySelector('#note b').textContent=a;document.querySelector('#note span').textContent=b},[title,txt]);
    let x=0,y=0;
    async function move(tx,ty,steps=10){
      for(let i=1;i<=steps;i++){
        await page.mouse.move(x+(tx-x)*i/steps,y+(ty-y)*i/steps);await wait(23);
      }x=tx;y=ty;
    }
    async function click(sel,steps=10){
      const b=await page.locator(sel).boundingBox();await move(b.x+b.width/2,b.y+b.height/2,steps);
      await wait(120);await page.mouse.down();await wait(100);await page.mouse.up();await wait(170);
    }
    await note('01  /  RIPPLE','每格只看四个邻居。播放推演，观察信号如何穿过森林和木桥。');
    rec=(async()=>{
      const start=performance.now();let n=0;
      while(!finish){
        const frame=await page.screenshot({type:'jpeg',quality:91});
        const target=Math.floor(15*(performance.now()-start)/1000)+1;
        while(n<target){if(!enc.stdin.write(frame))await once(enc.stdin,'drain');n++}
        await wait(Math.max(0,start+n*1000/15-performance.now()-10));
      }
    })();
    await wait(1100);await click('#speed',2);await click('#play');await wait(4350);
    await note('02  /  LEARN','在浏览器里从随机权重开始训练。紫色虚线是参考解，橙色是网络算出的路线。');
    await click('#lab');await click('#learn');
    await move(1322,193,5);
    await page.waitForFunction(()=>document.querySelector('#liveStep').textContent==='240 / 240',null,{timeout:23000});
    await wait(580);
    await note('03  /  COMPARE','让每格只有 72% 的概率更新。试验中路线多花了 4 点代价。');
    await click('#async');await wait(2550);
    await click('#resetNet');await click('#compare');await click('#edit');
    await note('04  /  REBUILD','断桥海峡的两岸原本不通。补齐缺失的三块木桥，看看新的路线。');
    await click('#scenes');await click('#presets button:nth-child(3)');await wait(680);
    const b=await page.locator('#map').boundingBox();
    await move(b.x+22.5*b.width/48,b.y+15.5*b.height/30);await wait(260);await page.mouse.down();
    await move(b.x+24.5*b.width/48,b.y+15.5*b.height/30,28);await page.mouse.up();
    await wait(120);await click('#play',7);await wait(3450);
    if(await page.locator('#weight').innerText()==='—')throw Error('bridge disconnected');
  }finally{
    finish=true;await rec;enc.stdin.end();await browser.close();
    if((await complete)[0]!==0)throw Error('ffmpeg did not finish');
  }
})().catch(e=>{console.error(e);process.exitCode=1});
