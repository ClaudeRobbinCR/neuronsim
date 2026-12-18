'use strict';
/* ================================================================
   NeuroSim Engine — pure math (NO DOM). Used by the UI and by tests.
   Exposes globalThis.NeuroSimCore for headless verification.
   ================================================================ */

function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function lerp(a,b,t){ return a+(b-a)*t; }
function fmt(v,d){ if(d===undefined) d=2; var n=+v; return (Object.is(n,-0)?0:n).toFixed(d); }
function fmtS(v,d){ if(d===undefined) d=2; var n=+v; if(n===0) return (0).toFixed(d); return (n>0?'+':'-') + Math.abs(n).toFixed(d); }
function mulberry32(seed){
  var a = seed >>> 0;
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- activations ---------------- */
var ACTIVATIONS = {
  sigmoid: { name:'Sigmoid', short:'σ', color:'#2DD4E4',
    f:function(z){ return 1/(1+Math.exp(-z)); },
    d:function(z){ var s=1/(1+Math.exp(-z)); return s*(1-s); },
    formula:'1 / (1 + e^(−z))', range:'(0, 1)', deriv:'f·(1−f)',
    about:'Squashes any number into 0..1 — smooth "confidence". Saturates at extremes (tiny gradient).',
    best:'Output layer for yes/no probability.',
    watch:'Vanishing gradient when |z| is large.' },
  tanh: { name:'Tanh', short:'tanh', color:'#A78BFA',
    f:function(z){ return Math.tanh(z); },
    d:function(z){ var t=Math.tanh(z); return 1-t*t; },
    formula:'tanh(z)', range:'(−1, 1)', deriv:'1 − f²',
    about:'Like sigmoid but zero-centered (-1..1), so signals can push positive or negative.',
    best:'Hidden layers when centered signals help.',
    watch:'Also saturates for large |z|.' },
  relu: { name:'ReLU', short:'ReLU', color:'#4ADE80',
    f:function(z){ return z>0?z:0; },
    d:function(z){ return z>0?1:0; },
    formula:'max(0, z)', range:'[0, ∞)', deriv:'1 if z>0 else 0',
    about:'Passes positives, blocks negatives. Simple, fast, the modern default.',
    best:'Hidden layers in deep nets.',
    watch:'"Dead ReLU": stuck at 0 gives zero gradient.' },
  leaky: { name:'Leaky ReLU', short:'LReLU', color:'#FBBF24',
    f:function(z){ return z>0?z:0.01*z; },
    d:function(z){ return z>0?1:0.01; },
    formula:'z if z>0 else 0.01·z', range:'(−∞, ∞)', deriv:'1 or 0.01',
    about:'ReLU with a small negative slope so neurons never fully die.',
    best:'When dead ReLUs are a problem.',
    watch:'Slightly more to tune.' },
  linear: { name:'Linear', short:'z', color:'#9AA8C8',
    f:function(z){ return z; },
    d:function(){ return 1; },
    formula:'z', range:'(−∞, ∞)', deriv:'1',
    about:'No bend at all. Stacking linears collapses to one line — no curves possible.',
    best:'Regression output; NOT for hidden layers.',
    watch:'No non-linearity = no power from depth.' },
  step: { name:'Step', short:'step', color:'#FB7185',
    f:function(z){ return z>=0?1:0; },
    d:function(){ return 0; },
    formula:'1 if z≥0 else 0', range:'{0, 1}', deriv:'0 (almost everywhere)',
    about:'The classic on/off threshold. Great for logic, impossible to train by gradient.',
    best:'Logic gates / intuition.',
    watch:'Zero gradient — gradient descent cannot learn it.' }
};
var ACT_KEYS = ['sigmoid','tanh','relu','leaky','linear','step'];

/* ---------------- MLP ---------------- */
function createMLP(sizes, hiddenAct, outAct, rng){
  rng = rng || Math.random;
  var net = { sizes:sizes.slice(), hiddenAct:hiddenAct||'sigmoid', outAct:outAct||'sigmoid', W:[], B:[] };
  for(var l=0;l<sizes.length-1;l++){
    var nIn=sizes[l], nOut=sizes[l+1], scale=Math.sqrt(2/(nIn+nOut)), W=[], B=[];
    for(var j=0;j<nOut;j++){
      var row=[]; for(var i=0;i<nIn;i++) row.push((rng()*2-1)*scale*1.4);
      W.push(row); B.push((rng()*2-1)*0.3);
    }
    net.W.push(W); net.B.push(B);
  }
  return net;
}
function actOfLayer(net,l){ return (l===net.sizes.length-2) ? net.outAct : net.hiddenAct; }
function forward(net,x){
  var acts=[x.slice()], zs=[];
  for(var l=0;l<net.W.length;l++){
    var A=ACTIVATIONS[actOfLayer(net,l)].f, prev=acts[acts.length-1], z=[], a=[];
    for(var j=0;j<net.W[l].length;j++){
      var s=net.B[l][j];
      for(var i=0;i<prev.length;i++) s+=net.W[l][j][i]*prev[i];
      z.push(s); a.push(A(s));
    }
    zs.push(z); acts.push(a);
  }
  return { zs:zs, acts:acts, out:acts[acts.length-1] };
}
function targetFor(net,y){ return net.outAct==='tanh' ? (y*2-1) : y; }
function predictClass(net,x){
  var o=forward(net,x).out[0];
  return o >= (net.outAct==='tanh'?0:0.5) ? 1 : 0;
}
function trainEpoch(net,data,lr){
  var totalLoss=0;
  for(var s=0;s<data.length;s++){
    var x=data[s].x, yv=targetFor(net,data[s].y);
    var fw=forward(net,x), L=net.W.length;
    var out=fw.acts[L][0];
    totalLoss += (out-yv)*(out-yv);
    var deltas=new Array(L);
    deltas[L-1]=[(out-yv)*ACTIVATIONS[net.outAct].d(fw.zs[L-1][0])];
    for(var l=L-2;l>=0;l--){
      var dl=[], act=ACTIVATIONS[actOfLayer(net,l)];
      for(var j=0;j<net.W[l].length;j++){
        var sum=0; for(var k=0;k<net.W[l+1].length;k++) sum+=net.W[l+1][k][j]*deltas[l+1][k];
        dl.push(sum*act.d(fw.zs[l][j]));
      }
      deltas[l]=dl;
    }
    for(var l2=0;l2<L;l2++){
      var prevA=fw.acts[l2];
      for(var j2=0;j2<net.W[l2].length;j2++){
        for(var i2=0;i2<prevA.length;i2++) net.W[l2][j2][i2]-=lr*deltas[l2][j2]*prevA[i2];
        net.B[l2][j2]-=lr*deltas[l2][j2];
      }
    }
  }
  return totalLoss/data.length;
}
function accuracyOf(net,data){
  var ok=0; for(var i=0;i<data.length;i++) if(predictClass(net,data[i].x)===data[i].y) ok++;
  return data.length? ok/data.length : 0;
}
function lossOf(net,data){
  var total=0;
  for(var i=0;i<data.length;i++){
    var out=forward(net,data[i].x).out[0];
    var yv=targetFor(net,data[i].y);
    total+=(out-yv)*(out-yv);
  }
  return data.length? total/data.length : 0;
}
function countParams(net){
  var w=0,b=0; for(var l=0;l<net.W.length;l++){ w+=net.W[l].length*net.W[l][0].length; b+=net.B[l].length; }
  return {weights:w,biases:b,total:w+b};
}
function instantTrain(net,data,epochs,lr){
  var hist=[], loss=0;
  for(var e=1;e<=epochs;e++){ loss=trainEpoch(net,data,lr); if(e%20===0||e===epochs) hist.push(loss); }
  return {epochs:epochs,hist:hist,loss:loss};
}

/* ---------------- perceptron (Rosenblatt) ----------------
   The original learning machine: a step threshold and a simple
   mistake-driven update. No gradients, no calculus.
   ---------------- */
function createPerceptron(nInputs){
  var w=[];
  for(var i=0;i<nInputs;i++) w.push(0);
  return { w:w, b:0 };
}
function perceptronSum(p,x){
  var z=p.b;
  for(var i=0;i<p.w.length;i++) z+=p.w[i]*(x[i]||0);
  return z;
}
function perceptronPredict(p,x){ return perceptronSum(p,x)>=0 ? 1 : 0; }
function perceptronLearnExample(p,x,y,lr,updateBias){
  if(updateBias===undefined) updateBias=true;
  var z=perceptronSum(p,x);
  var pred=z>=0?1:0;
  var err=y-pred;
  if(err!==0){
    for(var i=0;i<p.w.length;i++) p.w[i]+=lr*err*(x[i]||0);
    if(updateBias) p.b+=lr*err;
  }
  return { pred:pred, error:err, updated:err!==0, z:z };
}
function perceptronEpoch(p,data,lr,updateBias){
  var mistakes=0, last=null;
  for(var i=0;i<data.length;i++){
    last=perceptronLearnExample(p,data[i].x,data[i].y,lr,updateBias);
    if(last.updated) mistakes++;
  }
  return { mistakes:mistakes, last:last };
}
function perceptronAccuracy(p,data){
  var ok=0; for(var i=0;i<data.length;i++) if(perceptronPredict(p,data[i].x)===data[i].y) ok++;
  return data.length? ok/data.length : 0;
}
function perceptronTrain(p,data,lr,maxEpochs,updateBias){
  maxEpochs=maxEpochs||100;
  var lastMistakes=0;
  for(var e=1;e<=maxEpochs;e++){
    var r=perceptronEpoch(p,data,lr,updateBias);
    lastMistakes=r.mistakes;
    if(r.mistakes===0) return {epochs:e,mistakes:0,converged:true};
  }
  return {epochs:maxEpochs,mistakes:lastMistakes,converged:false};
}

/* ---------------- datasets ---------------- */
function makeCircleData(seed){
  var rnd=mulberry32(seed===undefined?7:seed);
  var data=[];
  for(var i=0;i<40;i++){
    var ang=(i/40)*Math.PI*2 + rnd()*0.4;
    var inner=i%2===0;
    var r=inner ? 0.12+rnd()*0.10 : 0.34+rnd()*0.10;
    data.push({x:[0.5+Math.cos(ang)*r, 0.5+Math.sin(ang)*r], y:inner?1:0});
  }
  return data;
}

var NeuroSimCore = { ACTIVATIONS:ACTIVATIONS, ACT_KEYS:ACT_KEYS, createMLP:createMLP,
  forward:forward, trainEpoch:trainEpoch, accuracyOf:accuracyOf, lossOf:lossOf, countParams:countParams,
  instantTrain:instantTrain, predictClass:predictClass, mulberry32:mulberry32,
  createPerceptron:createPerceptron, perceptronSum:perceptronSum, perceptronPredict:perceptronPredict,
  perceptronLearnExample:perceptronLearnExample, perceptronEpoch:perceptronEpoch,
  perceptronAccuracy:perceptronAccuracy, perceptronTrain:perceptronTrain,
  makeCircleData:makeCircleData,
  clamp:clamp, lerp:lerp, fmt:fmt, fmtS:fmtS };
globalThis.NeuroSimCore = NeuroSimCore;
