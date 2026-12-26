(function(R){
'use strict';
const w=48,h=30,idx=(x,y)=>y*w+x;
function build(name,ax,ay,bx,by,base=0){
  const grid=new Uint8Array(w*h).fill(base);
  const map={name,w,h,grid,start:idx(ax,ay),goal:idx(bx,by)};
  function pack(){
    grid[map.start]=grid[map.goal]=1;
    return map;
  }
  function rect(x,y,width,height,c){
    for(let r=y;r<y+height;r++)for(let j=x;j<x+width;j++)if(r>=0&&r<h&&j>=0&&j<w)grid[idx(j,r)]=c
  }
  function blob(cx,cy,rx,ry,c,angle=0,rough=.13){
    const cs=Math.cos(angle),sn=Math.sin(angle);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=((x-cx)*cs+(y-cy)*sn)/rx,v=((y-cy)*cs-(x-cx)*sn)/ry;
      const a=Math.atan2(v,u),bound=1+rough*(.6*Math.cos(a*3+cx)+.7*Math.sin(a*5+cy)+.28*Math.cos(a*9+cx+cy));
      if(u*u+v*v<=bound*bound)grid[idx(x,y)]=c;
    }
  }
  return {map,pack,rect,blob,grid};
}
function bay(){
  const {pack,blob:b,rect:r,grid}=build('双湾群岛',6,23,41,7);
  // A hooked western island, a northern passage and two independent crossings.
  b(11.8,16.4,10.1,12.7,1,-.36);
  b(6.9,19.4,5.6,6.1,1,.2);b(16,10.5,6.7,6.5,1);b(16.6,20,5.6,6.2,1);
  b(35.4,12.7,10.5,10.1,1,-.34);b(32.3,18.5,6.7,7.6,1,.5);
  b(38,8.1,7.5,5.5,1);b(29,9,4,4.6,1);
  const inside=grid.slice();
  b(7.5,8,4.9,3.2,5,-.35);b(6,11,3.7,3,5);b(33,22,5,4.7,5);
  b(16,24.4,5.4,2.5,5,-.26);b(44.1,15.4,3.8,5.7,5,.21);
  b(13.3,7.3,3.6,3.3,3,-.64);b(6.7,14.7,3.7,2.6,3,-.45);
  b(11.7,21.8,2.7,4.6,3,.66);b(18,11.5,3.8,2.5,3,-.38);
  b(37.2,16.5,4.0,3.6,3,-.55);b(32.2,6.5,3.2,3,3);
  b(39.5,4.2,4,1.8,3);b(29.1,19.4,2.8,3.5,3,.21);
  b(11.5,14.2,2.1,4.8,9,-.5);b(15.5,18.8,4.7,1.6,9,.3);b(15,16.6,1.8,1.7,9);
  b(35,10.6,2.1,4.1,9,-.5);b(39,11.6,2.7,1.4,9,-.35);b(32.1,15.2,1.35,2.2,9);
  for(let i=0;i<grid.length;i++)if(!inside[i])grid[i]=0;
  b(19.6,15.6,2.3,1.5,0);b(27.3,13,1.3,1.1,0);
  b(4,4,1.6,1.3,5);b(4,4,1.1,.9,1);b(3,4,.5,.5,3);
  b(43.5,23.5,2.8,2.6,5);b(43.8,23,2.1,2.2,1);b(44,22.5,1.1,1.2,3);
  b(23,2.4,2.1,1.1,1);b(23,2.2,1.2,1.0,9);
  r(19,10,2,2,1);r(21,11,5,1,6);r(26,10,2,2,1);
  r(19,21,2,2,1);r(21,21,6,1,6);r(27,21,2,1,1);
  // A narrow grass pass through the western pines.
  r(7,18,3,2,1);r(9,16,1,3,1);
  r(10,15,4,2,1);r(13,13,3,3,1);r(16,12,3,2,1);r(18,11,3,1,1);
  r(30,7,3,1,1);
  return pack();
}
function grove(){
  const {pack,blob:b,rect:r}=build('林间捷径',4,16,43,16,1);
  b(0,1,19,6,0);b(47,30,19,8,0,-.5);b(42,23,4.5,2.7,5);
  b(21,14,7,10,3,.1);b(30,13,4.8,6,3,.45);
  b(5,23,6.2,3.2,3,.32);b(14,26,5.3,3.3,9,-.22);
  b(22.6,12,3.4,2.6,9);b(38,4.1,7,3,9);b(2,8,4,3,5);
  b(12.4,10,4.5,2.3,0);b(36,26,5,2.8,0);b(47,2,4.3,3.2,3);
  r(15,16,16,1,3);r(19,21,9,1,1);r(23,22,6,1,1);
  return pack();
}
function gulf(){
  const {pack,blob:b,rect:r}=build('断桥海峡',9,13,39,15);
  b(4.7,13,12,16,1,-.53);b(16,20,5.7,7,1);
  b(43,15,12,17,1,-.42);b(32,15,5.9,5.3,1);
  b(5,6,5,3,3,.4);b(9,8.2,3,2,9);b(6,21,6,3.7,3,-.2);
  b(15,22,3.7,3,5);b(16,19,3,3,3);b(38,10,4.3,2.3,9,.61);
  b(46,13,5,4,3);b(36,19,3,3,5);b(43,22,4,2,3);
  r(15,14,3,3,1);r(18,15,4,1,6);r(25,15,4,1,6);r(29,14,3,3,1);
  b(23,6,2,2,5);b(23,6,1.4,1.3,3);
  return pack();
}
function maze(){
  const {pack,grid}=build('雾岩迷宫',1,27,45,1,9);
  let seed=71;
  const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed*n/4294967296)};
  const stack=[[1,1]];
  grid[idx(1,1)]=1;
  while(stack.length){
    const [x,y]=stack.at(-1);
    const a=[[2,0],[-2,0],[0,2],[0,-2]].filter(([dx,dy])=>x+dx>0&&x+dx<w-1&&y+dy>0&&y+dy<h-1&&grid[idx(x+dx,y+dy)]===9);
    if(!a.length){stack.pop();continue}
    const [dx,dy]=a[rand(a.length)];
    grid[idx(x+dx/2,y+dy/2)]=rand(10)===0?3:1;
    grid[idx(x+dx,y+dy)]=1;stack.push([x+dx,y+dy]);
  }
  for(let i=0;i<54;i++)grid[idx(1+rand(w-3),1+rand(h-3))]=rand(3)===0?5:1;
  return pack();
}
function plain(){return build('空白草原',6,15,41,15,1).pack()}
const maps=[bay,grove,gulf,maze,plain];
function save(m){
  return JSON.stringify({format:'RipplePath/1',name:m.name,w:m.w,h:m.h,start:m.start,goal:m.goal,grid:Array.from(m.grid)});
}
function load(text){
  if(typeof text!=='string'||text.length>65536)throw new Error('只接受 64 KB 以内的地图文件');
  const a=JSON.parse(text);
  if(!a||a.format!=='RipplePath/1'||a.w!==w||a.h!==h||!Array.isArray(a.grid)||a.grid.length!==w*h||
     a.grid.some(v=>![0,1,3,5,6,9].includes(v)))throw new Error('需要 48 × 30 的涟途地图（格式 1）');
  if(a.start===a.goal||![a.start,a.goal].every(i=>Number.isInteger(i)&&i>=0&&i<w*h&&R.Ripple.walk(a.grid[i])))
    throw new Error('起点和终点必须不同，且位于可通行的地形');
  const name=typeof a.name==='string'?a.name.replace(/[^\p{L}\p{N} _·-]/gu,'').trim().slice(0,16):'';
  return {name:name||'导入地图',w,h,grid:Uint8Array.from(a.grid),start:a.start,goal:a.goal};
}
R.RippleMaps={w,h,maps,load,save};
})(globalThis);
