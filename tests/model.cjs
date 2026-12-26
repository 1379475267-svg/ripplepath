'use strict';
const assert=require('node:assert/strict');
for(const file of ['weights','core','learn','maps'])require('../src/'+file+'.js');
const {start,assess}=RippleLearning,{frames}=RippleWeights;
const {maps,save,load}=RippleMaps;
const {cases,reference}=require('./holdout.cjs');
const {solve,trace,dijkstra}=Ripple;
function train(){
  const t=start(frames[0]);
  for(let i=0;i<240;i++){
    assert(Number.isFinite(t.optimize()));
    assert(t.frame.bias<0);
  }
  return t.frame;
}
assert.equal(RippleWeights.params,301);
const live=train();
assert.deepEqual(live,train());
assert.equal(assess(live),861);
assert.equal(frames[0].step,0);
for(const f of frames)assert.equal(assess(f)+f.failures,861);
for(const m of cases()){
  const d=reference(m),a=solve(m,{frame:live}).times;
  for(let i=0;i<a.length;i++)assert.equal(a[i],Number.isFinite(d[i])?d[i]:-1);
}
for(const f of maps){
  const m=f(),txt=save(m);
  assert.deepEqual(load(txt),m);
  assert.equal(save(f()),txt);
  assert.deepEqual(solve(m).times,dijkstra(m).times);
}
const map=maps[0]();
assert.equal(trace(map,solve(map).times).weight,61);
assert.equal(trace(map,solve(map,{rate:.72}).times).weight,65);
assert.equal(trace(map,solve(map,{frame:frames[0]}).times),null);
const str=save(map);
for(const patch of [{goal:map.start},{goal:-1},{grid:[]},{h:31},{start:'1'},{start:2.25},
    {grid:Array(1440).fill(7)},{grid:Array(1440).fill(9)},{format:'not-a-map'}]){
  assert.throws(()=>load(JSON.stringify({...JSON.parse(str),...patch})));
}
assert.throws(()=>load(' '.repeat(65537)));
assert.throws(()=>load('{not valid'));
const b=maps[2]();
assert.equal(trace(b,solve(b).times),null);
b.grid.fill(6,15*48+22,15*48+25);
assert.equal(trace(b,solve(b).times).weight,dijkstra(b).times[b.goal]);
for(const g of [1,3,5,6,9,0]){
  const line={grid:Uint8Array.of(1,g,1),start:0,goal:2,w:3,h:1};
  assert.equal(solve(line).times[2],({0:-1,1:2,3:4,5:6,6:2,9:-1})[g]);
}
// Single long corridor, no wrap-around, ticks well beyond the visual examples.
const corridor={w:1,h:1500,grid:new Uint8Array(1500).fill(5),start:0,goal:1499};
assert.equal(solve(corridor).times[1499],7495);
const noWrap={w:2,h:2,grid:Uint8Array.of(0,1,1,0),start:1,goal:2};
assert.equal(solve(noWrap).times[2],-1);
console.log('PASS: live training on 160 maps, 861 histories, all checkpoints, map IO, bridge, walls, weights and long corridor.');
