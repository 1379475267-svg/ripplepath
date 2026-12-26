// RippleCell — all neural computation is local. The reference solver below is separate.
(function(R){
'use strict';
const H=12, TYPES={1:0,6:0,3:1,5:2};
const walk=v=>v===1||v===3||v===5||v===6;
const cost=v=>v===6?1:walk(v)?v:Infinity;
function neighbors(i,w,n,fn){
  if(i>=w)fn(i-w);
  if(i%w!==w-1)fn(i+1);
  if(i<n-w)fn(i+w);
  if(i%w)fn(i-1);
}
function network(frame){
  // Cache the 3 * 16 possible sums of input rows. No transition/output table.
  const W = new Float64Array(frame.W), V = new Float64Array(frame.V);
  const port = new Float64Array(3*16*H);
  for(let t=0;t<3;t++)for(let mask=0;mask<16;mask++)
    for(let d=0;d<4;d++)if(mask&(1<<d))for(let j=0;j<H;j++)
      port[(t*16+mask)*H+j]+=W[(t*4+d)*H+j];
  return {W,V,bias:frame.bias,port};
}
function tick(net,terrain,bits,mem,off,tmp,noMemory){
  const k=(TYPES[terrain]*16+bits)*H, {W,V,bias,port}=net;
  for(let j=0;j<H;j++)tmp[j]=port[k+j];
  if(!noMemory)for(let q=0;q<H;q++){
    const a=mem[off+q]; if(a===0)continue;
    const base=(12+q)*H;
    for(let j=0;j<H;j++)tmp[j]+=a*W[base+j];
  }
  let logit=bias;
  for(let j=0;j<H;j++){
    const v=Math.tanh(tmp[j]);mem[off+j]=v;
    logit+=v*V[j];
  }
  return logit;
}
function seen(a,t){return a>=0 && a<t}
function ports(i,w,n,times,t){
  return ((i>=w && seen(times[i-w],t))?1:0)
    |((i%w<w-1 && seen(times[i+1],t))?2:0)
    |((i<n-w && seen(times[i+w],t))?4:0)
    |((i%w && seen(times[i-1],t))?8:0);
}
function fire(i,t,seed,rate){
  if(rate>=1)return true;
  let x=Math.imul(i+1,0x9e3779b1)^Math.imul(t,0xcc9e2d51)^seed;
  x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);
  return ((x^(x>>>15))>>>0)<rate*4294967296;
}
function solve(map,options={}){
  const {grid,w,h,start}=map, n=w*h;
  const {frame=R.RippleWeights.frames.at(-1),rate=1,seed=731,noMemory=false}=options;
  const net=network(frame), times=new Int32Array(n).fill(-1);
  const tmp=new Float64Array(H),mem=new Float64Array(n*H);
  const awake=new Uint8Array(n), cells=new Int32Array(n), now=new Int32Array(n);
  let size=0,reached=1,steps=0,idle=0,updates=0,last=0;
  const wake=i=>{
    if(!awake[i] && walk(grid[i])) {awake[i]=1;cells[size++]=i}
  };
  times[start]=0;awake[start]=1;neighbors(start,w,n,wake);
  // Before the first pulse x=h=0, tanh(0)=0 and readout bias <0. Skip these
  // exact fixed points. Latched cells transmit forever; never mutate within a tick.
  if(!(net.bias<0))throw new Error('Non-quiescent readout');
  while(size && idle<48 && steps<32*n+64){
    steps++;
    let born=0,rest=0;
    for(let p=0;p<size;p++){
      const i=cells[p];
      if(fire(i,steps,seed,rate)){
        const z=tick(net,grid[i],ports(i,w,n,times,steps),mem,i*H,tmp,noMemory);
        updates++;
        if(z>=0){now[born++]=i;continue}
      }
      cells[rest++]=i;
    }
    size=rest;
    if(!born){idle++;continue}
    last=steps;idle=0;reached+=born;
    for(let k=0;k<born;k++)times[now[k]]=steps;
    for(let k=0;k<born;k++)neighbors(now[k],w,n,wake);
  }
  return {times,last,reached,updates,steps,stalled:size>0};
}
function inspect(map,times,i,options={}){
  const {frame=R.RippleWeights.frames.at(-1),rate=1,seed=731,noMemory=false}=options;
  const {grid,w,start}=map,n=grid.length;
  if(!walk(grid[i])||i===start)return [];
  let first=Infinity;
  neighbors(i,w,n,j=>{if(times[j]>=0)first=Math.min(first,times[j]+1)});
  if(first===Infinity)return [];
  const net=network(frame),mem=new Float64Array(H),tmp=new Float64Array(H),rows=[];
  const stop=times[i]<0?Math.min(options.steps??first+47,first+47):times[i];
  for(let t=first;t<=stop;t++){
    const mask=ports(i,w,n,times,t),skip=!fire(i,t,seed,rate);
    const logit=skip?null:tick(net,grid[i],mask,mem,0,tmp,noMemory);
    rows.push({t,mask,skip,logit,state:[...mem]});
  }
  return rows;
}
// A strictly decreasing chain of first-arrival times. No graph search and no
// cost correction here, even for an immature or deliberately perturbed network.
function trace(map,times){
  const {w,grid,start,goal}=map;
  if(times[goal]<0)return null;
  const path=[goal];let i=goal,dir=0,weight=0;
  while(i!==start){
    let next=-1,low=times[i];
    neighbors(i,w,grid.length,j=>{
      const v=times[j];
      if(v>=0 && (v<low || (next!==-1 && v===low && j-i===dir))){low=v;next=j}
    });
    if(next===-1)return null;
    weight+=cost(grid[i]);dir=next-i;i=next;path.push(i);
  }
  return {path:path.reverse(),weight};
}
// Uniform-cost verification for positive integer edge costs, bucket priority queue.
// Called explicitly by the comparison view; never used by solve or its readout.
function dijkstra(map){
  const {grid,w,start}=map, n=grid.length;
  const times=new Int32Array(n).fill(-1),buckets=[[start]];
  times[start]=0;
  let last=0,reached=0;
  for(let d=0;d<buckets.length;d++){
    if(!buckets[d])continue;
    for(const i of buckets[d]){
      if(times[i]!==d)continue;
      last=d;reached++;
      neighbors(i,w,n,j=>{
        const x=d+cost(grid[j]);
        if(Number.isFinite(x) && (times[j]<0||times[j]>x)){
          times[j]=x;(buckets[x]??=[]).push(j);
        }
      });
    }
  }
  return {times,last,reached};
}
R.Ripple={walk,cost,neighbors,network,tick,solve,inspect,trace,dijkstra,fire};
})(globalThis);
