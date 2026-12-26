'use strict';
const os=require('node:os');
const {cases}=require('./holdout.cjs');
require('../src/weights.js');require('../src/core.js');
const maps=cases(),funcs=[Ripple.solve,Ripple.dijkstra],ms=[[],[]];
let guard=0;
function run(i){
  const s=performance.now();
  for(const m of maps){
    const x=funcs[i](m);
    guard+=x.reached+x.times[m.goal];
  }
  return performance.now()-s;
}
for(let i=0;i<4;i++){run(0);run(1)}
for(let j=0;j<15;j++)for(const i of (j%2?[0,1]:[1,0]))ms[i].push(run(i));
console.log(JSON.stringify({runtime:process.version,platform:process.platform,cpu:os.cpus()[0].model,
  maps:maps.length,rounds:15,metric:'median ms per batch of 160 fields, no rendering or backtrace',
  ncaMs:+ms[0].sort((a,b)=>a-b)[7].toFixed(3),dijkstraMs:+ms[1].sort((a,b)=>a-b)[7].toFixed(3),guard},null,2));
