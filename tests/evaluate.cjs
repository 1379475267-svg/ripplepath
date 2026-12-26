'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {cases,reference}=require('./holdout.cjs');
require('../src/weights.js');
require('../src/core.js');
const {solve,trace,inspect,dijkstra,network,tick}=Ripple;
const frames=RippleWeights.frames;
const examples=cases(),gold=examples.map(reference);
const price=[Infinity,1,Infinity,3,Infinity,5,1,Infinity,Infinity,Infinity];

function local(frame){
  const networkData=network(frame),tmp=new Float64Array(12),m=new Float64Array(12);
  let total=0,failures=0;
  for(const k of [1,3,5]){
    for(let v=0;v<(k+1)**4;v++){
      let q=v,delays=[];
      for(let d=0;d<4;d++){delays.push(q%(k+1));q=Math.floor(q/(k+1))}
      if(!delays.includes(0))continue;
      total++;m.fill(0);
      let first=0;
      for(let t=1;t<=k;t++){
        let bits=0;
        for(let d=0;d<4;d++)if(delays[d]<t)bits|=1<<d;
        if(tick(networkData,k,bits,m,0,tmp,false)>=0){first=t;break}
      }
      if(first!==k)failures++;
    }
  }
  assert.equal(total,861);
  assert.equal(failures,frame.failures);
  assert(frame.bias<0);
  return failures;
}
function validate(map,out,r) {
  const {grid,w,start,goal}=map;
  assert.equal(r.path[0],start);assert.equal(r.path.at(-1),goal);
  let c=0;
  for(let i=1;i<r.path.length;i++){
    const a=r.path[i-1],b=r.path[i];
    assert.equal(Math.abs((a%w)-(b%w))+Math.abs(Math.floor(a/w)-Math.floor(b/w)),1);
    assert(out.times[a]<out.times[b]);
    c+=price[grid[b]];
  }
  assert(Number.isFinite(c));assert.equal(c,r.weight);
}
function stats(){
  return {maps:0,reachable:0,paths:0,optimal:0,disconnected:0,falseRoutes:0,fieldsExact:0,
          passableCells:0,cellErrors:0,stalled:0,sumExcess:0,worstExcess:0};
}
function score(opts,verify=false){
  let results={all:stats()};
  for(let k=0;k<examples.length;k++){
    const m=examples[k],g=gold[k],out=solve(m,opts),r=trace(m,out.times),truth=g[m.goal];
    const connected=Number.isFinite(truth);
    let errors=0,passable=0;
    if(r)validate(m,out,r);
    const base=verify?dijkstra(m).times:null;
    for(let i=0;i<g.length;i++){
      const value=Number.isFinite(g[i])?g[i]:-1;
      if(verify)assert.equal(base[i],value);
      if(Number.isFinite(price[m.grid[i]])){
        passable++;
        if(out.times[i]!==value)errors++;
      }else assert.equal(out.times[i],-1);
    }
    if(r){
      const diary=inspect(m,out.times,m.goal,opts);
      assert.equal(diary.at(-1).t,out.times[m.goal]);assert(diary.at(-1).logit>=0);
      assert(diary.slice(0,-1).every(d=>d.skip||d.logit<0));
    }
    for(const s of [results.all,results[m.group]??=stats()]){
      s.maps++;s.stalled+=+out.stalled;s.fieldsExact+=+(errors===0);
      s.passableCells+=passable;s.cellErrors+=errors;
      if(connected){
        s.reachable++;
        if(r){
          s.paths++;if(r.weight===truth)s.optimal++;
          const over=r.weight-truth;
          assert(over>=0);s.sumExcess+=over;s.worstExcess=Math.max(s.worstExcess,over);
        }
      }else{
        s.disconnected++;
        if(r)s.falseRoutes++;
      }
    }
  }
  return results;
}
const traces=frames.map(f=>({step:f.step,failures:local(f)}));
const normal=score({},true);
const configs={'untrained':{frame:frames[0]},'step30':{frame:frames[3]},'step60':{frame:frames[4]},
               'memoryOff':{noMemory:true},'async72':{rate:0.72,seed:731}};
const all={'trained':normal.all};
for(const [name,opt] of Object.entries(configs))all[name]=score(opt).all;
console.table(Object.entries(all).map(([name,s])=>({name,paths:s.paths,optimal:s.optimal,invalid:s.falseRoutes,
              fields:s.fieldsExact,stalled:s.stalled,over:s.sumExcess})));
console.log(normal.all);
const result={dataset:'RIPL-v1',seed:4721,steps:frames.at(-1).step,parameters:RippleWeights.params,
              traces,byGroup:normal,experiments:all};
assert.equal(normal.all.maps,160);assert.equal(normal.all.reachable,137);
assert.equal(normal.all.optimal,137);assert.equal(normal.all.falseRoutes,0);
assert.equal(normal.all.fieldsExact,normal.all.maps);
const file=path.join(__dirname,'../docs/evaluation.json');
if(process.argv.includes('--write'))fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(result,JSON.parse(fs.readFileSync(file,'utf8')));
console.log('PASS: local histories, holdout, route validity, independent costs, ablations.');
