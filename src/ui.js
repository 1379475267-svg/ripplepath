(function(){
'use strict';
const $=s=>document.getElementById(s), $$=s=>Array.from(document.querySelectorAll(s));
const icons={
 map:'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17M15 5v17',
 network:'M12 3a3 3 0 1 0 .01 0M5 15a3 3 0 1 0 .01 0M19 15a3 3 0 1 0 .01 0M10 8l-4 7m8-7 4 7M8 18h8',
 help:'M12 2a10 10 0 1 0 .01 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2m0 3v.1',
 load:'M12 15V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
 download:'M12 3v12m-5-5 5 5 5-5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
 down:'m6 9 6 6 6-6',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',
 file:'M5 2h9l5 5v15H5z M14 2v6h5M8 13h8m-8 4h5',
 picture:'M4 3h16q1 0 1 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 1-2z M4 18l5-6 4 4 4-5 4 5M8 6a1.5 1.5 0 1 0 .01 0',
 land:'M2 20 9 7l4 7 3-5 6 11H2ZM6 13l3 1 2-2m5-9a1.6 1.6 0 1 0 .01 0',
 undo:'M4 10h11a6 6 0 1 1 0 12h-3M9 5l-5 5 5 5',redo:'M20 10H9a6 6 0 1 0 0 12h3m3-17 5 5-5 5',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 expand:'M3 9V3h6M15 3h6v6M21 15v6h-6m-6 0H3v-6',
 shrink:'M9 3v6H3M21 9h-6V3M15 21v-6h6M3 15h6v6',
 play:'M6 4v16l14-8Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
 next:'M5 5v14l10-7ZM19 5v14',
 pen:'M11 13 19 3q3-2 3 1l-8 11M6 14q3-3 6 0t-1 6Q7 22 2 21q3-1 3-4z',
 route:'M5.5 14.5a3.5 3.5 0 1 0 .01 0M18.5 2.5a3.5 3.5 0 1 0 .01 0M9 18h9a3 3 0 0 0 0-6H6a3 3 0 0 1 0-6h9',
 inspect:'M10 3v4H6m8-4v4h4M3 10h4v4H3m18-4h-4v4h4M10 21v-4H6m8 4v-4h4M10 10h4v4h-4z',
 split:'M4 4v16m16-16v16M9 6h6m-6 6h6m-6 6h6',
 x:'M6 6l12 12M18 6 6 18',check:'m4 13 5 5L20 6'
};
const svg=name=>'<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" fill="'+(['play','pause'].includes(name)?'currentColor':'none')+'"><path d="'+icons[name]+'"/></svg>';
$$('i[data-i]').forEach(i=>i.innerHTML=svg(i.dataset.i));
const core=Ripple,{maps,save,load,w,h}=RippleMaps,frames=RippleWeights.frames;
const STORE='ripplepath.active.v1',c=$('map'),S=c.width/w,ctx=c.getContext('2d',{alpha:false});
const layer=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
const art=layer(c.width,c.height),history=[],future=[];
const terrain={1:'草地',3:'松林',5:'沙地',0:'海水',9:'岩山',6:'木桥'};
const set=(id,v)=>{$(id).textContent=v};
const press=(e,v)=>e.setAttribute('aria-pressed',String(v));
const toggle=e=>{const v=e.getAttribute('aria-pressed')!=='true';press(e,v);return v};
const pos=i=>[i%w,Math.floor(i/w)],px=i=>(i%w+.5)*S,py=i=>(Math.floor(i/w)+.5)*S;
let m=maps[0](),out,route,ref,alternative,opts;
let selected=3,brush=1,training=false,heat=false,showGrid=false,probe=-1,diary=[],pointer=0;
let t=0,last=0,raf=0,playing=false,speed=1,progress=0,stamp=0;
let hover=-1,drag=null,notifyTimer,paintFrame=0;
let learner=null,learningNow=false,trainTimer,losses=[];
try{const raw=localStorage.getItem(STORE);if(raw)m=load(raw)}catch{}
function notify(s){
  clearTimeout(notifyTimer);set('tip',s);$('tip').hidden=false;
  notifyTimer=setTimeout(()=>$('tip').hidden=true,3000);
}
function stash(){
  try{localStorage.setItem(STORE,save(m));$('local').innerHTML=svg('check')+'本地自动保存'}
  catch{set('local','未自动保存，请导出 JSON')}
}
function historyUI(){$('undo').disabled=!history.length;$('redo').disabled=!future.length}
function remember(before){
  if(before===save(m))return;
  history.push(before);if(history.length>70)history.shift();
  future.length=0;historyUI();stash();
}
function replace(map){
  pauseLearning();const before=save(m);m=map;probe=-1;hover=-1;clearTimeout(notifyTimer);$('tip').hidden=true;
  remember(before);run(true);
}
function travel(from,to){
  if(!from.length||drag)return;
  to.push(save(m));m=load(from.pop());probe=-1;hover=-1;
  historyUI();stash();run(true);
}
$('undo').onclick=()=>travel(history,future);
$('redo').onclick=()=>travel(future,history);
function choose(tool){
  selected=tool;
  $$('[data-tool]').forEach(b=>press(b,b.dataset.tool===String(selected)));
  const pin=typeof tool==='string';
  $$('[data-size]').forEach(b=>b.disabled=pin);
  set('editorHint',pin?'点击可通行的格子放置端点。也可以直接拖动 A、B。':
    m.name==='断桥海峡'?'用木桥连接两岸。改动地图会重新计算。':'拖动端点改路线。右键涂回草地。');
}
function buildTools(){
  for(const code of [1,3,5,0,9,6]){
    const b=document.createElement('button'),img=layer(96,64),cost=core.cost(code);
    const g=new Uint8Array(6).fill(code);
    if(code===6)g.fill(0,3);
    TerrainArt.draw(img.getContext('2d'),g,3,2,32);
    b.dataset.tool=code;b.title=terrain[code]+' · '+(cost===Infinity?'不可通行':'进入代价 '+cost);
    b.innerHTML='<span>'+terrain[code]+' <small>'+(cost===Infinity?'阻断':'×'+cost)+'</small></span>';
    if(code===6){
      const larger=layer(96,96);TerrainArt.draw(larger.getContext('2d'),new Uint8Array([0,0,0,6,6,6,0,0,0]),3,3,32);
      img.getContext('2d').drawImage(larger,0,-16);
    }
    b.prepend(img);$('tiles').append(b);
  }
  $$('[data-tool]').forEach(b=>b.onclick=()=>choose(/^\d+$/.test(b.dataset.tool)?Number(b.dataset.tool):b.dataset.tool));
  $$('[data-size]').forEach(b=>b.onclick=()=>{brush=Number(b.dataset.size);$$('[data-size]').forEach(x=>press(x,x===b))});
  frames.forEach((f,i)=>$('frame').add(new Option(f.step.toLocaleString('zh-CN')+' 步',i)));
  $('frame').value=frames.length-1;
  for(let i=0;i<12;i++){
    const bar=document.createElement('i');bar.append(document.createElement('b'));$('bars').append(bar);
  }
}
function initPresets(){
  if($('presets').childElementCount)return;
  for(const make of maps){
    const a=make(),b=document.createElement('button'),img=layer(w*4,h*4);
    TerrainArt.draw(img.getContext('2d'),a.grid,w,h,4);
    b.append(img,document.createTextNode(a.name));
    b.onclick=()=>{closeMenus();replace(make());if(a.name==='断桥海峡'){choose(6);notify('填满桥中间的三个缺口')}};
    $('presets').append(b);
  }
}
function closeMenus(){
  for(const id of ['scenes','save']){
    $(id).setAttribute('aria-expanded','false');$($(id).getAttribute('aria-controls')).hidden=true;
  }
}
for(const id of ['scenes','save'])$(id).onclick=()=>{
  const open=$(id).getAttribute('aria-expanded')==='true';
  closeMenus();
  if(!open){
    if(id==='scenes')initPresets();
    $(id).setAttribute('aria-expanded','true');
    $($(id).getAttribute('aria-controls')).hidden=false;
  }
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.pop'))closeMenus()});
function modal(id,title){
  pauseLearning();closeMenus();stop();set('title',title);$('body').replaceChildren($(id).content.cloneNode(true));
  $('modal').showModal();$('modal').scrollTop=0;
}
$('close').onclick=()=>$('modal').close();
$('guide').onclick=()=>modal('manual','使用指南');
$('info').onclick=()=>modal('science','模型原理与实测');
$('modal').onclick=e=>{if(e.target===$('modal')){
  const b=$('modal').getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$('modal').close();
}};
function compare(){
  ref=alternative=null;
  $('compareDetail').hidden=!$('compare').checked;
  if(!$('compare').checked)return;
  ref=core.dijkstra(m);alternative=core.trace(m,ref.times);
  set('ref',alternative?'代价 '+alternative.weight:'不可达');
  let s='两种方法都没有连通两端。';
  if(alternative && !route)s='参考算法找到了路线，当前网络没有抵达。';
  if(alternative && route){
    const gap=route.weight-alternative.weight;
    s=gap?'当前路线多花 '+gap+'。虚线为参考。':'代价相同，当前路线达到最优。';
  }
  set('comparison',s);
}
function showStats(){
  const arrived=out.times[m.goal];
  let message=route?'已连通':out.stalled?'传播停滞':'未连通';
  const state=$('state');
  set('state',message);state.classList.toggle('warn',!route);
  set('weight',route?route.weight:'—');
  set('length',route?route.path.length-1:'—');
  set('arrival',arrived>=0?arrived:'—');
  set('networkText','NCA · '+opts.frame.step+' 步训练'+(opts.rate<1?' · 异步':'')+(opts.noMemory?' · 无记忆':''));
  set('status','点亮 '+out.reached+' 格　·　'+out.updates.toLocaleString('zh-CN')+' 次细胞更新');
  $('saveRoute').disabled=!route;
}
function run(terrainChanged=false){
  stop();set('mapName',m.name);
  if(terrainChanged)TerrainArt.draw(art.getContext('2d'),m.grid,w,h,S);
  const net=$('frame').value==='live'?learner.frame:frames[+$('frame').value];
  opts={frame:net,rate:$('async').checked ? 0.72 : 1,noMemory:$('memory').checked,seed:731};
  set('learnScore','规则 '+(861-net.failures)+' / 861');
  out=core.solve(m,opts);route=core.trace(m,out.times);opts.steps=out.steps;
  last=out.last;
  $('time').max=last||1;$('time').disabled=!last;$('play').disabled=!last;
  compare();showStats();choose(selected);
  if(training)refreshProbe();
  at(last);pauseUI();
}
function pickMode(lab){
  if(!lab)pauseLearning();
  training=lab;hover=-1;$('bubble').hidden=true;
  $('neural').hidden=!lab;$('editor').hidden=lab;
  $('edit').classList.toggle('on',!lab);$('lab').classList.toggle('on',lab);
  press($('edit'),!lab);press($('lab'),lab);
  if(lab){$('compare').checked=true;compare();refreshProbe()}
  else {
    if(opts.noMemory||opts.rate<1||opts.frame!==frames.at(-1))notify('仍在使用实验设置，回到实验室可恢复默认');
  }
  draw();
}
$('lab').onclick=()=>pickMode(true);$('edit').onclick=()=>pickMode(false);
function learnButton(){
  const live=$('frame').value==='live';
  $('learn').firstElementChild.innerHTML=svg(learningNow?'pause':'play');
  $('learn').lastElementChild.textContent=learningNow?'暂停训练':live&&learner.frame.step<240?'继续训练':live?'重新训练':'从零训练';
  $('livePlot').hidden=!live;
}
function pauseLearning(){
  clearTimeout(trainTimer);learningNow=false;learnButton();
}
function plot(){
  const g=$('curve').getContext('2d');
  g.clearRect(0,0,480,78);g.lineWidth=3;g.strokeStyle='#138369';g.beginPath();
  losses.forEach((loss,i)=>{const y=74-70*Math.min(loss,1);if(i===0)g.moveTo(0,y);else g.lineTo(i*2,y)});
  g.stroke();
  set('liveStep',learner.frame.step+' / 240');set('liveLoss','Loss '+(losses.length?losses.at(-1).toFixed(4):'—'));
}
function trainBatch(){
  if(!learningNow)return;
  const a=learner.frame;
  for(let i=0,n=a.step<60?1:4;i<n&&a.step<240;i++)losses.push(learner.optimize());
  a.failures=861-RippleLearning.assess(a);
  plot();run();
  if(a.step<240)trainTimer=setTimeout(trainBatch,a.step<60?96:65);
  else{pauseLearning();notify('训练完成 · 通过 '+(861-a.failures)+' / 861 种局部历史')}
}
$('learn').onclick=()=>{
  if(learningNow){pauseLearning();return}
  if($('frame').value!=='live'||!learner||learner.frame.step>=240){
    if(!learner)$('frame').add(new Option('现场训练','live'));
    learner=RippleLearning.start(frames[0]);losses=[];
    $('frame').value='live';learner.frame.failures=861;
    $('async').checked=$('memory').checked=false;
    plot();run();
  }
  learningNow=true;learnButton();trainTimer=setTimeout(trainBatch,200);
};
for(const k of ['frame','async','memory'])$(k).onchange=()=>{pauseLearning();run()};
$('resetNet').onclick=()=>{$('frame').value=frames.length-1;pauseLearning();$('memory').checked=$('async').checked=false;run()};
$('compare').onchange=()=>{compare();draw()};
function refreshProbe(){
  if(probe<0){
    const arr=route?.path||[m.goal];
    probe=arr.find(i=>i!==m.start&&[3,5].includes(m.grid[i])&&out.times[i]>0)??arr[Math.floor(arr.length*.5)];
  }
  diary=core.inspect(m,out.times,probe,opts);
  pointer=Math.max(0,diary.length-1);displayProbe();
}
function displayProbe(){
  const cell=diary[pointer],a=m.grid[probe],on=out.times[probe];
  set('probeName',terrain[a]+' ('+pos(probe).map(x=>x+1).join(', ')+')');
  const bars=$$('#bars b');
  bars.forEach((el,j)=>{
    const x=cell?.state[j]||0;el.classList.toggle('neg',x<0);
    el.style.height=(Math.abs(x)*50)+'%';el.title='h'+(j+1)+' = '+x.toFixed(3);
  });
  $('probeActions').hidden=diary.length<2;
  $('prevPulse').disabled=pointer===0;$('nextPulse').disabled=pointer>=diary.length-1;
  set('pulseIndex',(pointer+1)+' / '+diary.length);
  let text=probe===m.start?'起点在第 0 步点亮。':!core.walk(a)?'阻断格不参与计算。':'没有收到信号。';
  if(cell){
    const from=['北','东','南','西'].filter((_,j)=>(cell.mask>>j)&1).join('');
    text='第 '+cell.t+' 步 · '+from+' 来波 · '+(cell.skip?'跳过更新':(cell.logit>=0?'点亮 ':'等待 ')+cell.logit.toFixed(2));
  }
  set('probeText',text);$('bars').title='12 个记忆量。绿为正，橘为负。输出达到 0 时，细胞点亮。';
}
$('prevPulse').onclick=()=>{if(pointer>0){pointer--;displayProbe()}};
$('nextPulse').onclick=()=>{if(pointer+1<diary.length){pointer++;displayProbe()}};
const palette=Array.from({length:256},(_,i)=>{
  const stops=[[255,246,129],[49,233,191],[32,131,172],[108,81,163]];
  const v=i/255*3,j=Math.min(2,Math.floor(v));
  return 'rgba('+stops[j].map((x,k)=>Math.round(x+(stops[j+1][k]-x)*(v-j))).join(',')+',.78)';
});
function path(r,base){
  ctx.save();ctx.beginPath();
  for(let k=0;k<r.path.length;k++){
    const i=r.path[k],x=px(i),y=py(i);
    if(k===0){ctx.moveTo(x,y);continue}
    if(k===r.path.length-1)ctx.lineTo(x,y);
    else ctx.arcTo(x,y,px(r.path[k+1]),py(r.path[k+1]),S*.36);
  }
  ctx.lineCap='round';ctx.lineJoin='round';
  const stroke=(color,width)=>{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()};
  if(base){
    ctx.setLineDash([10,13]);stroke('rgba(255,255,255,.94)',8);stroke('#6a45cb',4);
  }else{
    ctx.shadowColor='rgba(31,56,40,.52)';ctx.shadowBlur=7;ctx.shadowOffsetY=2;
    stroke('#974327',18);ctx.shadowColor='transparent';stroke('#fff8d8',15);stroke('#ef632e',10);
    ctx.setLineDash([1.5,18]);stroke('#fff9c5',3.8);
  }
  ctx.restore();
}
function pinBelow(i){
  const y=py(i),other=i===m.start?m.goal:m.start;
  if(y<S*2)return true;
  if(y>c.height-S*2)return false;
  if(other===i-w||other===i-2*w)return true;
  if(other===i+w||other===i+2*w)return false;
  const line=route?.path;
  return !!line&&(i===m.start?line[1]:line.at(-2))===i-w;
}
function pin(i,name,color){
  const x=px(i),y=py(i),flip=pinBelow(i);
  ctx.save();
  ctx.fillStyle='#1e312d66';ctx.beginPath();ctx.ellipse(x,y+3,17,7,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
  ctx.translate(x,y);if(flip)ctx.scale(1,-1);
  let shift=x<25?10:x>c.width-25?-10:0;
  ctx.shadowColor='#14291666';ctx.shadowBlur=6;ctx.shadowOffsetY=4;
  ctx.beginPath();ctx.moveTo(0,-3);ctx.bezierCurveTo(-4,-10,shift-22,-21,shift-22,-36);
  ctx.arc(shift,-36,22,Math.PI,Math.PI*2);
  ctx.bezierCurveTo(shift+22,-21,4,-10,0,-3);
  ctx.closePath();ctx.fillStyle=color;ctx.strokeStyle='#fffef4';ctx.lineWidth=3.5;ctx.lineJoin='round';ctx.stroke();ctx.fill();
  ctx.shadowColor='transparent';ctx.translate(shift,-35);if(flip)ctx.scale(1,-1);
  ctx.font='bold 27px "Segoe UI",sans-serif';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,0,0);
  ctx.restore();
}
function cellSquare(i,size,probe=false){
  const d=size*S;
  ctx.save();ctx.translate(px(i)-d/2,py(i)-d/2);ctx.strokeStyle=probe?'#432879':'#154c41';
  ctx.lineWidth=5;ctx.strokeRect(0,0,d,d);ctx.lineWidth=2.5;ctx.strokeStyle='#fff';ctx.strokeRect(0,0,d,d);
  ctx.fillStyle='#ffffff39';ctx.fillRect(0,0,d,d);ctx.restore();
}
function draw(clean=false){
  ctx.drawImage(art,0,0);
  const preview=t<last;
  if(heat||preview){
    for(let i=0;i<out.times.length;i++){
      const v=out.times[i],x=i%w*S,y=Math.floor(i/w)*S;
      let fill=null;
      if(v<0||v>t){
        if(heat||core.walk(m.grid[i]))fill=heat?'#10293d9e':'#0c2f3377';
        else if(preview)fill='#18344435';
      }else if(heat)fill=palette[Math.round(255*v/Math.max(1,last))];
      else fill='#74ffe32a';
      if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,S,S)}
      if(preview&&v>=0&&v<=t&&t-v<3){
        ctx.fillStyle=['#fffedbd9','#a1ffe2ac','#45ffdc6b'][t-v];ctx.fillRect(x,y,S,S);
        if(v===t){ctx.fillStyle='#138572';ctx.fillRect(x+S*.40,y+S*.4,S*.2,S*.2)}
      }
    }
  }
  if(showGrid){
    ctx.strokeStyle='rgba(10,44,44,.19)';ctx.lineWidth=1.3;ctx.beginPath();
    for(let i=1;i<w;i++){ctx.moveTo(i*S,0);ctx.lineTo(i*S,c.height)}
    for(let i=1;i<h;i++){ctx.moveTo(0,i*S);ctx.lineTo(c.width,i*S)}
    ctx.stroke();
  }
  if(route&&t>=out.times[m.goal])path(route,false);
  if(alternative&&(!preview||t>=ref.times[m.goal]))path(alternative,true);
  if(training&&probe>=0&&!clean)cellSquare(probe,1,true);
  if(hover>=0&&!clean)cellSquare(hover,training||typeof selected==='string'||drag?.pin||hover===m.start||hover===m.goal?1:brush);
  pin(m.start,'A','#076052');pin(m.goal,'B','#cd4429');
}
function at(next){
  t=Math.max(0,Math.min(next,last));
  $('time').value=t;$('time').style.setProperty('--pct',100*t/Math.max(1,last)+'%');
  $('counter').innerHTML='<b>'+t+'</b> / '+last;
  $('next').disabled=!last;
  draw();
}
function pauseUI(){
  $('play').firstElementChild.innerHTML=svg(playing?'pause':'play');
  $('play').lastElementChild.textContent=playing?'暂停推演':t>0&&t<last?'继续推演':'播放推演';
}
function stop(){playing=false;cancelAnimationFrame(raf);pauseUI()}
function pump(now){
  if(!playing)return;
  progress+=Math.min((now-stamp),200)*speed*Math.max(12,last/8)/1000;stamp=now;
  if(Math.floor(progress)!==t)at(Math.floor(progress));
  if(t>=last)stop();else raf=requestAnimationFrame(pump);
}
function play(){
  pauseLearning();
  if(!last)return;
  if(playing){stop();return}
  if(t>=last)at(0);
  playing=true;pauseUI();progress=t;stamp=performance.now();raf=requestAnimationFrame(pump);
}
$('play').onclick=play;
$('next').onclick=()=>{pauseLearning();stop();at(t===last?0:t+1);pauseUI()};
$('time').oninput=()=>{pauseLearning();stop();at(+$('time').value);pauseUI()};
$('speed').onclick=()=>{speed=speed===4?.5:speed*2;set('speed',speed+'×')};
$('heat').onclick=()=>{heat=toggle($('heat'));$('legend').hidden=!heat;draw()};
$('grid').onclick=()=>{showGrid=toggle($('grid'));draw()};
$('expand').onclick=()=>{
  pauseLearning();
  const v=toggle($('expand'));document.body.classList.toggle('big',v);
  $('expand').innerHTML=svg(v?'shrink':'expand');
  $('expand').title=v?'退出放大 Esc':'放大画布 F';$('expand').setAttribute('aria-label',v?'退出放大':'放大画布');
};
function getCell(e){
  const b=c.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*w/b.width),y=Math.floor((e.clientY-b.top)*h/b.height);
  return x<0||y<0||x>=w||y>=h?-1:y*w+x;
}
function pinHit(e,source){
  const b=c.getBoundingClientRect(),x=(e.clientX-b.left)*c.width/b.width,y=(e.clientY-b.top)*c.height/b.height;
  for(const i of [m.start,m.goal]){
    const cx=px(i),cy=py(i),shift=cx<25?10:cx>c.width-25?-10:0;
    if(Math.hypot(x-cx-shift,y-cy+(pinBelow(i)?-35:35))<23)return i;
  }
  return source;
}
function hoverUI(e,i){
  if(i<0||e.pointerType==='touch'||drag){
    $('bubble').hidden=true;return;
  }
  const xy=pos(i),a=out.times[i],z=m.grid[i],fee=core.cost(z);
  const msg=Number.isFinite(fee)?'代价 '+fee+' · '+(a<0?'未点亮':a>t?'等待中':'t = '+a):'不可通行';
  set('bubble',(xy[0]+1)+', '+(xy[1]+1)+'　'+terrain[z]+' · '+msg);
  const b=c.getBoundingClientRect();
  const tt=$('bubble');tt.hidden=false;
  const x=e.clientX-b.left, y=e.clientY-b.top;
  tt.style.left=Math.max(2,Math.min(x+14,b.width-tt.offsetWidth-6))+'px';
  tt.style.top=(y<53?y+24:y-45)+'px';
  c.style.cursor=i===m.start||i===m.goal?'grab':'crosshair';
}
function dab(p,tool){
  if(typeof tool==='string'){
    if(!core.walk(m.grid[p]))return;
    if(tool==='A'&&p!==m.goal)m.start=p;
    if(tool==='B'&&p!==m.start)m.goal=p;
    return;
  }
  const [x,y]=pos(p),b=Math.floor(brush/2);
  for(let j=Math.max(0,y-b);j<=Math.min(h-1,y+b);j++)
    for(let k=Math.max(0,x-b);k<=Math.min(w-1,x+b);k++){
      const i=j*w+k;
      if(i!==m.start&&i!==m.goal)m.grid[i]=tool;
    }
}
function paint(i){
  if(i<0||!drag)return;
  const s=drag.tool;
  if(typeof s==='string'||drag.from<0)dab(i,s);
  else{
    const [x,y]=pos(drag.from),[u,v]=pos(i),dist=Math.max(Math.abs(x-u),Math.abs(y-v));
    for(let j=1;j<=dist;j++)dab(Math.round(y+(v-y)*j/dist)*w+Math.round(x+(u-x)*j/dist),s);
  }
  drag.from=i;
  if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;run(typeof s==='number')});
}
function finish(e){
  if(!drag||e&&e.pointerId!==drag.id)return;
  const d=drag;drag=null;
  if(paintFrame){cancelAnimationFrame(paintFrame);paintFrame=0;run(typeof d.tool==='number')}
  if(c.hasPointerCapture(d.id))c.releasePointerCapture(d.id);
  remember(d.before);
  if(typeof d.tool==='string'&&save(m)===d.before&&hover!==m.start&&hover!==m.goal)notify('请在可通行的空位放置端点');
  if(e?.pointerType==='touch'){hover=-1;draw()}
}
c.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0&&e.button!==2)return;
  const raw=getCell(e);if(raw<0)return;
  const i=training||e.button===2?raw:pinHit(e,raw);
  e.preventDefault();c.focus({preventScroll:true});$('bubble').hidden=true;hover=i;
  if(training){probe=i;refreshProbe();draw();return}
  stop();
  const tool=e.button===2?1:i===m.start?'A':i===m.goal?'B':selected;
  c.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,tool,pin:typeof tool==='string',from:-1,before:save(m)};
  paint(i);
});
c.addEventListener('pointermove',e=>{
  if(drag&&drag.id!==e.pointerId)return;
  const raw=getCell(e),i=drag||training?raw:pinHit(e,raw),changed=i!==hover;hover=i;
  if(drag){if(i!==drag.from)paint(i);return}
  if(e.pointerType==='touch'){hover=-1;return}
  hoverUI(e,i);if(changed)draw();
});
for(const k of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(k,finish);
c.addEventListener('pointerleave',()=>{hover=-1;$('bubble').hidden=true;draw()});
c.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',()=>finish());
document.addEventListener('keydown',e=>{
  if($('modal').open||drag||e.isComposing)return;
  const key=e.key.toLowerCase();
  if(key==='escape'){
    closeMenus();if(document.body.classList.contains('big'))$('expand').click();return;
  }
  if(e.target.matches('input,select,textarea'))return;
  if(e.ctrlKey||e.metaKey){
    if(key==='z'||key==='y'){
      e.preventDefault();$(key==='y'||e.shiftKey?'redo':'undo').click();
    }
    return;
  }
  if(e.altKey)return;
  if(['h','g','f'].includes(key))$(({h:'heat',g:'grid',f:'expand'})[key]).click();
  else if(e.target===c&&key.startsWith('arrow')){
    e.preventDefault();
    const [x,y]=pos(hover<0?m.start:hover);
    hover=Math.max(0,Math.min(w-1,x+(key==='arrowright')-(key==='arrowleft')))+
      w*Math.max(0,Math.min(h-1,y+(key==='arrowdown')-(key==='arrowup')));
    draw();
  }else if(e.target===c&&key===' '){
    e.preventDefault();const i=hover<0?m.start:hover;
    if(training){probe=i;refreshProbe();draw()}
    else{const prev=save(m);dab(i,selected);remember(prev);run(true)}
  }
});
function download(blob,ext){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='涟途-'+m.name+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
$('saveMap').onclick=()=>{closeMenus();download(new Blob([save(m)],{type:'application/json'}),'json')};
$('saveImage').onclick=()=>{
  closeMenus();stop();draw(true);
  c.toBlob(b=>{if(b)download(b,'png');else notify('图片生成失败')},'image/png');draw();
};
$('saveRoute').onclick=()=>{
  if(!route)return;
  closeMenus();let sum=0;
  const rows=route.path.map((j,k)=>{
    const [x,y]=pos(j),z=m.grid[j],v=k===0?0:core.cost(z);
    sum+=v;return [k,x+1,y+1,terrain[z],v,sum,out.times[j]].join(',');
  });
  download(new Blob(['\ufeff序号,列,行,地形,进入代价,累计代价,点亮时刻\r\n'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}),'csv');
};
$('load').onclick=()=>$('input').click();
$('input').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if(file.size>65536)throw new Error('地图不能超过 64 KB');
    replace(load(await file.text()));notify('已导入地图');
  }catch(err){notify(err instanceof SyntaxError?'文件不是有效的地图 JSON':err.message)}
  finally{e.target.value=''}
};
buildTools();run(true);stash();
})();
