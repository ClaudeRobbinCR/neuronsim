'use strict';
/* ================================================================
   NeuroSim — Workspace + Modular Missions
   Depends on engine.js (window.NeuroSimCore).
   ================================================================ */
(function(){
  var C = window.NeuroSimCore;
  if(!C){
    document.body.innerHTML = '<p style="padding:24px;font-family:Segoe UI,sans-serif;color:#EDF1FA">NeuroSim could not load its math engine (engine.js).</p>';
    return;
  }
  var A = C.ACTIVATIONS;
  var ACT_KEYS = C.ACT_KEYS;
  var clamp = C.clamp, fmt = C.fmt, fmtS = C.fmtS;
  var MODES = ['neuron','perceptron','network','activations','learn'];

  /* ---------------- DOM helpers ---------------- */
  function $(id){ return document.getElementById(id); }
  function q(sel,root){ return (root||document).querySelector(sel); }
  function qa(sel,root){ return Array.from((root||document).querySelectorAll(sel)); }
  function on(el,ev,fn){ if(el) el.addEventListener(ev,fn); }
  function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function prefersReducedMotion(){
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ---------------- HiDPI canvas ---------------- */
  function setupCanvas(canvas, cssH){
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    var w = Math.max(300, Math.floor(rect.width));
    var h = cssH || Math.floor(rect.height) || 260;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.height = h + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    return {ctx:ctx, w:w, h:h, dpr:dpr};
  }

  /* ---------------- STATE ---------------- */
  var state = {
    mode: 'neuron',
    neuron: { x:[0.8,0.4,0.2], w:[1.2,0.7,-0.5], b:-0.3, act:'sigmoid' },
    neuronPreset: 'custom',
    pulse: 0,
    // activations view
    actView: { selected:['sigmoid','relu','tanh','step'], z:1.0, showDeriv:false },
    // perceptron
    perceptron: {
      preset:'and',
      data:[],
      w:[0,0], b:0,
      lr:0.1,
      epoch:0,
      mistakes:0,
      history:[],
      index:0,
      last:null,
      useBias:true
    },
    percTraining:false,
    percTimer:null,
    // network
    net: null,
    netPreset: 'xor',
    netData: [],
    netEpoch: 0,
    netLoss: null,
    netLossHist: [],
    netPretrained: false,
    netTraining: false,
    netTimer: null,
    lr: 0.30,
    netSpeed: 8,
    // missions
    activeMission: null,
    done: {}
  };

  function saveDone(){ try{ localStorage.setItem('neurosim_done', JSON.stringify(state.done)); }catch(e){} }
  function loadDone(){ try{ var d=JSON.parse(localStorage.getItem('neurosim_done')||'{}'); if(d&&typeof d==='object') state.done=d; }catch(e){} }

  /* ---------------- DATASETS ---------------- */
  function percDatasets(){
    return {
      and: {
        short:'AND',
        data:[{x:[0,0],y:0},{x:[1,0],y:0},{x:[0,1],y:0},{x:[1,1],y:1}],
        note:'AND is 1 only when both inputs are 1. One straight line separates it, so the perceptron can learn it.'
      },
      or: {
        short:'OR',
        data:[{x:[0,0],y:0},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:1}],
        note:'OR is 1 when at least one input is 1. Also linearly separable — the perceptron can learn it.'
      },
      nand: {
        short:'NAND',
        data:[{x:[0,0],y:1},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:0}],
        note:'NAND is the inverse of AND. It is linearly separable too.'
      },
      xor: {
        short:'XOR',
        data:[{x:[0,0],y:0},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:0}],
        note:'XOR is 1 when the inputs differ. The classes sit on opposite corners, so no straight line can split them — the perceptron will never converge.'
      }
    };
  }

  function netDatasets(){
    var xor = [{x:[0,0],y:0},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:0}];
    var and = [{x:[0,0],y:0},{x:[1,0],y:0},{x:[0,1],y:0},{x:[1,1],y:1}];
    var or  = [{x:[0,0],y:0},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:1}];
    return {
      and: {data:and, sizes:[2,1], out:'sigmoid', note:'AND is linearly separable — one neuron can learn it.'},
      or:  {data:or,  sizes:[2,1], out:'sigmoid', note:'OR is linearly separable — one neuron can learn it.'},
      xor: {data:xor, sizes:[2,3,1], out:'sigmoid', note:'XOR needs a hidden layer. Press Train to watch the boundary bend.'},
      xor_fail: {data:xor, sizes:[2,1], out:'sigmoid', note:'A 2→1 network draws one straight line: it cannot separate XOR.'},
      circle: {data:C.makeCircleData(7), sizes:[2,6,1], out:'sigmoid', note:'A ring around a cluster: no straight line separates it, but a hidden layer can.'},
      deep: {data:xor, sizes:[2,3,2,1], out:'sigmoid', note:'Two hidden layers — more ways to bend the space.'}
    };
  }
  function netSeed(name){
    return {xor:42, xor_fail:7, and:1, or:2, circle:42, deep:77}[name] || 5;
  }

  /* ---------------- GLOSSARY ---------------- */
  var GLOSSARY = [
    {term:'Input (x)', def:'A number fed into a neuron. In the logic gates here, an input is 0 or 1.'},
    {term:'Weight (w)', def:'How strongly an input affects the neuron. Positive pushes the output up; negative pulls it down.'},
    {term:'Bias (b)', def:'A constant added before the activation. It shifts the threshold — the line moves away from the origin.'},
    {term:'Pre-activation (z)', def:'The weighted sum before the bend: z = Σwᵢxᵢ + b.'},
    {term:'Activation function', def:'The bend applied to z, written f(z). Sigmoid squashes to 0..1; ReLU keeps positives and zeros negatives.'},
    {term:'Threshold', def:'The point where a step function flips from 0 to 1. For a perceptron, z ≥ 0 predicts 1.'},
    {term:'Perceptron', def:'A neuron with a step threshold and a mistake-driven learning rule. It learns linearly separable data.'},
    {term:'Dense layer', def:'A layer where every neuron connects to every neuron in the next layer.'},
    {term:'Hidden layer', def:'A layer between input and output. It learns intermediate features that a single line cannot represent.'},
    {term:'Parameter', def:'A number the training process can change: every weight and bias.'},
    {term:'Loss', def:'A number measuring how wrong the outputs are. Lower is better; training tries to reduce it.'},
    {term:'Gradient descent', def:'An optimization step that moves each weight in the direction that lowers the loss.'},
    {term:'Backpropagation', def:'The chain rule applied backwards through the layers to find each weight’s share of the error.'},
    {term:'Epoch', def:'One full pass over the training examples. Training usually takes many epochs.'},
    {term:'Learning rate (η)', def:'How far each update moves the parameters. Too small = slow; too large = overshoot.'},
    {term:'Linearly separable', def:'Data that one straight line (or plane) can split into classes. AND and OR are; XOR and Circle are not.'},
    {term:'Step function', def:'Outputs 1 when z ≥ 0 and 0 otherwise. It has zero slope everywhere, so gradient descent cannot train it.'},
    {term:'Sigmoid', def:'A smooth S-shaped activation that squashes any number into (0, 1).'},
    {term:'Derivative (f′)', def:'The slope of the activation at z. It tells backpropagation how much a small nudge changes the output.'},
    {term:'Overfitting', def:'When a network memorizes the training examples instead of learning the pattern. Not visible in these tiny datasets yet.'}
  ];

  /* ---------------- MISSIONS (modular) ---------------- */
  var MISSIONS = [
    {
      id:'m_fire', group:'Foundations', mode:'neuron', title:'Wake the neuron',
      desc:'Make the output go above 0.80.',
      goal:'Adjust inputs, weights, or bias until the output a is greater than 0.80.',
      hint:'Try raising an input and its weight, or increase the bias. Positive weight + positive input = push up.',
      check:function(s){ return s.neuron.a > 0.80; },
      progress:function(s){ return clamp(s.neuron.a/0.80,0,1); },
      statusText:function(s){ return 'output a = '+fmt(s.neuron.a,3)+' / 0.80'; }
    },
    {
      id:'m_negative', group:'Foundations', mode:'neuron', title:'Flip the sign',
      desc:'Use a negative weight to suppress the output.',
      goal:'Make output a below 0.20 while at least one input is above 0.5.',
      hint:'Set a weight to a negative value. A negative weight means "the more this input is on, the LESS the neuron fires."',
      check:function(s){ return s.neuron.a < 0.20 && s.neuron.x.some(function(v){return v>0.5;}); },
      progress:function(s){ return s.neuron.a < 0.20 && s.neuron.x.some(function(v){return v>0.5;}) ? 1 : clamp((0.8 - s.neuron.a)/0.6,0,1) * 0.9; },
      statusText:function(s){ return 'output a = '+fmt(s.neuron.a,3)+' (need < 0.20)'; }
    },
    {
      id:'m_and', group:'Logic gates', mode:'neuron', title:'Build an AND gate',
      desc:'Fire only when BOTH inputs are strong.',
      goal:'With x1=1, x2=1 the output should be high; with one input alone it should be low. Use the AND preset or tune manually.',
      hint:'AND needs BOTH signals. Set weights positive and bias negative enough that one input alone is not enough. Try the AND preset.',
      check:function(s){
        var n=s.neuron, act=A[n.act].f;
        function out(x1,x2){ return act(n.w[0]*x1+n.w[1]*x2+n.b); }
        return out(1,1) > 0.7 && out(1,0) < 0.35 && out(0,1) < 0.35 && out(0,0) < 0.2;
      },
      progress:function(s){
        var n=s.neuron, act=A[n.act].f;
        function out(x1,x2){ return act(n.w[0]*x1+n.w[1]*x2+n.b); }
        var score=(out(1,1)>0.7?1:out(1,1)/0.7)*0.4 + (out(1,0)<0.35?1:(1-out(1,0)))*0.2 + (out(0,1)<0.35?1:(1-out(0,1)))*0.2 + (out(0,0)<0.2?1:(1-out(0,0)))*0.2;
        return clamp(score,0,1);
      },
      statusText:function(s){
        var n=s.neuron, act=A[n.act].f;
        function out(x1,x2){ return act(n.w[0]*x1+n.w[1]*x2+n.b); }
        return '1,1→'+fmt(out(1,1),2)+'  ·  1,0→'+fmt(out(1,0),2)+'  ·  0,1→'+fmt(out(0,1),2);
      }
    },
    {
      id:'m_relu', group:'Activations', mode:'activations', title:'Feel the bend',
      desc:'Explore activations and find where ReLU goes flat.',
      goal:'On the Activations workspace, move z below −0.5 and observe: ReLU outputs 0 (flat), while sigmoid still gives a smooth value.',
      hint:'Drag on the plot or the z slider to the left past 0. Notice ReLU is exactly 0 for any negative z — that is the "dead" zone.',
      check:function(s){ return s.actView.z < -0.5 && A.relu.f(s.actView.z)===0; },
      progress:function(s){ return s.actView.z < 0 ? clamp((-s.actView.z)/0.5,0,1) : 0; },
      statusText:function(s){ return 'z = '+fmt(s.actView.z,2)+'  ·  ReLU(z) = '+fmt(A.relu.f(s.actView.z),2); }
    },
    {
      id:'m_perc_and', group:'Perceptron', mode:'perceptron', title:'Train a perceptron',
      desc:'Teach the AND dataset until an epoch has 0 mistakes.',
      goal:'On the Perceptron workspace, use the AND dataset and train until one full epoch finishes with zero mistakes.',
      hint:'Press Train, or step through examples yourself. Every mistake nudges the weights and bias. When an epoch has 0 mistakes, the line separates AND.',
      setup:function(){
        state.perceptron.useBias = true;
        loadPercPreset('and');
      },
      check:function(s){
        var p=s.perceptron;
        return p.preset==='and' && p.history.some(function(h){ return h.mistakes===0; });
      },
      progress:function(s){
        var p=s.perceptron;
        if(p.preset!=='and') return 0;
        if(p.history.some(function(h){ return h.mistakes===0; })) return 1;
        return clamp(p.epoch/10,0,0.9);
      },
      statusText:function(s){
        var p=s.perceptron;
        if(p.preset!=='and') return 'load the AND dataset';
        var hit=null;
        for(var i=0;i<p.history.length;i++){ if(p.history[i].mistakes===0){ hit=p.history[i]; break; } }
        if(hit) return 'solved at epoch '+hit.epoch;
        return 'epoch '+p.epoch+' · '+p.mistakes+' mistake'+(p.mistakes===1?'':'s')+' this epoch';
      }
    },
    {
      id:'m_perc_nobias', group:'Perceptron', mode:'perceptron', title:'Bias is not optional',
      desc:'See why the threshold shift matters.',
      goal:'On AND with "update bias" unchecked, run at least 10 epochs. Accuracy stays below 100% — no line through the origin can separate AND.',
      hint:'Press "Set up workspace" (or uncheck update bias and reset weights), then Train. Watch the mistakes never reach zero. Turn bias back on to fix it.',
      setup:function(){
        state.perceptron.useBias = false;
        loadPercPreset('and');
      },
      check:function(s){
        var p=s.perceptron;
        return p.preset==='and' && !p.useBias && p.epoch>=10 && C.perceptronAccuracy(p,p.data)<1;
      },
      progress:function(s){
        var p=s.perceptron;
        if(p.preset!=='and' || p.useBias) return 0;
        return clamp(p.epoch/10,0,1);
      },
      statusText:function(s){
        var p=s.perceptron;
        if(p.preset!=='and') return 'load the AND dataset';
        if(p.useBias) return 'bias is ON — uncheck update bias';
        return 'epoch '+p.epoch+' / 10 · acc '+Math.round(C.perceptronAccuracy(p,p.data)*100)+'%';
      }
    },
    {
      id:'m_perc_xor', group:'Perceptron', mode:'perceptron', title:'The perceptron’s wall',
      desc:'Watch a single perceptron fail on XOR.',
      goal:'Run the XOR dataset for at least 12 epochs. The perceptron keeps updating but never separates the classes.',
      hint:'XOR puts class 1 on the diagonals. No straight line can split them, so the perceptron cycles forever — this is why hidden layers exist.',
      setup:function(){
        state.perceptron.useBias = true;
        loadPercPreset('xor');
      },
      check:function(s){
        var p=s.perceptron;
        return p.preset==='xor' && p.epoch>=12 && C.perceptronAccuracy(p,p.data)<1;
      },
      progress:function(s){
        var p=s.perceptron;
        return p.preset==='xor' ? clamp(p.epoch/12,0,1) : 0;
      },
      statusText:function(s){
        var p=s.perceptron;
        if(p.preset!=='xor') return 'load the XOR dataset';
        return 'epoch '+p.epoch+' / 12 · acc '+Math.round(C.perceptronAccuracy(p,p.data)*100)+'%';
      }
    },
    {
      id:'m_xor_fail', group:'Networks', mode:'network', title:'The XOR wall',
      desc:'See why a single-layer network cannot learn XOR.',
      goal:'Use "XOR (no hidden) fails" and train for at least 80 epochs. Accuracy stays below 100% — one line cannot separate XOR.',
      hint:'Press "Set up workspace" or pick the preset, then Train. Watch the boundary: a single straight cut cannot solve the diagonal XOR pattern.',
      setup:function(){ loadNetPreset('xor_fail'); },
      check:function(s){ return s.netPreset==='xor_fail' && s.netEpoch>=80 && C.accuracyOf(s.net, s.netData) <= 0.75; },
      progress:function(s){ return s.netPreset==='xor_fail' ? clamp(s.netEpoch/80,0,1) : 0; },
      statusText:function(s){
        if(!s.net) return '—';
        if(s.netPreset!=='xor_fail') return 'pick the "XOR (no hidden) fails" preset';
        return 'epoch '+s.netEpoch+' / 80 · acc '+Math.round(C.accuracyOf(s.net,s.netData)*100)+'%';
      }
    },
    {
      id:'m_xor_solve', group:'Networks', mode:'network', title:'Hidden layer = superpower',
      desc:'Solve XOR by giving the network a hidden layer.',
      goal:'Use the XOR (solved) preset (or build a 2-2-1 net) and press Train until accuracy reaches 100% after at least 10 epochs.',
      hint:'The hidden layer bends the space first. Press "Set up workspace" then Train; watch the loss fall and the boundary curve.',
      setup:function(){ loadNetPreset('xor'); },
      check:function(s){
        return !!(s.net && s.net.sizes.length>=3 && !s.netPretrained && s.netEpoch>10 && C.accuracyOf(s.net,s.netData)===1);
      },
      progress:function(s){
        if(!s.net || s.netPretrained) return 0;
        return C.accuracyOf(s.net,s.netData) * clamp(s.netEpoch/10,0,0.99);
      },
      statusText:function(s){
        if(!s.net) return '—';
        if(s.netPretrained) return 'pretrained — press Train to watch it learn';
        return 'epoch '+s.netEpoch+' · acc '+Math.round(C.accuracyOf(s.net,s.netData)*100)+'%';
      }
    },
    {
      id:'m_circle', group:'Networks', mode:'network', title:'Beyond XOR: the ring',
      desc:'A hidden layer learns a shape that no line can draw.',
      goal:'Use the Circle (needs hidden) preset and train until accuracy reaches 100%.',
      hint:'The class-1 points sit inside a ring of class-0 points. One line cannot wrap around a cluster — give the network a hidden layer and let it bend.',
      setup:function(){ loadNetPreset('circle'); },
      check:function(s){
        return !!(s.net && s.netPreset==='circle' && !s.netPretrained && s.netEpoch>20 && C.accuracyOf(s.net,s.netData)===1);
      },
      progress:function(s){
        if(!s.net || s.netPreset!=='circle' || s.netPretrained) return 0;
        return C.accuracyOf(s.net,s.netData) * clamp(s.netEpoch/20,0,1);
      },
      statusText:function(s){
        if(!s.net) return '—';
        if(s.netPreset!=='circle') return 'pick the "Circle (needs hidden)" preset';
        return 'epoch '+s.netEpoch+' · acc '+Math.round(C.accuracyOf(s.net,s.netData)*100)+'%';
      }
    }
  ];

  function getMission(id){ return MISSIONS.find(function(m){ return m.id===id; }); }
  function getModeMission(mode){
    var list = MISSIONS.filter(function(m){ return m.mode===mode; });
    for(var i=0;i<list.length;i++) if(!state.done[list[i].id]) return list[i];
    return null;
  }
  function nextIncompleteMission(afterId){
    var start = 0;
    if(afterId){
      var idx = MISSIONS.findIndex(function(m){ return m.id===afterId; });
      start = idx >= 0 ? idx+1 : 0;
    }
    for(var i=start;i<MISSIONS.length;i++) if(!state.done[MISSIONS[i].id]) return MISSIONS[i];
    for(var j=0;j<start;j++) if(!state.done[MISSIONS[j].id]) return MISSIONS[j];
    return null;
  }

  /* ---------------- MODE SWITCHING ---------------- */
  function applyMissionTexts(m){
    if(m){
      $('hintText').textContent = m.hint;
      $('msTitle').textContent = m.title;
      $('msGoal').textContent = m.goal;
    } else {
      $('hintText').textContent = 'Free explore: open any workspace and change values. Pick a mission on the left when you want a goal.';
      $('msTitle').textContent = 'Free exploration';
      $('msGoal').textContent = 'No mission selected. Try changing values, or press Reset to clear progress and start fresh.';
    }
  }

  function setMode(mode, keepMission){
    if(MODES.indexOf(mode)<0) mode='neuron';
    stopAllTraining();
    state.mode = mode;
    qa('.mode-tab').forEach(function(b){
      var active = b.dataset.mode===mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    qa('.mode-view').forEach(function(v){ v.classList.toggle('active', v.id === 'mode-'+mode); });
    if(!keepMission){
      var active = getMission(state.activeMission);
      if(!active || active.mode!==mode){
        var pick = getModeMission(mode);
        state.activeMission = pick ? pick.id : null;
        applyMissionTexts(pick);
      }
    }
    renderMissions();
    renderAll();
  }

  function selectMission(id){
    var m=getMission(id);
    if(!m) return;
    state.activeMission = id;
    applyMissionTexts(m);
    setMode(m.mode, true);
    renderMissions();
    evaluateMissions();
  }

  /* ---------------- MISSION UI ---------------- */
  function renderMissions(){
    var list=$('missionList'); if(!list) return;
    list.innerHTML='';
    var lastGroup=null;
    MISSIONS.forEach(function(m){
      if(m.group !== lastGroup){
        lastGroup = m.group;
        var label=document.createElement('div');
        label.className='mission-group-label';
        label.textContent=m.group;
        list.appendChild(label);
      }
      var done=!!state.done[m.id];
      var active=state.activeMission===m.id;
      var el=document.createElement('button');
      el.type='button';
      el.className='mission-item'+(done?' done':'')+(active?' active':'');
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
      el.innerHTML='<span class="mission-check">'+(done?'✓':'')+'</span>'+
        '<span class="mission-body"><span class="mission-title">'+esc(m.title)+'</span>'+
        '<span class="mission-desc">'+esc(m.desc)+'</span></span>';
      on(el,'click',function(){ selectMission(m.id); });
      list.appendChild(el);
    });
    updateProgressPill();
  }

  function updateProgressPill(){
    var doneCount=MISSIONS.filter(function(m){return state.done[m.id];}).length;
    $('progressText').textContent = doneCount+' / '+MISSIONS.length+' missions';
    var dot=q('.progress-dot');
    if(dot){
      dot.style.background = doneCount>0 ? '' : '#55637F';
      dot.style.boxShadow = doneCount>0 ? '' : '0 0 0 3px rgba(85,99,127,.15)';
    }
  }

  var toastTimer = null;
  var toastMissionId = null;
  var missionEvalPaused = false;
  function showToast(m){
    toastMissionId = m.id;
    var next=nextIncompleteMission(m.id);
    $('toastText').textContent = 'Mission complete: ' + m.title;
    $('toastNext').hidden = !next;
    $('toast').hidden = false;
    if(toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 9000);
  }
  function hideToast(){
    if($('toast')) $('toast').hidden = true;
    if(toastTimer){ clearTimeout(toastTimer); toastTimer=null; }
  }

  function evaluateMissions(){
    if(missionEvalPaused) return;
    var changed=false;
    var newly=[];
    MISSIONS.forEach(function(m){
      var ok=false;
      try{ ok=!!m.check(state); }catch(e){ ok=false; }
      if(ok && !state.done[m.id]){ state.done[m.id]=true; changed=true; newly.push(m); }
    });
    if(changed){
      saveDone();
      renderMissions();
      if(newly.length){ celebrate(); showToast(newly[newly.length-1]); }
    }
    var m=getMission(state.activeMission);
    var setupBtn=$('msSetup'), nextBtn=$('msNext');
    if(m){
      var prog=0, st='—';
      try{ prog=clamp(m.progress(state),0,1); st=m.statusText(state); }catch(e){}
      var done=!!state.done[m.id];
      $('msFill').style.width = (done?100:Math.round(prog*100))+'%';
      $('msFoot').textContent = done ? '✓ Completed!' : st;
      $('msFoot').style.color = done ? '#7CF0A8' : '';
      var next = done ? nextIncompleteMission(m.id) : null;
      if(setupBtn) setupBtn.hidden = !(m.setup && !done);
      if(nextBtn) nextBtn.hidden = !next;
    } else {
      $('msFill').style.width='0%';
      $('msFoot').textContent='—';
      $('msFoot').style.color='';
      if(setupBtn) setupBtn.hidden=true;
      if(nextBtn) nextBtn.hidden=true;
    }
    if(state.mode==='learn') renderInspector();
  }

  function celebrate(){
    if(prefersReducedMotion()) return;
    var c=document.createElement('canvas'); c.id='confetti'; c.width=window.innerWidth; c.height=window.innerHeight;
    c.style.width='100%'; c.style.height='100%';
    var old=document.getElementById('confetti'); if(old) old.remove();
    document.body.appendChild(c);
    var ctx=c.getContext('2d');
    var pieces=[]; var colors=['#2DD4E4','#A78BFA','#4ADE80','#FBBF24','#FB7185','#EDF1FA'];
    for(var i=0;i<90;i++) pieces.push({x:window.innerWidth*0.3+Math.random()*window.innerWidth*0.4,y:window.innerHeight*0.25, vx:(Math.random()-0.5)*7, vy:-Math.random()*8-2, g:0.22, s:4+Math.random()*5, c:colors[i%colors.length], r:Math.random()*Math.PI, vr:(Math.random()-0.5)*0.2, life:1});
    function frame(ts){
      ctx.clearRect(0,0,c.width,c.height); var alive=false;
      pieces.forEach(function(p){ p.vy+=p.g; p.x+=p.vx; p.y+=p.vy; p.r+=p.vr; p.life-=0.008; if(p.life>0 && p.y<c.height+20){ alive=true; ctx.globalAlpha=Math.max(0,p.life); ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.r); ctx.fillStyle=p.c; ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*0.6); ctx.restore(); } });
      ctx.globalAlpha=1;
      if(alive) requestAnimationFrame(frame); else c.remove();
    }
    requestAnimationFrame(frame);
  }

  /* ---------------- SHARED INSPECTOR ---------------- */
  function insRow(k, v, cls){
    return '<div class="inspect-row"><span class="inspect-k">'+esc(k)+'</span><span class="inspect-v'+(cls?' '+cls:'')+'">'+esc(v)+'</span></div>';
  }
  function insDiv(){ return '<div class="inspect-divider"></div>'; }

  function renderInspector(){
    var el=$('inspector'); if(!el) return;
    var sub=$('inspectorSub');
    var html='';
    if(state.mode==='neuron'){
      var n=computeNeuron();
      if(sub) sub.textContent='single neuron';
      html += insRow('z (sum)', fmt(n.z,3));
      html += insRow('a (output)', fmt(n.a,4), 'accent');
      html += insRow('activation', A[n.act].name);
      html += insRow('bias', fmt(n.b,2));
      html += insDiv();
      html += insRow('w1 · x1', fmt(n.terms[0],3));
      html += insRow('w2 · x2', fmt(n.terms[1],3));
      html += insRow('w3 · x3', fmt(n.terms[2],3));
    } else if(state.mode==='perceptron'){
      var p=state.perceptron;
      if(sub) sub.textContent='perceptron';
      var ds=percDatasets()[p.preset];
      var ex = p.last ? {x:p.last.x,y:p.last.y} : (p.data[p.index] || {x:[0,0],y:0});
      html += insRow('dataset', ds ? ds.short : 'custom');
      html += insRow('epoch', String(p.epoch));
      html += insRow('accuracy', Math.round(C.perceptronAccuracy(p,p.data)*100)+'%', 'accent');
      html += insDiv();
      html += insRow('w1', fmtS(p.w[0],2));
      html += insRow('w2', fmtS(p.w[1],2));
      html += insRow('bias', p.useBias ? fmtS(p.b,2) : 'off (0.00)');
      html += insDiv();
      html += insRow('current z', fmt(C.perceptronSum(p,ex.x),3));
      html += insRow('current output', String(C.perceptronPredict(p,ex.x)), 'accent');
    } else if(state.mode==='network'){
      if(sub) sub.textContent='network';
      if(state.net){
        var sizes=state.net.sizes;
        var pr=C.countParams(state.net);
        var acc=C.accuracyOf(state.net,state.netData);
        var dataName=state.netPreset==='custom' ? 'custom' : (state.netPreset||'').toUpperCase();
        html += insRow('architecture', sizes.join(' → '));
        html += insRow('parameters', pr.total+' ('+pr.weights+'w + '+pr.biases+'b)');
        html += insRow('hidden layers', String(Math.max(0, sizes.length-2)));
        html += insRow('dataset', dataName);
        html += insDiv();
        html += insRow('epoch', state.netPretrained ? 'pretrained' : String(state.netEpoch));
        html += insRow('loss', state.netLoss==null ? '—' : fmt(state.netLoss,4));
        html += insRow('accuracy', Math.round(acc*100)+'%', 'accent');
      } else {
        html += '<p class="micro-note">No network loaded.</p>';
      }
    } else if(state.mode==='activations'){
      if(sub) sub.textContent='activation lab';
      var av=state.actView;
      html += insRow('marker z', fmt(av.z,2));
      html += insRow('functions shown', String(av.selected.length));
      html += insRow('slopes f′', av.showDeriv ? 'shown' : 'hidden');
      html += insDiv();
      av.selected.forEach(function(k){
        var act=A[k];
        html += insRow(act.name+' f / f′', fmt(act.f(av.z),4)+' / '+fmt(act.d(av.z),4));
      });
    } else if(state.mode==='learn'){
      if(sub) sub.textContent='your progress';
      var doneCount=MISSIONS.filter(function(m){return state.done[m.id];}).length;
      var pct=MISSIONS.length ? Math.round(doneCount/MISSIONS.length*100) : 0;
      var cur=getMission(state.activeMission);
      var nxt=nextIncompleteMission(null);
      html += insRow('missions done', doneCount+' / '+MISSIONS.length);
      html += '<div class="meter" style="width:100%;margin:2px 0 8px"><div class="meter-fill" style="width:'+pct+'%"></div></div>';
      html += insRow('current', cur ? cur.title : 'free exploration');
      html += insRow('next up', nxt ? nxt.title : 'all complete!');
      html += insDiv();
      html += insRow('workspaces', String(MODES.length));
      html += insRow('data stored', 'missions only, locally');
    }
    el.innerHTML = html;
  }

  /* ---------------- NEURON MATH ---------------- */
  function computeNeuron(){
    var n=state.neuron;
    var z=n.b;
    var terms=[];
    for(var i=0;i<3;i++){ var t=n.w[i]*n.x[i]; terms.push(t); z+=t; }
    n.z=z; n.terms=terms; n.a = A[n.act].f(z);
    return n;
  }

  /* ---------------- NEURON CONTROLS ---------------- */
  function buildNeuronControls(){
    var ix=$('inputSliders'), wx=$('weightSliders');
    ix.innerHTML=''; wx.innerHTML='';
    for(var i=0;i<3;i++){
      ix.appendChild(makeSliderRow({id:'nX'+(i+1), label:'input x'+(i+1), key:'x'+(i+1), min:-2,max:2,step:0.1, value:state.neuron.x[i], color:'cyan', obj:state.neuron.x, idx:i}));
      wx.appendChild(makeSliderRow({id:'nW'+(i+1), label:'weight w'+(i+1), key:'w'+(i+1), min:-3,max:3,step:0.1, value:state.neuron.w[i], color:'weight', obj:state.neuron.w, idx:i}));
    }
    var b=$('biasSlider');
    b.value=state.neuron.b; $('biasVal').textContent=fmt(state.neuron.b,2);
    paintRange(b,'bias');
    on(b,'input',function(){
      state.neuron.b=parseFloat(b.value); state.neuronPreset='custom'; syncPresetChips();
      $('biasVal').textContent=fmt(state.neuron.b,2); paintRange(b,'bias'); renderNeuron(); evaluateMissions();
    });
  }

  function makeSliderRow(o){
    var row=document.createElement('div'); row.className='slider-row compact';
    var lab=document.createElement('label'); lab.className='sl-label'; lab.htmlFor=o.id;
    lab.innerHTML=esc(o.label.split(' ')[0])+' <span class="sl-key">'+esc(o.key)+'</span>';
    var inp=document.createElement('input'); inp.type='range'; inp.id=o.id; inp.min=o.min; inp.max=o.max; inp.step=o.step; inp.value=o.value;
    var out=document.createElement('output'); out.className='sl-val'; out.htmlFor=o.id; out.textContent=fmt(o.value,2);
    var kind = o.color==='weight' ? (o.value<0?'neg':'pos') : 'pos';
    if(o.color==='weight') inp.classList.toggle('neg', o.value<0);
    paintRange(inp, kind);
    on(inp,'input',function(){
      var v=parseFloat(inp.value); o.obj[o.idx]=v; out.textContent=fmt(v,2);
      if(o.color==='weight'){ inp.classList.toggle('neg', v<0); paintRange(inp, v<0?'neg':'pos'); }
      else paintRange(inp,'pos');
      state.neuronPreset='custom'; syncPresetChips();
      renderNeuron(); evaluateMissions();
    });
    row.appendChild(lab); row.appendChild(inp); row.appendChild(out);
    return row;
  }
  function paintRange(inp, kind){
    var min=parseFloat(inp.min), max=parseFloat(inp.max), v=parseFloat(inp.value);
    var pct=((v-min)/(max-min))*100;
    inp.style.setProperty('--pct', pct+'%');
    if(kind==='bias') inp.classList.add('bias'); else inp.classList.remove('bias');
  }
  function syncPresetChips(){
    qa('[data-preset]').forEach(function(b){ b.classList.toggle('active', state.neuronPreset!=='custom' && b.dataset.preset===state.neuronPreset); });
  }
  function syncNeuronControls(){
    var ixs=qa('#inputSliders input'); var wxs=qa('#weightSliders input');
    for(var i=0;i<3;i++){
      if(ixs[i]){ ixs[i].value=state.neuron.x[i]; ixs[i].nextElementSibling.textContent=fmt(state.neuron.x[i],2); paintRange(ixs[i],'pos'); }
      if(wxs[i]){ wxs[i].value=state.neuron.w[i]; wxs[i].nextElementSibling.textContent=fmt(state.neuron.w[i],2); wxs[i].classList.toggle('neg', state.neuron.w[i]<0); paintRange(wxs[i], state.neuron.w[i]<0?'neg':'pos'); }
    }
    var b=$('biasSlider'); b.value=state.neuron.b; $('biasVal').textContent=fmt(state.neuron.b,2); paintRange(b,'bias');
    syncPresetChips();
  }

  /* ---------------- NEURON RENDER (SVG) ---------------- */
  function renderNeuron(){
    computeNeuron();
    var n=state.neuron;
    var svg=$('neuronSvg');
    if(!svg) return;
    var W=640,H=340;
    var inX=86, sumX=300, actX=452, outX=576;
    var ys=[78,168,258];
    var rIn=26, rSum=42, rOut=26;
    var outY=168;

    var parts=[];
    parts.push('<defs>');
    parts.push('<filter id="glow"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>');
    parts.push('</defs>');

    for(var i=0;i<3;i++){
      var w=n.w[i], t=n.terms[i];
      var color = w>=0 ? '#2DD4E4' : '#FB7185';
      var mag = clamp(Math.abs(w)/3, 0, 1);
      var thick = 1.5 + mag*7;
      var alpha = 0.25 + mag*0.75;
      var y1=ys[i], y2=outY;
      parts.push('<line x1="'+(inX+rIn)+'" y1="'+y1+'" x2="'+(sumX-rSum)+'" y2="'+y2+'" stroke="'+color+'" stroke-width="'+thick.toFixed(2)+'" stroke-linecap="round" opacity="'+alpha.toFixed(2)+'"/>');
      var mx=(inX+rIn + sumX-rSum)/2, my=(y1+y2)/2 - 12;
      parts.push('<text x="'+mx+'" y="'+my+'" fill="'+color+'" font-size="12" font-family="Cascadia Mono,Consolas,monospace" text-anchor="middle" font-weight="600">w'+(i+1)+' '+fmtS(w,1)+'</text>');
    }
    parts.push('<text x="'+(inX-rIn-6)+'" y="'+(ys[0]-rIn-12)+'" text-anchor="start" fill="#6F7DA3" font-size="11" font-weight="600">inputs</text>');

    for(var i2=0;i2<3;i2++){
      var y=ys[i2];
      parts.push('<circle cx="'+inX+'" cy="'+y+'" r="'+rIn+'" fill="#162235" stroke="#2A6A7A" stroke-width="2"/>');
      parts.push('<text x="'+inX+'" y="'+(y-4)+'" text-anchor="middle" fill="#7FCFDD" font-size="10" font-weight="700">x'+(i2+1)+'</text>');
      parts.push('<text x="'+inX+'" y="'+(y+12)+'" text-anchor="middle" fill="#EDF1FA" font-size="13" font-family="Cascadia Mono,Consolas,monospace" font-weight="600">'+fmt(n.x[i2],1)+'</text>');
    }

    parts.push('<line x1="'+sumX+'" y1="'+(H-38)+'" x2="'+sumX+'" y2="'+(outY+rSum)+'" stroke="#FBBF24" stroke-width="2.5" stroke-dasharray="5 4" opacity="0.9"/>');
    parts.push('<circle cx="'+sumX+'" cy="'+(H-30)+'" r="18" fill="#2B2414" stroke="#B0892A" stroke-width="2"/>');
    parts.push('<text x="'+sumX+'" y="'+(H-26)+'" text-anchor="middle" fill="#FBBF24" font-size="11" font-family="Cascadia Mono,Consolas,monospace" font-weight="700">'+fmtS(n.b,1)+'</text>');
    parts.push('<text x="'+sumX+'" y="'+(H-6)+'" text-anchor="middle" fill="#9A8654" font-size="10" font-weight="700">bias b</text>');

    var sumGlow = Math.min(1, Math.abs(n.z)/4);
    parts.push('<circle cx="'+sumX+'" cy="'+outY+'" r="'+(rSum+6)+'" fill="rgba(167,139,250,'+(0.06+sumGlow*0.08).toFixed(3)+')"/>');
    parts.push('<circle cx="'+sumX+'" cy="'+outY+'" r="'+rSum+'" fill="#1E1B35" stroke="#7C6BC4" stroke-width="2.5"/>');
    parts.push('<text x="'+sumX+'" y="'+(outY-8)+'" text-anchor="middle" fill="#C9BEFF" font-size="11" font-weight="700">SUM</text>');
    parts.push('<text x="'+sumX+'" y="'+(outY+12)+'" text-anchor="middle" fill="#EDF1FA" font-size="16" font-family="Cascadia Mono,Consolas,monospace" font-weight="700">'+fmt(n.z,2)+'</text>');

    parts.push('<line x1="'+(sumX+rSum)+'" y1="'+outY+'" x2="'+(actX-36)+'" y2="'+outY+'" stroke="#7C8BAA" stroke-width="2.5" stroke-linecap="round"/>');
    var actColor = (A[n.act]&&A[n.act].color)||'#A78BFA';
    parts.push('<rect x="'+(actX-36)+'" y="'+(outY-28)+'" width="72" height="56" rx="12" fill="#18243A" stroke="'+actColor+'" stroke-width="2"/>');
    parts.push('<text x="'+actX+'" y="'+(outY-5)+'" text-anchor="middle" fill="'+actColor+'" font-size="10" font-weight="800" letter-spacing="0.05em">f(z)</text>');
    parts.push('<text x="'+actX+'" y="'+(outY+14)+'" text-anchor="middle" fill="#DDE6F8" font-size="12" font-weight="700">'+esc(A[n.act].name)+'</text>');

    var outColor = n.a >= 0.5 ? '#2DD4E4' : '#7F8FB2';
    var outGlow = n.act==='step' ? (n.a>=1?1:0) : clamp(Math.abs(n.a)/(n.act==='relu'?3:1),0,1);
    parts.push('<line x1="'+(actX+36)+'" y1="'+outY+'" x2="'+(outX-rOut)+'" y2="'+outY+'" stroke="'+outColor+'" stroke-width="'+(2+outGlow*2)+'" stroke-linecap="round" opacity="0.9"/>');
    parts.push('<circle cx="'+outX+'" cy="'+outY+'" r="'+(rOut+8)+'" fill="rgba(45,212,228,'+(outGlow*0.10).toFixed(3)+')"/>');
    parts.push('<circle cx="'+outX+'" cy="'+outY+'" r="'+rOut+'" fill="#132A33" stroke="'+outColor+'" stroke-width="2.5"/>');
    parts.push('<text x="'+outX+'" y="'+(outY-4)+'" text-anchor="middle" fill="#8ADBE6" font-size="10" font-weight="700">output</text>');
    parts.push('<text x="'+outX+'" y="'+(outY+13)+'" text-anchor="middle" fill="#EDF1FA" font-size="14" font-family="Cascadia Mono,Consolas,monospace" font-weight="700">'+fmt(n.a,2)+'</text>');
    parts.push('<text x="'+outX+'" y="'+(outY+rOut+20)+'" text-anchor="middle" fill="#6F7DA3" font-size="11">a = f(z)</text>');

    if(state.pulse > 0){
      var p = state.pulse;
      var px,py;
      if(p < 0.35){
        var t=p/0.35; px = (inX+rIn) + (sumX-rSum - (inX+rIn))*t; py = outY;
        for(var k=0;k<3;k++){ var yy=ys[k]+(outY-ys[k])*t; parts.push('<circle cx="'+px+'" cy="'+yy+'" r="5" fill="#F4FBFF" opacity="'+(1-t*0.3)+'"/>'); }
      } else if(p < 0.65){
        var t2=(p-0.35)/0.3; px=(sumX+rSum) + (actX-36 - (sumX+rSum))*t2; py=outY;
        parts.push('<circle cx="'+px+'" cy="'+py+'" r="6" fill="#F4FBFF" filter="url(#glow)"/>');
      } else {
        var t3=(p-0.65)/0.35; px=(actX+36) + (outX-rOut - (actX+36))*t3; py=outY;
        parts.push('<circle cx="'+px+'" cy="'+py+'" r="6" fill="#2DD4E4" filter="url(#glow)"/>');
      }
    }

    svg.innerHTML = parts.join('');

    renderEquation();
    $('zVal').textContent = fmt(n.z,2);
    $('aVal').textContent = fmt(n.a,3);
    $('actNameInline').textContent = A[n.act].name.toLowerCase();

    var meterPct;
    if(n.act==='relu' || n.act==='linear') meterPct = clamp((n.a+1)/6, 0, 1)*100;
    else if(n.act==='tanh' || n.act==='leaky') meterPct = ((clamp(n.a,-1,1)+1)/2)*100;
    else meterPct = clamp(n.a,0,1)*100;
    $('outMeter').style.width = meterPct.toFixed(1)+'%';
    $('actNote').textContent = A[n.act].about;

    renderCurve();
    if(state.mode==='neuron') renderInspector();
  }

  function renderEquation(){
    var n=state.neuron;
    var html = '<span class="op">z = </span>';
    for(var i=0;i<3;i++){
      var w=n.w[i], x=n.x[i];
      var cls = w<0 ? 'r':'c';
      if(i>0) html += ' <span class="op">+</span> ';
      html += '<span class="'+cls+'">('+fmt(w,1)+')</span><span class="op">×</span><span class="op">'+fmt(x,1)+'</span>';
    }
    html += ' <span class="op">+</span> <span class="a">('+fmt(n.b,1)+')</span>';
    html += ' <span class="op"> = </span><span class="v">'+fmt(n.z,3)+'</span>';
    html += '  <span class="op">  →  a = '+esc(A[n.act].short)+'(z) = </span><span class="c" style="font-weight:700">'+fmt(n.a,4)+'</span>';
    $('eqLine').innerHTML = html;
  }

  /* ---------------- NEURON CURVE CANVAS ---------------- */
  function renderCurve(){
    var canvas=$('curveCanvas'); if(!canvas) return;
    var box=setupCanvas(canvas, 200); var ctx=box.ctx, W=box.w, H=box.h;
    ctx.clearRect(0,0,W,H);
    var pad={l:44,r:20,t:16,b:28};
    var pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    var n=state.neuron, act=A[n.act];
    var xMin=-6,xMax=6,yMin=-1.5,yMax=1.5;
    if(n.act==='relu'||n.act==='leaky'){ yMin=-1.5; yMax=6; }
    if(n.act==='sigmoid'||n.act==='step'){ yMin=-0.2; yMax=1.2; }
    if(n.act==='linear'){ yMin=-6; yMax=6; }
    function X(x){ return pad.l + (x-xMin)/(xMax-xMin)*pw; }
    function Y(y){ return pad.t + (1-(y-yMin)/(yMax-yMin))*ph; }

    ctx.strokeStyle='#1E2A40'; ctx.lineWidth=1;
    for(var gx=Math.ceil(xMin);gx<=xMax;gx++){ var xx=X(gx); ctx.beginPath(); ctx.moveTo(xx,pad.t); ctx.lineTo(xx,pad.t+ph); ctx.stroke(); }
    for(var gy=Math.ceil(yMin);gy<=yMax;gy++){ var yy=Y(gy); ctx.beginPath(); ctx.moveTo(pad.l,yy); ctx.lineTo(pad.l+pw,yy); ctx.stroke(); }
    ctx.strokeStyle='#3A4A68'; ctx.lineWidth=1.2;
    if(yMin<=0&&yMax>=0){ ctx.beginPath(); ctx.moveTo(pad.l,Y(0)); ctx.lineTo(pad.l+pw,Y(0)); ctx.stroke(); }
    if(xMin<=0&&xMax>=0){ ctx.beginPath(); ctx.moveTo(X(0),pad.t); ctx.lineTo(X(0),pad.t+ph); ctx.stroke(); }
    ctx.fillStyle='#6F7DA3'; ctx.font='11px "Segoe UI",sans-serif'; ctx.textAlign='center';
    for(var gx2=-6;gx2<=6;gx2+=2) ctx.fillText(gx2, X(gx2), H-6);
    ctx.textAlign='right';
    var step = (yMax-yMin)>6?2:1;
    for(var gy2=Math.ceil(yMin); gy2<=Math.floor(yMax); gy2+=step){ if(gy2===0) continue; ctx.fillText(gy2, pad.l-6, Y(gy2)+4); }

    ctx.strokeStyle = act.color || '#2DD4E4'; ctx.lineWidth=2.5; ctx.beginPath();
    var first=true;
    for(var i=0;i<=pw;i++){
      var x=xMin + (i/pw)*(xMax-xMin);
      var y=act.f(x);
      var yy2=Y(clamp(y,yMin-1,yMax+1));
      if(first){ctx.moveTo(pad.l+i,yy2); first=false;} else ctx.lineTo(pad.l+i,yy2);
    }
    ctx.stroke();

    var zx=n.z, zy=n.a;
    var cxp=X(clamp(zx,xMin,xMax)), cyp=Y(clamp(zy,yMin,yMax));
    ctx.strokeStyle='rgba(251,191,36,0.35)'; ctx.lineWidth=1; ctx.setLineDash([4,4]);
    ctx.beginPath(); ctx.moveTo(cxp,pad.t); ctx.lineTo(cxp,pad.t+ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pad.l,cyp); ctx.lineTo(pad.l+pw,cyp); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle='#FBBF24'; ctx.beginPath(); ctx.arc(cxp,cyp,5.5,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#FFF6D6'; ctx.lineWidth=2; ctx.stroke();
    ctx.fillStyle='#FDE68A'; ctx.font='12px "Cascadia Mono",Consolas,monospace'; ctx.textAlign='left';
    var lx=cxp+10; if(lx>W-140) lx=cxp-150;
    ctx.fillText('z='+fmt(zx,2)+'  a='+fmt(zy,3), lx, cyp-10);
  }

  /* ---------------- NEURON PULSE / PRESETS ---------------- */
  function firePulse(){
    if(prefersReducedMotion()){ state.pulse=0; renderNeuron(); return; }
    var start=null; var dur=700;
    function frame(ts){ if(!start) start=ts; var t=clamp((ts-start)/dur,0,1); state.pulse=t; renderNeuron(); if(t<1) requestAnimationFrame(frame); else { state.pulse=0; renderNeuron(); } }
    requestAnimationFrame(frame);
  }

  function applyNeuronPreset(name){
    var n=state.neuron;
    if(name==='and'){ n.x=[1,1,0]; n.w=[2.2,2.2,0]; n.b=-2.9; n.act='sigmoid'; }
    else if(name==='or'){ n.x=[1,1,0]; n.w=[1,1,0]; n.b=-0.5; n.act='sigmoid'; }
    else if(name==='not'){ n.x=[1,0,0]; n.w=[-2.5,0,0]; n.b=0.5; n.act='sigmoid'; }
    else if(name==='off'){ n.x=[0,0,0]; n.w=[0.6,0.6,0.6]; n.b=0; n.act='sigmoid'; }
    state.neuronPreset=name;
    syncNeuronControls(); syncActSeg(); renderNeuron(); evaluateMissions();
  }
  function resetNeuron(){
    state.neuron={x:[0.8,0.4,0.2], w:[1.2,0.7,-0.5], b:-0.3, act:'sigmoid'};
    state.neuronPreset='custom';
    syncNeuronControls(); syncActSeg(); renderNeuron(); evaluateMissions();
  }
  function syncActSeg(){
    qa('#actSeg button').forEach(function(b){
      var active=b.dataset.act===state.neuron.act;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  /* ---------------- ACTIVATIONS VIEW ---------------- */
  function buildActToggles(){
    var wrap=$('actToggles'); if(!wrap) return;
    wrap.innerHTML='';
    ACT_KEYS.forEach(function(k){
      var a=A[k];
      var b=document.createElement('button'); b.type='button';
      var isOn=state.actView.selected.indexOf(k)>=0;
      b.className='act-toggle'+(isOn?' on':'');
      b.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      b.innerHTML='<span class="act-dot" style="background:'+a.color+'"></span>'+esc(a.name);
      on(b,'click',function(){
        var idx=state.actView.selected.indexOf(k);
        if(idx>=0){ if(state.actView.selected.length>1) state.actView.selected.splice(idx,1); }
        else state.actView.selected.push(k);
        buildActToggles(); renderActCanvas(); renderActReadouts(); renderInspector();
      });
      wrap.appendChild(b);
    });
  }
  function renderActCanvas(){
    var canvas=$('actCanvas'); if(!canvas) return;
    var box=setupCanvas(canvas,340); var ctx=box.ctx,W=box.w,H=box.h;
    ctx.clearRect(0,0,W,H);
    var pad={l:50,r:20,t:20,b:34}, pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    var xMin=-6,xMax=6,yMin=-2.2,yMax=2.2;
    function X(x){ return pad.l+(x-xMin)/(xMax-xMin)*pw; }
    function Y(y){ return pad.t+(1-(y-yMin)/(yMax-yMin))*ph; }
    ctx.strokeStyle='#1B2740'; ctx.lineWidth=1;
    for(var gx=-6;gx<=6;gx++){ ctx.beginPath(); ctx.moveTo(X(gx),pad.t); ctx.lineTo(X(gx),pad.t+ph); ctx.stroke(); }
    for(var gy=-2;gy<=2;gy++){ ctx.beginPath(); ctx.moveTo(pad.l,Y(gy)); ctx.lineTo(pad.l+pw,Y(gy)); ctx.stroke(); }
    ctx.strokeStyle='#3A4A68'; ctx.lineWidth=1.2;
    ctx.beginPath(); ctx.moveTo(pad.l,Y(0)); ctx.lineTo(pad.l+pw,Y(0)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(0),pad.t); ctx.lineTo(X(0),pad.t+ph); ctx.stroke();
    ctx.fillStyle='#6F7DA3'; ctx.font='11px "Segoe UI",sans-serif'; ctx.textAlign='center';
    for(var gx2=-6;gx2<=6;gx2+=2) ctx.fillText(gx2,X(gx2),H-8);
    ctx.textAlign='right'; for(var gy2=-2;gy2<=2;gy2++){ if(gy2===0) continue; ctx.fillText(gy2,pad.l-8,Y(gy2)+4); }

    var selected=state.actView.selected;
    selected.forEach(function(k){
      var act=A[k]; ctx.strokeStyle=act.color; ctx.lineWidth=2.6; ctx.beginPath();
      for(var i=0;i<=pw;i++){
        var x=xMin+(i/pw)*(xMax-xMin), y=act.f(x);
        var yy=Y(clamp(y,yMin-0.5,yMax+0.5));
        if(i===0) ctx.moveTo(pad.l+i,yy); else ctx.lineTo(pad.l+i,yy);
      }
      ctx.stroke();
    });

    var zx=state.actView.z; var cxp=X(zx);
    if(state.actView.showDeriv){
      selected.forEach(function(k){
        var act=A[k]; ctx.strokeStyle=act.color; ctx.globalAlpha=0.55; ctx.lineWidth=1.7; ctx.setLineDash([5,4]); ctx.beginPath();
        for(var i=0;i<=pw;i++){
          var x=xMin+(i/pw)*(xMax-xMin), y=act.d(x);
          var yy=Y(clamp(y,yMin-0.5,yMax+0.5));
          if(i===0) ctx.moveTo(pad.l+i,yy); else ctx.lineTo(pad.l+i,yy);
        }
        ctx.stroke();
      });
      ctx.globalAlpha=1; ctx.setLineDash([]);
    }

    ctx.strokeStyle='rgba(251,191,36,0.5)'; ctx.lineWidth=1; ctx.setLineDash([5,4]);
    ctx.beginPath(); ctx.moveTo(cxp,pad.t); ctx.lineTo(cxp,pad.t+ph); ctx.stroke(); ctx.setLineDash([]);
    selected.forEach(function(k){
      var act=A[k]; var y=act.f(zx); var cyp=Y(clamp(y,yMin,yMax));
      ctx.fillStyle=act.color; ctx.beginPath(); ctx.arc(cxp,cyp,4.5,0,Math.PI*2); ctx.fill();
      if(state.actView.showDeriv){
        var dy=act.d(zx); var dyp=Y(clamp(dy,yMin,yMax));
        ctx.strokeStyle=act.color; ctx.lineWidth=1.5; ctx.beginPath(); ctx.arc(cxp,dyp,3.2,0,Math.PI*2); ctx.stroke();
      }
    });
    ctx.fillStyle='#FDE68A'; ctx.font='12px "Cascadia Mono",Consolas,monospace'; ctx.textAlign='left';
    ctx.fillText('z = '+fmt(zx,2), Math.min(cxp+8,W-80), pad.t+14);
    if(state.actView.showDeriv){
      ctx.fillStyle='#9AA8C8'; ctx.font='11px "Segoe UI",sans-serif'; ctx.textAlign='right';
      ctx.fillText('dashed = slope f′(z)', pad.l+pw, pad.t+14);
    }
  }
  function renderActReadouts(){
    var wrap=$('actReadouts'); if(!wrap) return;
    wrap.innerHTML='';
    state.actView.selected.forEach(function(k){
      var act=A[k], z=state.actView.z, y=act.f(z), d=act.d(z);
      var dEl=document.createElement('div'); dEl.className='act-readout';
      dEl.innerHTML='<div class="ar-name" style="color:'+act.color+'">'+esc(act.name)+'</div>'+
        '<div class="ar-val">f('+fmt(z,2)+') = <span style="color:#EDF1FA;font-weight:600">'+fmt(y,4)+'</span></div>'+
        '<div class="ar-val">slope f\'(z) = '+fmt(d,4)+'</div>';
      wrap.appendChild(dEl);
    });
    if(state.mode==='activations') renderInspector();
  }
  function setActZ(z){
    state.actView.z = Math.round(clamp(z,-6,6)*10)/10;
    var slider=$('actZ'); if(slider){ slider.value = state.actView.z; paintRange(slider,'pos'); }
    var out=$('actZVal'); if(out) out.textContent = fmt(state.actView.z,2);
    renderActCanvas(); renderActReadouts(); evaluateMissions();
  }
  function actZFromPointer(ev){
    var canvas=$('actCanvas'); if(!canvas) return;
    var rect=canvas.getBoundingClientRect();
    if(!rect.width) return;
    var padL=50, padR=20;
    var frac=(ev.clientX - rect.left - padL)/(rect.width - padL - padR);
    setActZ(-6 + frac*12);
  }

  /* ---------------- PERCEPTRON ---------------- */
  function loadPercPreset(name){
    stopPercTraining();
    var sets=percDatasets();
    if(!sets[name]) name='and';
    var ds=sets[name];
    state.perceptron.preset=name;
    state.perceptron.data=ds.data.map(function(p){ return {x:p.x.slice(), y:p.y}; });
    resetPercWeights();
  }
  function resetPercWeights(){
    stopPercTraining();
    var p=state.perceptron;
    p.w=[0,0]; p.b=0; p.epoch=0; p.mistakes=0; p.history=[]; p.index=0; p.last=null;
    renderPerc(); evaluateMissions();
  }
  function stepPerceptron(){
    var p=state.perceptron;
    if(!p.data.length) return false;
    var idx=p.index;
    var ex=p.data[idx];
    var temp={w:p.w, b:p.useBias ? p.b : 0};
    var r=C.perceptronLearnExample(temp, ex.x, ex.y, p.lr, p.useBias);
    p.w=temp.w;
    p.b=p.useBias ? temp.b : 0;
    p.last={index:idx, x:ex.x.slice(), y:ex.y, z:r.z, pred:r.pred, error:r.error, updated:r.updated};
    if(r.updated) p.mistakes++;
    p.index++;
    var converged=false;
    if(p.index >= p.data.length){
      p.epoch++;
      p.history.push({epoch:p.epoch, mistakes:p.mistakes});
      if(p.history.length>500) p.history.shift();
      if(p.mistakes===0) converged=true;
      p.mistakes=0;
      p.index=0;
    }
    return converged;
  }
  function runPercEpoch(){
    if(state.percTraining) return;
    var p=state.perceptron;
    for(var i=0;i<p.data.length;i++){
      var done=stepPerceptron();
      if(done) break;
    }
    renderPerc(); evaluateMissions();
  }
  function startPercTraining(){
    if(state.percTraining) return;
    stopNetTraining();
    state.percTraining=true;
    $('btnPercTrain').disabled=true; $('btnPercStop').disabled=false;
    function tick(){
      if(!state.percTraining) return;
      var converged=stepPerceptron();
      renderPerc(); evaluateMissions();
      var p=state.perceptron;
      if(converged){ stopPercTraining(); return; }
      var limit = p.preset==='xor' ? 24 : ((!p.useBias && p.preset==='and') ? 20 : 200);
      if(p.epoch>=limit){ stopPercTraining(); return; }
      state.percTimer=setTimeout(tick, 170);
    }
    tick();
  }
  function stopPercTraining(){
    state.percTraining=false;
    if(state.percTimer){ clearTimeout(state.percTimer); state.percTimer=null; }
    if($('btnPercTrain')) $('btnPercTrain').disabled=false;
    if($('btnPercStop')) $('btnPercStop').disabled=true;
  }
  function updatePercControls(){
    var p=state.perceptron;
    qa('[data-perc]').forEach(function(b){ b.classList.toggle('active', b.dataset.perc===p.preset); });
    var lr=$('percLrSlider'); if(lr){ lr.value=p.lr; $('percLrVal').textContent=fmt(p.lr,2); paintRange(lr,'pos'); }
    var bias=$('percBias'); if(bias) bias.checked=p.useBias;
    var ds=percDatasets()[p.preset];
    var note=$('percDatasetNote'); if(note && ds) note.textContent=ds.note;
    var bn=$('percBiasNote');
    if(bn) bn.textContent = p.useBias ? 'Bias lets the line move away from the origin.' : 'Bias is off: the line must pass through the origin (b = 0).';
  }
  function renderPercSvg(){
    var svg=$('percSvg'); if(!svg) return;
    var p=state.perceptron;
    if(!p.data.length) return;
    var ex = p.last ? {x:p.last.x, y:p.last.y} : p.data[p.index];
    var xv=ex.x, yv=ex.y;
    var z=C.perceptronSum(p,xv), pred=C.perceptronPredict(p,xv);
    var H=320, inX=82, inY=[92,212], sumX=292, sumY=152, rIn=28, rSum=46, actX=432, actY=152, outX=576, outY=152, rOut=28;
    var parts=[];
    parts.push('<defs><filter id="pglow"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>');
    parts.push('<text x="24" y="30" fill="#9AA8C8" font-size="12" font-weight="600">'+(p.last?'last example':'next example')+'  x = ('+fmt(xv[0],0)+', '+fmt(xv[1],0)+')  ·  target y = '+esc(String(yv))+'</text>');

    for(var i=0;i<2;i++){
      var w=p.w[i];
      var col=w>=0?'#2DD4E4':'#FB7185';
      var mag=clamp(Math.abs(w)/1.5,0,1);
      var thick=1.5+mag*6;
      var alpha=0.3+mag*0.7;
      var x1=inX+rIn, y1=inY[i], x2=sumX-rSum, y2=sumY;
      parts.push('<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+col+'" stroke-width="'+thick.toFixed(2)+'" stroke-linecap="round" opacity="'+alpha.toFixed(2)+'"/>');
      var mx=(x1+x2)/2, my=(y1+y2)/2 - 12;
      parts.push('<text x="'+mx+'" y="'+my+'" fill="'+col+'" font-size="12" font-family="Cascadia Mono,Consolas,monospace" text-anchor="middle" font-weight="600">w'+(i+1)+' '+fmtS(w,2)+'</text>');
    }

    var biasCol = p.useBias ? '#FBBF24' : '#6F7DA3';
    var biasOp = p.useBias ? 0.95 : 0.35;
    parts.push('<line x1="'+sumX+'" y1="'+(sumY+rSum)+'" x2="'+sumX+'" y2="'+(H-42)+'" stroke="'+biasCol+'" stroke-width="2.4" stroke-dasharray="5 4" opacity="'+biasOp+'"/>');
    parts.push('<circle cx="'+sumX+'" cy="'+(H-34)+'" r="18" fill="'+(p.useBias?'#2B2414':'#151B28')+'" stroke="'+biasCol+'" stroke-width="2"/>');
    parts.push('<text x="'+sumX+'" y="'+(H-30)+'" text-anchor="middle" fill="'+biasCol+'" font-size="11" font-family="Cascadia Mono,Consolas,monospace" font-weight="700">'+(p.useBias?fmtS(p.b,1):'off')+'</text>');
    parts.push('<text x="'+sumX+'" y="'+(H-10)+'" text-anchor="middle" fill="#9A8654" font-size="10" font-weight="700">bias b</text>');

    for(var i2=0;i2<2;i2++){
      var y=inY[i2];
      parts.push('<circle cx="'+inX+'" cy="'+y+'" r="'+rIn+'" fill="#162235" stroke="#2A6A7A" stroke-width="2"/>');
      parts.push('<text x="'+inX+'" y="'+(y-4)+'" text-anchor="middle" fill="#7FCFDD" font-size="10" font-weight="700">x'+(i2+1)+'</text>');
      parts.push('<text x="'+inX+'" y="'+(y+13)+'" text-anchor="middle" fill="#EDF1FA" font-size="14" font-family="Cascadia Mono,Consolas,monospace" font-weight="600">'+fmt(xv[i2],0)+'</text>');
    }

    var glow=clamp(Math.abs(z)/2,0,1);
    parts.push('<circle cx="'+sumX+'" cy="'+sumY+'" r="'+(rSum+6)+'" fill="rgba(167,139,250,'+(0.06+glow*0.08).toFixed(3)+')"/>');
    parts.push('<circle cx="'+sumX+'" cy="'+sumY+'" r="'+rSum+'" fill="#1E1B35" stroke="#7C6BC4" stroke-width="2.5"/>');
    parts.push('<text x="'+sumX+'" y="'+(sumY-8)+'" text-anchor="middle" fill="#C9BEFF" font-size="11" font-weight="700">SUM</text>');
    parts.push('<text x="'+sumX+'" y="'+(sumY+12)+'" text-anchor="middle" fill="#EDF1FA" font-size="16" font-family="Cascadia Mono,Consolas,monospace" font-weight="700">'+fmt(z,2)+'</text>');

    parts.push('<line x1="'+(sumX+rSum)+'" y1="'+sumY+'" x2="'+(actX-36)+'" y2="'+sumY+'" stroke="#7C8BAA" stroke-width="2.5" stroke-linecap="round"/>');
    parts.push('<rect x="'+(actX-36)+'" y="'+(sumY-28)+'" width="72" height="56" rx="12" fill="#18243A" stroke="#2DD4E4" stroke-width="2"/>');
    parts.push('<text x="'+actX+'" y="'+(sumY-5)+'" text-anchor="middle" fill="#2DD4E4" font-size="10" font-weight="800">step</text>');
    parts.push('<text x="'+actX+'" y="'+(sumY+14)+'" text-anchor="middle" fill="#DDE6F8" font-size="11" font-weight="700">z ≥ 0 → 1</text>');

    var outCol = pred===1 ? '#2DD4E4' : '#A78BFA';
    parts.push('<line x1="'+(actX+36)+'" y1="'+sumY+'" x2="'+(outX-rOut)+'" y2="'+outY+'" stroke="'+outCol+'" stroke-width="3" stroke-linecap="round" opacity="0.9"/>');
    parts.push('<circle cx="'+outX+'" cy="'+outY+'" r="'+(rOut+8)+'" fill="'+(pred===1?'rgba(45,212,228,0.12)':'rgba(167,139,250,0.14)')+'"/>');
    parts.push('<circle cx="'+outX+'" cy="'+outY+'" r="'+rOut+'" fill="'+(pred===1?'#132A33':'#1E1B35')+'" stroke="'+outCol+'" stroke-width="2.5"/>');
    parts.push('<text x="'+outX+'" y="'+(outY-4)+'" text-anchor="middle" fill="'+outCol+'" font-size="10" font-weight="700">output</text>');
    parts.push('<text x="'+outX+'" y="'+(outY+14)+'" text-anchor="middle" fill="#EDF1FA" font-size="18" font-family="Cascadia Mono,Consolas,monospace" font-weight="700">'+pred+'</text>');
    parts.push('<text x="'+outX+'" y="'+(outY+rOut+20)+'" text-anchor="middle" fill="#6F7DA3" font-size="11">predicted class</text>');

    svg.innerHTML=parts.join('');
  }
  function renderPercBoundary(){
    var canvas=$('percBoundaryCanvas'); if(!canvas) return;
    var box=setupCanvas(canvas,260); var ctx=box.ctx,W=box.w,H=box.h;
    ctx.clearRect(0,0,W,H);
    var p=state.perceptron;
    if(!p.data.length) return;
    var pad={l:36,r:16,t:16,b:28}, pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    var dMin=-0.1, dMax=1.1;
    function X(x){ return pad.l + ((x-dMin)/(dMax-dMin))*pw; }
    function Y(y){ return pad.t + (1-((y-dMin)/(dMax-dMin)))*ph; }
    var res=36;
    var cellW=pw/res, cellH=ph/res;
    for(var gx=0;gx<res;gx++){
      var x=dMin+(gx+0.5)/res*(dMax-dMin);
      for(var gy=0;gy<res;gy++){
        var y=dMax-(gy+0.5)/res*(dMax-dMin);
        var pred=C.perceptronPredict(p,[x,y]);
        ctx.fillStyle = pred===1 ? 'rgb(24,104,118)' : 'rgb(76,54,132)';
        ctx.fillRect(pad.l+gx*cellW, pad.t+gy*cellH, cellW+1, cellH+1);
      }
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(pad.l,pad.t,pw,ph); ctx.clip();
    ctx.strokeStyle='#F4F7FF'; ctx.lineWidth=2.4;
    ctx.beginPath();
    if(Math.abs(p.w[1])>1e-6){
      var yA=-(p.w[0]*dMin+p.b)/p.w[1];
      var yB=-(p.w[0]*dMax+p.b)/p.w[1];
      ctx.moveTo(X(dMin),Y(yA)); ctx.lineTo(X(dMax),Y(yB)); ctx.stroke();
    } else if(Math.abs(p.w[0])>1e-6){
      var xA=-p.b/p.w[0];
      ctx.moveTo(X(xA),Y(dMin)); ctx.lineTo(X(xA),Y(dMax)); ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle='rgba(255,255,255,0.12)'; ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(X(0),pad.t); ctx.lineTo(X(0),pad.t+ph);
    ctx.moveTo(X(1),pad.t); ctx.lineTo(X(1),pad.t+ph);
    ctx.moveTo(pad.l,Y(0)); ctx.lineTo(pad.l+pw,Y(0));
    ctx.moveTo(pad.l,Y(1)); ctx.lineTo(pad.l+pw,Y(1));
    ctx.stroke();
    ctx.strokeStyle='#26314D'; ctx.strokeRect(pad.l,pad.t,pw,ph);

    ctx.fillStyle='#8FA0C0'; ctx.font='11px "Segoe UI",sans-serif';
    ctx.textAlign='center';
    ctx.fillText('0',X(0),H-8); ctx.fillText('1',X(1),H-8);
    ctx.textAlign='right';
    ctx.fillText('0',pad.l-6,Y(0)+4); ctx.fillText('1',pad.l-6,Y(1)+4);

    if(Math.abs(p.w[0])<1e-6 && Math.abs(p.w[1])<1e-6){
      ctx.fillStyle='rgba(12,16,24,0.72)';
      var bw=196, bh=26, bx=pad.l+pw/2-bw/2, by=pad.t+ph/2-bh/2;
      ctx.fillRect(bx,by,bw,bh);
      ctx.fillStyle='#EDF1FA'; ctx.font='600 12px "Segoe UI",sans-serif'; ctx.textAlign='center';
      ctx.fillText('weights are 0 — no boundary yet', pad.l+pw/2, by+17);
    }

    var exIndex = p.last ? p.last.index : p.index;
    var pr = p.data.length>8 ? 4 : 8;
    p.data.forEach(function(pt,i){
      var px=X(pt.x[0]), py=Y(pt.x[1]);
      ctx.beginPath(); ctx.arc(px,py,pr,0,Math.PI*2);
      ctx.fillStyle = pt.y===1 ? '#2DD4E4' : '#A78BFA';
      ctx.fill(); ctx.strokeStyle='#0C1018'; ctx.lineWidth=2; ctx.stroke();
      if(p.data.length<=8){
        ctx.fillStyle='rgba(237,241,250,0.85)'; ctx.font='600 10px "Cascadia Mono",Consolas,monospace'; ctx.textAlign='center';
        ctx.fillText(String(pt.x[0])+String(pt.x[1]), px, py-13);
      }
      if(i===exIndex){
        ctx.beginPath(); ctx.arc(px,py,pr+6,0,Math.PI*2); ctx.strokeStyle='#FBBF24'; ctx.lineWidth=2.5; ctx.stroke();
      }
    });
  }
  function renderPercHistory(){
    var canvas=$('percHistoryCanvas'); if(!canvas) return;
    var box=setupCanvas(canvas,170); var ctx=box.ctx,W=box.w,H=box.h;
    ctx.clearRect(0,0,W,H);
    var p=state.perceptron;
    var hist=p.history.slice(-40);
    var pad={l:36,r:16,t:14,b:26}, pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    var note=$('percHistoryNote');
    if(!hist.length){
      ctx.fillStyle='#6F7DA3'; ctx.font='13px "Segoe UI",sans-serif'; ctx.textAlign='center';
      ctx.fillText('Press Step or Run epoch to begin', pad.l+pw/2, pad.t+ph/2);
      if(note) note.textContent='Run an epoch to record how many examples were wrong.';
      return;
    }
    var maxM=1;
    hist.forEach(function(h){ if(h.mistakes>maxM) maxM=h.mistakes; });
    ctx.strokeStyle='#26314D'; ctx.lineWidth=1; ctx.strokeRect(pad.l,pad.t,pw,ph);
    ctx.fillStyle='#6F7DA3'; ctx.font='11px "Segoe UI",sans-serif'; ctx.textAlign='right';
    ctx.fillText(String(maxM), pad.l-6, pad.t+4);
    ctx.fillText('0', pad.l-6, pad.t+ph+4);
    var n=hist.length;
    var bw=pw/n;
    hist.forEach(function(h,i){
      var x=pad.l+i*bw+bw*0.18;
      var w=Math.max(2,bw*0.64);
      if(h.mistakes===0){
        ctx.fillStyle='#4ADE80';
        ctx.fillRect(x, pad.t+ph-3, w, 3);
      } else {
        var hgt=Math.max(2,(h.mistakes/maxM)*ph);
        ctx.fillStyle='#FBBF24';
        ctx.fillRect(x, pad.t+ph-hgt, w, hgt);
      }
    });
    ctx.fillStyle='#6F7DA3'; ctx.textAlign='left';
    ctx.fillText(String(hist[0].epoch), pad.l, H-8);
    ctx.textAlign='right';
    ctx.fillText(String(hist[hist.length-1].epoch), pad.l+pw, H-8);
    var last=hist[hist.length-1];
    if(note){
      if(last.mistakes===0){
        note.textContent='Converged: 0 mistakes in epoch '+last.epoch+'. The line separates every example.';
      } else if(p.preset==='xor' && p.epoch>=12){
        note.textContent='Epoch '+last.epoch+': '+last.mistakes+' mistakes. XOR is not linearly separable, so this never reaches zero.';
      } else if(!p.useBias && p.preset==='and' && p.epoch>=10){
        note.textContent='Epoch '+last.epoch+': '+last.mistakes+' mistakes. Without a bias the line is stuck through the origin.';
      } else {
        note.textContent='Epoch '+last.epoch+': '+last.mistakes+' mistakes. Zero mistakes means every example is correct.';
      }
    }
  }
  function renderPercTable(){
    var wrap=$('percTable'); if(!wrap) return;
    var p=state.perceptron;
    if(!p.data.length){ wrap.innerHTML=''; return; }
    var rows=p.data.map(function(ex,i){
      var pred=C.perceptronPredict(p,ex.x);
      var isLast=p.last && p.last.index===i;
      var res='—';
      if(isLast) res = p.last.updated ? '<span class="obs-upd">nudged</span>' : '<span class="obs-ok">correct</span>';
      return '<tr'+(isLast?' class="current"':'')+'><td>'+ex.x[0]+'</td><td>'+ex.x[1]+'</td><td>'+ex.y+'</td><td class="'+(pred===ex.y?'pred-ok':'pred-bad')+'">'+pred+'</td><td>'+res+'</td></tr>';
    });
    wrap.innerHTML='<table class="mini-table"><thead><tr><th>x1</th><th>x2</th><th>target</th><th>output</th><th>last step</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
  }
  function renderPercObs(){
    var el=$('percObs'); if(!el) return;
    var p=state.perceptron;
    if(!p.last){
      el.innerHTML='Press <b>Step example</b>, <b>Run epoch</b>, or <b>Train</b>. Each step checks one example and changes the weights only when the prediction is wrong.';
      return;
    }
    var x=p.last.x, y=p.last.y, z=p.last.z, pred=p.last.pred;
    var correct=pred===y;
    var html='x = ('+x[0]+', '+x[1]+') · target '+y+' · z = '+fmt(z,2)+' → predicted '+pred+' ';
    if(correct){
      html+='<span class="obs-ok">✓ correct — no change</span>';
    } else {
      var what = p.useBias ? 'w and b' : 'w (bias is off)';
      html+='<span class="obs-upd">✗ wrong — nudge '+what+'</span><br><span style="color:var(--faint)">η(y − ŷ) = '+fmt(p.lr*(y-pred),2)+'</span>';
    }
    el.innerHTML=html;
  }
  function renderPerc(){
    var p=state.perceptron;
    if(!p.data.length) return;
    updatePercControls();
    renderPercSvg();
    renderPercBoundary();
    renderPercHistory();
    renderPercTable();
    renderPercObs();
    var ds=percDatasets()[p.preset];
    $('percSub').textContent=(ds?ds.short:'custom')+' · epoch '+p.epoch+' · accuracy '+Math.round(C.perceptronAccuracy(p,p.data)*100)+'%';
    if(state.mode==='perceptron') renderInspector();
  }

  /* ---------------- NETWORK ---------------- */
  function currentNetNote(){
    if(!state.net) return '';
    if(state.netPretrained) return 'Pretrained — press Train to watch it learn.';
    var ds=netDatasets()[state.netPreset];
    if(ds) return ds.note;
    return 'Custom architecture — train it and watch the boundary.';
  }

  function loadNetPreset(name){
    stopNetTraining();
    var sets=netDatasets();
    if(!sets[name]) name='xor';
    var ds=sets[name];
    state.netPreset=name;
    state.netData=ds.data.map(function(p){ return {x:p.x.slice(), y:p.y}; });
    state.net=C.createMLP(ds.sizes.slice(),'sigmoid',ds.out, C.mulberry32(netSeed(name)));
    state.netEpoch=0; state.netLoss=C.lossOf(state.net,state.netData); state.netLossHist=[]; state.netPretrained=false;
    if(name==='xor'){
      var hist=[]; var last=state.netLoss;
      for(var block=0;block<50;block++){
        for(var k=0;k<50;k++) last=C.trainEpoch(state.net,state.netData,0.55);
        hist.push(last);
      }
      state.netLossHist=hist; state.netLoss=last; state.netPretrained=true;
    }
    qa('[data-netpreset]').forEach(function(b){ b.classList.toggle('active', b.dataset.netpreset===name); });
    $('netArchLabel').textContent = state.net.sizes.join(' → ');
    renderNetwork(); renderBoundary(); renderLoss(); updateNetStats(); evaluateMissions();
  }

  function rebuildNet(sizes){
    stopNetTraining();
    state.net=C.createMLP(sizes.slice(),'sigmoid','sigmoid');
    state.netEpoch=0; state.netLoss=C.lossOf(state.net,state.netData); state.netLossHist=[]; state.netPretrained=false;
    state.netPreset='custom';
    qa('[data-netpreset]').forEach(function(b){ b.classList.remove('active'); });
    $('netArchLabel').textContent = state.net.sizes.join(' → ');
    renderNetwork(); renderBoundary(); renderLoss(); updateNetStats(); evaluateMissions();
  }

  function resetNetwork(){
    if(state.netPreset==='custom' && state.net) rebuildNet(state.net.sizes.slice());
    else loadNetPreset(state.netPreset);
  }

  function renderNetwork(){
    var svg=$('netSvg'); if(!svg||!state.net) return;
    var net=state.net, sizes=net.sizes;
    var W=760,H=380, padX=110, padY=50;
    var layerX=[]; for(var l=0;l<sizes.length;l++) layerX.push(padX + l*( (W-padX*2)/Math.max(1,sizes.length-1) ));
    function nodeY(l,i){ var n=sizes[l]; var span=H-padY*2; return padY + span*(i+1)/(n+1); }
    var sample = state.netData[0] ? state.netData[0].x : [0,0];
    var fw=C.forward(net,sample);
    var parts=[];
    for(var l=0;l<net.W.length;l++){
      for(var j=0;j<net.W[l].length;j++){
        for(var i=0;i<net.W[l][j].length;i++){
          var w=net.W[l][j][i];
          var col=w>=0?'#2DD4E4':'#FB7185';
          var mag=clamp(Math.abs(w)/2.5,0,1);
          var thick=0.8+mag*5;
          var op=0.15+mag*0.75;
          parts.push('<line x1="'+layerX[l]+'" y1="'+nodeY(l,i)+'" x2="'+layerX[l+1]+'" y2="'+nodeY(l+1,j)+'" stroke="'+col+'" stroke-width="'+thick.toFixed(2)+'" opacity="'+op.toFixed(2)+'" stroke-linecap="round"/>');
        }
      }
    }
    for(var l2=0;l2<sizes.length;l2++){
      for(var i2=0;i2<sizes[l2];i2++){
        var x=layerX[l2], y=nodeY(l2,i2);
        var actVal = (fw.acts[l2] && fw.acts[l2][i2]!==undefined) ? fw.acts[l2][i2] : 0;
        var isOut = l2===sizes.length-1;
        var isIn = l2===0;
        var fill=isIn?'#162235':(isOut?'#1B1A35':'#18243A');
        var stroke=isIn?'#2A6A7A':(isOut?'#7C6BC4':'#3A5688');
        var r=isOut?27:(sizes[l2]>6?18:23);
        var glow = isIn? clamp((actVal+1)/2,0,1) : clamp(Math.abs(actVal),0,1);
        if(!isIn){ parts.push('<circle cx="'+x+'" cy="'+y+'" r="'+(r+7)+'" fill="'+(isOut?'rgba(167,139,250,':'rgba(45,212,228,')+(glow*0.14).toFixed(3)+')"/>'); }
        parts.push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"/>');
        var label = isIn ? ('x'+(i2+1)) : (isOut ? 'out' : 'h'+(i2+1));
        parts.push('<text x="'+x+'" y="'+(y-5)+'" text-anchor="middle" fill="#9FB0D0" font-size="12" font-weight="700">'+label+'</text>');
        parts.push('<text x="'+x+'" y="'+(y+12)+'" text-anchor="middle" fill="#EDF1FA" font-size="13" font-family="Cascadia Mono,Consolas,monospace" font-weight="600">'+fmt(actVal,2)+'</text>');
      }
      var lname = l2===0?'input layer':(l2===sizes.length-1?'output layer':'hidden layer '+l2);
      parts.push('<text x="'+layerX[l2]+'" y="'+(H-8)+'" text-anchor="middle" fill="#7F8FB2" font-size="12" font-weight="600">'+lname+'</text>');
    }
    svg.innerHTML=parts.join('');
  }

  function renderBoundary(){
    var canvas=$('boundaryCanvas'); if(!canvas||!state.net) return;
    var box=setupCanvas(canvas,260); var ctx=box.ctx,W=box.w,H=box.h;
    ctx.clearRect(0,0,W,H);
    var pad={l:36,r:16,t:16,b:28}, pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    var res=32;
    var cellW=pw/res, cellH=ph/res;
    for(var gx=0;gx<res;gx++){
      for(var gy=0;gy<res;gy++){
        var x = (gx+0.5)/res;
        var yv= 1-(gy+0.5)/res;
        var out=C.forward(state.net,[x,yv]).out[0];
        var t=clamp((out-0.5)*3.2+0.5,0,1);
        var cr=Math.round(112*(1-t) + 34*t);
        var cg=Math.round(62*(1-t) + 168*t);
        var cb=Math.round(168*(1-t) + 190*t);
        ctx.fillStyle='rgb('+cr+','+cg+','+cb+')';
        ctx.fillRect(pad.l+gx*cellW, pad.t+gy*cellH, cellW+1, cellH+1);
      }
    }
    ctx.strokeStyle='rgba(255,255,255,0.15)'; ctx.lineWidth=1;
    function X(x){ return pad.l + x*pw; }
    function Y(y){ return pad.t + (1-y)*ph; }
    ctx.beginPath(); ctx.moveTo(X(0),pad.t); ctx.lineTo(X(0),pad.t+ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pad.l,Y(0)); ctx.lineTo(pad.l+pw,Y(0)); ctx.stroke();
    ctx.fillStyle='#8FA0C0'; ctx.font='11px "Segoe UI",sans-serif'; ctx.textAlign='center';
    ctx.fillText('0',X(0),H-6); ctx.fillText('1',X(1),H-6);
    ctx.textAlign='right'; ctx.fillText('0',pad.l-6,Y(0)+4); ctx.fillText('1',pad.l-6,Y(1)+4);
    var pr = state.netData.length>8 ? 4 : 7;
    state.netData.forEach(function(p){
      var px=X(p.x[0]), py=Y(p.x[1]);
      ctx.beginPath(); ctx.arc(px,py,pr,0,Math.PI*2);
      ctx.fillStyle = p.y===1 ? '#2DD4E4' : '#A78BFA';
      ctx.fill(); ctx.strokeStyle='#0C1018'; ctx.lineWidth=pr>5?2:1.2; ctx.stroke();
    });
  }

  function renderLoss(){
    var canvas=$('lossCanvas'); if(!canvas) return;
    var box=setupCanvas(canvas,260); var ctx=box.ctx,W=box.w,H=box.h;
    ctx.clearRect(0,0,W,H);
    var pad={l:46,r:16,t:16,b:28}, pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    ctx.strokeStyle='#26314D'; ctx.lineWidth=1; ctx.strokeRect(pad.l,pad.t,pw,ph);
    var hist=state.netLossHist;
    var maxL=0.3;
    for(var i=0;i<hist.length;i++) if(hist[i]>maxL) maxL=hist[i];
    maxL=Math.max(maxL,0.1);
    ctx.strokeStyle='#1B2740'; ctx.lineWidth=1; ctx.fillStyle='#6F7DA3'; ctx.font='11px "Segoe UI",sans-serif'; ctx.textAlign='right';
    for(var g=0;g<=4;g++){ var v=maxL*g/4; var yy=pad.t+ph - (v/maxL)*ph; ctx.beginPath(); ctx.moveTo(pad.l,yy); ctx.lineTo(pad.l+pw,yy); ctx.stroke(); ctx.fillText(v.toFixed(2),pad.l-6,yy+4); }
    if(hist.length<2){
      ctx.fillStyle='#6F7DA3'; ctx.textAlign='center'; ctx.font='13px "Segoe UI",sans-serif';
      ctx.fillText('Press Train to see loss fall', pad.l+pw/2, pad.t+ph/2);
      return;
    }
    ctx.strokeStyle='#4ADE80'; ctx.lineWidth=2.5; ctx.beginPath();
    for(var i2=0;i2<hist.length;i2++){
      var x=pad.l + (i2/(hist.length-1))*pw;
      var y=pad.t+ph - (clamp(hist[i2],0,maxL)/maxL)*ph;
      if(i2===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }

  function updateNetStats(){
    if(!state.net) return;
    $('statEpoch').textContent = state.netPretrained ? 'pre' : String(state.netEpoch);
    $('statLoss').textContent = (state.netLoss==null)?'—':fmt(state.netLoss,4);
    var acc = C.accuracyOf(state.net, state.netData);
    $('statAcc').textContent = Math.round(acc*100)+'%';
    var pr=C.countParams(state.net);
    $('statParams').textContent = pr.total+' ('+pr.weights+'w + '+pr.biases+'b)';
    $('netNote').textContent = currentNetNote();
    if(state.mode==='network') renderInspector();
  }

  /* ---------------- NETWORK TRAINING ---------------- */
  function stepNetwork(){
    if(state.netTraining || !state.net) return;
    state.netPretrained=false;
    state.netLoss = C.trainEpoch(state.net, state.netData, state.lr);
    state.netEpoch++;
    state.netLossHist.push(state.netLoss);
    if(state.netLossHist.length>400) state.netLossHist.shift();
    updateNetStats(); renderBoundary(); renderLoss(); renderNetwork(); evaluateMissions();
  }
  function startNetTraining(){
    if(state.netTraining || !state.net) return;
    stopPercTraining();
    state.netPretrained=false;
    state.netTraining=true;
    $('btnTrain').disabled=true; $('btnStop').disabled=false;
    if($('btnStepNet')) $('btnStepNet').disabled=true;
    function tick(){
      if(!state.netTraining) return;
      for(var i=0;i<state.netSpeed;i++){
        state.netLoss = C.trainEpoch(state.net, state.netData, state.lr);
        state.netEpoch++;
      }
      state.netLossHist.push(state.netLoss);
      if(state.netLossHist.length>400) state.netLossHist.shift();
      updateNetStats(); renderBoundary(); renderLoss(); renderNetwork(); evaluateMissions();
      if(C.accuracyOf(state.net,state.netData)===1 && state.netLoss<0.01 && state.netEpoch>=20){
        stopNetTraining(); return;
      }
      state.netTimer=setTimeout(tick, 30);
    }
    tick();
  }
  function stopNetTraining(){
    state.netTraining=false;
    if(state.netTimer){ clearTimeout(state.netTimer); state.netTimer=null; }
    if($('btnTrain')) $('btnTrain').disabled=false;
    if($('btnStop')) $('btnStop').disabled=true;
    if($('btnStepNet')) $('btnStepNet').disabled=false;
  }
  function stopAllTraining(){ stopNetTraining(); stopPercTraining(); }

  /* ---------------- GLOSSARY ---------------- */
  function renderGlossary(filter){
    var wrap=$('glossaryGrid'); if(!wrap) return;
    var f=(filter||'').trim().toLowerCase();
    var items=GLOSSARY.filter(function(g){
      if(!f) return true;
      return g.term.toLowerCase().indexOf(f)>=0 || g.def.toLowerCase().indexOf(f)>=0;
    });
    if(!items.length){
      wrap.innerHTML='<div class="glossary-empty">No terms match “'+esc(filter)+'”. Try “bias”, “loss”, or “activation”.</div>';
      return;
    }
    wrap.innerHTML=items.map(function(g){
      return '<div class="glossary-item"><div class="glossary-term">'+esc(g.term)+'</div><div class="glossary-def">'+esc(g.def)+'</div></div>';
    }).join('');
  }

  /* ---------------- RENDER ALL ---------------- */
  function renderAll(){
    if(state.mode==='neuron') renderNeuron();
    else if(state.mode==='perceptron') renderPerc();
    else if(state.mode==='network'){ renderNetwork(); renderBoundary(); renderLoss(); updateNetStats(); }
    else if(state.mode==='activations'){ renderActCanvas(); renderActReadouts(); }
    renderInspector();
    evaluateMissions();
  }

  /* ---------------- EVENT WIRING ---------------- */
  on($('brandHome'),'click',function(){ setMode('neuron'); });
  on($('brandHome'),'keydown',function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); setMode('neuron'); } });
  qa('.mode-tab').forEach(function(btn){ on(btn,'click',function(){ setMode(btn.dataset.mode); }); });
  qa('[data-open-mode]').forEach(function(btn){ on(btn,'click',function(){ setMode(btn.dataset.openMode); }); });

  // neuron
  on($('btnPulse'),'click', firePulse);
  on($('btnNeuronReset'),'click', resetNeuron);
  qa('[data-preset]').forEach(function(b){ on(b,'click',function(){ applyNeuronPreset(b.dataset.preset); }); });
  qa('#actSeg button').forEach(function(btn){
    on(btn,'click',function(){ state.neuron.act=btn.dataset.act; state.neuronPreset='custom'; syncPresetChips(); syncActSeg(); renderNeuron(); evaluateMissions(); });
  });

  // activations
  on($('actZ'),'input',function(){ setActZ(parseFloat($('actZ').value)); });
  on($('btnShowDeriv'),'click',function(){
    state.actView.showDeriv = !state.actView.showDeriv;
    $('btnShowDeriv').setAttribute('aria-pressed', state.actView.showDeriv ? 'true' : 'false');
    renderActCanvas(); renderInspector();
  });
  (function(){
    var canvas=$('actCanvas'); if(!canvas) return;
    var dragging=false;
    on(canvas,'pointerdown',function(e){ dragging=true; try{ canvas.setPointerCapture(e.pointerId); }catch(err){} actZFromPointer(e); e.preventDefault(); });
    on(canvas,'pointermove',function(e){ if(dragging) actZFromPointer(e); });
    on(canvas,'pointerup',function(){ dragging=false; });
    on(canvas,'pointercancel',function(){ dragging=false; });
  })();

  // perceptron
  qa('[data-perc]').forEach(function(b){ on(b,'click',function(){ loadPercPreset(b.dataset.perc); }); });
  on($('percLrSlider'),'input',function(){
    state.perceptron.lr=parseFloat($('percLrSlider').value);
    $('percLrVal').textContent=fmt(state.perceptron.lr,2);
    paintRange($('percLrSlider'),'pos');
  });
  on($('percBias'),'change',function(){
    state.perceptron.useBias=!!$('percBias').checked;
    resetPercWeights();
  });
  on($('btnPercReset'),'click', resetPercWeights);
  on($('btnPercStep'),'click',function(){
    if(state.percTraining) return;
    stepPerceptron(); renderPerc(); evaluateMissions();
  });
  on($('btnPercEpoch'),'click', runPercEpoch);
  on($('btnPercTrain'),'click', startPercTraining);
  on($('btnPercStop'),'click', stopPercTraining);

  // network
  on($('btnTrain'),'click', startNetTraining);
  on($('btnStop'),'click', stopNetTraining);
  on($('btnStepNet'),'click', stepNetwork);
  on($('btnNetReset'),'click', resetNetwork);
  on($('lrSlider'),'input', function(){ state.lr=parseFloat($('lrSlider').value); $('lrVal').textContent=fmt(state.lr,2); paintRange($('lrSlider'),'pos'); });
  on($('speedSlider'),'input', function(){ state.netSpeed=parseInt($('speedSlider').value,10)||8; $('speedVal').textContent=state.netSpeed+'×'; paintRange($('speedSlider'),'pos'); });
  qa('[data-netpreset]').forEach(function(b){ on(b,'click', function(){ loadNetPreset(b.dataset.netpreset); }); });
  on($('btnAddLayer'),'click', function(){
    if(!state.net) return; var s=state.net.sizes.slice(); if(s.length>=6) return;
    s.splice(s.length-1,0,3); rebuildNet(s);
  });
  on($('btnRemoveLayer'),'click', function(){
    if(!state.net) return; var s=state.net.sizes.slice(); if(s.length<=2) return;
    s.splice(s.length-2,1); rebuildNet(s);
  });
  on($('btnAddNode'),'click', function(){
    if(!state.net) return; var s=state.net.sizes.slice(); if(s.length<=2) return;
    var li=s.length-2; if(s[li]>=8) return; s[li]++; rebuildNet(s);
  });
  on($('btnRemoveNode'),'click', function(){
    if(!state.net) return; var s=state.net.sizes.slice(); if(s.length<=2) return;
    var li=s.length-2; if(s[li]<=1) return; s[li]--; rebuildNet(s);
  });

  // missions
  on($('btnResetProgress'),'click', function(){
    if(!window.confirm('Reset all mission progress and workspaces to their starting state?')) return;
    missionEvalPaused = true;
    try {
      stopAllTraining();
      state.done={}; saveDone();
      toastMissionId = null; hideToast();
      state.actView.z = 1; state.actView.showDeriv = false;
      resetNeuron();
      state.perceptron.useBias = true;
      loadPercPreset('and');
      loadNetPreset('xor');
      if($('actZ')){ $('actZ').value = 1; $('actZVal').textContent = '1.00'; paintRange($('actZ'),'pos'); }
      if($('btnShowDeriv')) $('btnShowDeriv').setAttribute('aria-pressed','false');
      buildActToggles(); renderActCanvas(); renderActReadouts();
    } finally {
      missionEvalPaused = false;
    }
    var pick = getModeMission(state.mode);
    state.activeMission = pick ? pick.id : null;
    applyMissionTexts(pick);
    renderMissions(); renderAll();
  });
  on($('msSetup'),'click', function(){
    var m=getMission(state.activeMission);
    if(!m || !m.setup) return;
    m.setup(); renderMissions(); renderAll();
  });
  on($('msNext'),'click', function(){
    var next=nextIncompleteMission(state.activeMission);
    if(next) selectMission(next.id);
  });

  // toast
  on($('toastClose'),'click', hideToast);
  on($('toastNext'),'click', function(){
    var next=nextIncompleteMission(toastMissionId);
    hideToast();
    if(next) selectMission(next.id);
  });

  // help dialog
  function openHelp(){
    var dlg=$('helpDialog'); if(!dlg) return;
    if(dlg.showModal) { if(!dlg.open) dlg.showModal(); }
    else dlg.setAttribute('open','');
  }
  function closeHelp(){
    var dlg=$('helpDialog'); if(!dlg) return;
    if(dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  on($('btnHelp'),'click', openHelp);
  on($('btnCloseHelp'),'click', closeHelp);
  on($('helpDialog'),'click', function(e){ if(e.target===$('helpDialog')) closeHelp(); });

  // glossary
  on($('glossarySearch'),'input', function(){ renderGlossary($('glossarySearch').value); });

  // keyboard shortcuts
  document.addEventListener('keydown', function(e){
    if(e.ctrlKey || e.metaKey || e.altKey) return;
    var t=e.target;
    var tag=(t && t.tagName || '').toUpperCase();
    var typing = tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (t && t.isContentEditable);
    if(e.key==='Escape'){
      if($('helpDialog') && $('helpDialog').open) closeHelp();
      hideToast();
      return;
    }
    if(typing) return;
    var modeKeys={ '1':'neuron','2':'perceptron','3':'network','4':'activations','5':'learn' };
    if(modeKeys[e.key]){ e.preventDefault(); setMode(modeKeys[e.key]); return; }
    if(e.key==='?' ){ e.preventDefault(); openHelp(); return; }
    if(tag==='BUTTON' || tag==='A') return;
    if(e.key===' '){
      if(state.mode==='network'){ e.preventDefault(); if(state.netTraining) stopNetTraining(); else startNetTraining(); }
      else if(state.mode==='perceptron'){ e.preventDefault(); if(state.percTraining) stopPercTraining(); else startPercTraining(); }
      return;
    }
    if(e.key==='r' || e.key==='R'){
      if(state.mode==='neuron'){ resetNeuron(); }
      else if(state.mode==='perceptron'){ resetPercWeights(); }
      else if(state.mode==='network'){ resetNetwork(); }
      else if(state.mode==='activations'){ setActZ(1.0); }
    }
  });

  /* ---------------- INIT ---------------- */
  function init(){
    loadDone();
    $('missionModeLabel').textContent = MISSIONS.length+' missions · saved locally';
    buildNeuronControls();
    syncActSeg();
    buildActToggles();
    renderGlossary('');
    $('actZVal').textContent = fmt(state.actView.z,2);
    paintRange($('actZ'),'pos');
    paintRange($('percLrSlider'),'pos');
    paintRange($('lrSlider'),'pos');
    paintRange($('speedSlider'),'pos');
    state.activeMission = 'm_fire';
    applyMissionTexts(getMission('m_fire'));

    // default workspace states
    loadPercPreset('and');
    loadNetPreset('xor');

    // optional deep link: ?mode=network|perceptron|activations|learn
    var initialMode='neuron';
    try{
      var mm=new URLSearchParams(location.search).get('mode');
      if(mm && MODES.indexOf(mm)>=0) initialMode=mm;
    }catch(e){}
    if(initialMode!=='neuron'){
      setMode(initialMode); // auto-picks a mission for that mode
    } else {
      setMode('neuron', true);
    }
    renderMissions();
    renderAll();

    var rt=null;
    window.addEventListener('resize', function(){ clearTimeout(rt); rt=setTimeout(renderAll,120); });
  }

  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();

})();
