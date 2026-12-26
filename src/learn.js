// CPU-only live experiment. Training is over 1–5 local ticks, not full maps.
// Weights are mutable copies of the untrained snapshot, with a fresh Adam state.
(function(R){
'use strict';
const H=12,W=288,D=301,B=300;
function start(initial,seed=84773){
  const p=new Float64Array([...initial.W,...initial.V,initial.bias]);
  const adam=new Float64Array(D),variance=new Float64Array(D),grad=new Float64Array(D);
  const state=new Float64Array(6*H),dh=new Float64Array(6*H),dz=new Float64Array(5);
  const bits=new Uint8Array(5);
  const frame={W:p.subarray(0,W),V:p.subarray(W,B),bias:p[B],step:0};
  let replay=[],step=0,loss=0,mass=0;
  function random(n){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return Math.floor(seed/4294967296*n);
  }
  function sample(){
    const label=random(3),inputs=[random(6),random(6),random(6),random(6)];
    inputs[random(4)]=0;
    return {label,inputs};
  }
  function trace({label,inputs}){
    const k=1+2*label; // supervision only: 1, 3, or 5
    let margin=Infinity,mask=0;
    dh.fill(0);
    for(let t=0;t<k;t++){
      const u=t*H,v=u+H;
      for(let d=0;d<4;d++)if(inputs[d]===t)mask|=1<<d;
      bits[t]=mask;
      state.fill(0,v,v+H);
      for(let d=0;d<4;d++)if(mask&(1<<d)){
        const a=(label*4+d)*H;
        for(let j=0;j<H;j++)state[v+j]+=p[a+j];
      }
      for(let i=0;i<H;i++){
        const a=(H+i)*H,b=state[u+i];
        for(let j=0;j<H;j++)state[v+j]+=p[a+j]*b;
      }
      let out=p[B];
      for(let i=0;i<H;i++){state[v+i]=Math.tanh(state[v+i]);out+=state[v+i]*p[W+i]}
      const y=+(t===k-1),weight=y+1,score=y?out:-out;
      margin=Math.min(margin,score);
      loss+=weight*Math.log1p(Math.exp(-score));mass+=weight;
      dz[t]=weight*(1/(1+Math.exp(-out))-y);
    }
    for(let t=k-1;t>=0;t--){
      const u=t*H,v=u+H;
      grad[B]+=dz[t];
      for(let j=0;j<H;j++){
        const h=state[v+j];
        grad[W+j]+=dz[t]*h;
        dh[v+j]=(dh[v+j]+dz[t]*p[W+j])*(1-h*h);
      }
      for(let d=0;d<4;d++)if(bits[t]&(1<<d)){
        const a=(label*4+d)*H;
        for(let j=0;j<H;j++)grad[a+j]+=dh[v+j];
      }
      for(let i=0;i<H;i++){
        const a=(H+i)*H;
        for(let j=0;j<H;j++){
          grad[a+j]+=state[u+i]*dh[v+j];
          dh[u+i]+=p[a+j]*dh[v+j];
        }
      }
    }
    return margin;
  }
  function optimize(){
    grad.fill(0);loss=0;mass=0;
    for(const row of replay)trace(row);
    const recent=[];
    for(let b=0;b<96;b++){
      const row=sample();row.margin=trace(row);recent.push(row);
    }
    replay=recent.sort((a,b)=>a.margin-b.margin).slice(0,24);
    step++;
    const lr=.012*(1-.36*step/240),r=1-Math.pow(.9,step),s=1-Math.pow(.999,step);
    for(let j=0;j<D;j++){
      const g=grad[j]/mass;
      adam[j]=.9*adam[j]+.1*g;variance[j]=.999*variance[j]+.001*g*g;
      p[j]-=lr*(adam[j]/r)/(Math.sqrt(variance[j]/s)+1e-8);
    }
    frame.step=step;frame.bias=p[B];
    return loss/mass;
  }
  return {frame,optimize};
}
function assess(frame){
  const net=R.Ripple.network(frame),m=new Float64Array(H),tmp=new Float64Array(H);
  let success=0;
  for(const k of [1,3,5]){
    for(let z=0;z<(k+1)**4;z++){
      let a=z;
      const ticks=[0,0,0,0];
      for(let d=0;d<4;d++){ticks[d]=a%(k+1);a=Math.floor(a/(k+1))}
      if(!ticks.includes(0))continue;
      let bits=0;m.fill(0);
      for(let t=0;t<k;t++){
        for(let d=0;d<4;d++)if(ticks[d]===t)bits|=1<<d;
        if(R.Ripple.tick(net,k,bits,m,0,tmp,false)>=0){success+=+(t===k-1);break}
      }
    }
  }
  return success;
}
R.RippleLearning={start,assess};
})(globalThis);
