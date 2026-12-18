// Headless test of the pure neuro core (no DOM needed).
import { readFileSync } from 'fs';

const src = readFileSync(new URL('../src/NeuroSim/wwwroot/engine.js', import.meta.url), 'utf8');
(0, eval)(src); // populates globalThis.NeuroSimCore
const C = globalThis.NeuroSimCore;
if (!C) { console.error('FAIL: NeuroSimCore not exported'); process.exit(1); }

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('FAIL  ' + name + ' ' + extra); }
}
function approx(a, b, eps = 1e-9) { return Math.abs(a - b) <= eps; }

const A = C.ACTIVATIONS;
console.log('activations:');
check('sigmoid(0)=0.5', approx(A.sigmoid.f(0), 0.5));
check('sigmoid(2)=0.8808', approx(A.sigmoid.f(2), 0.880797, 1e-6));
check('sigmoid prime (0)=0.25', approx(A.sigmoid.d(0), 0.25));
check('tanh(0)=0, tanh(1)=0.7616', approx(A.tanh.f(0), 0) && approx(A.tanh.f(1), 0.761594, 1e-6));
check('tanh prime (0)=1', approx(A.tanh.d(0), 1));
check('relu(-2)=0, relu(3)=3', A.relu.f(-2) === 0 && A.relu.f(3) === 3);
check('relu prime', A.relu.d(-2) === 0 && A.relu.d(2) === 1);
check('leaky(-2)=-0.02', approx(A.leaky.f(-2), -0.02));
check('linear identity', A.linear.f(-4.5) === -4.5 && A.linear.d(9) === 1);
check('step', A.step.f(-0.1) === 0 && A.step.f(0) === 1 && A.step.f(5) === 1);

const XOR = [{x:[-1,-1],y:0},{x:[-1,1],y:1},{x:[1,-1],y:1},{x:[1,1],y:0}];
const AND = [{x:[-1,-1],y:0},{x:[-1,1],y:0},{x:[1,-1],y:0},{x:[1,1],y:1}];

console.log('AND preset (hand weights 1.6,1.6,-1.6):');
{
  const net = C.createMLP([2,1],'sigmoid','sigmoid', C.mulberry32(1));
  net.W = [[[1.6,1.6]]]; net.B = [[-1.6]];
  check('AND accuracy 1.0', C.accuracyOf(net, AND) === 1,
    'got ' + C.accuracyOf(net, AND) + ' outs=' + AND.map(p=>C.forward(net,p.x).out[0].toFixed(3)).join(','));
}

console.log('XOR linear (2->1) must FAIL to fit (accuracy <= 0.75):');
{
  const net = C.createMLP([2,1],'sigmoid','sigmoid', C.mulberry32(7));
  const r = C.instantTrain(net, XOR, 900, 0.6);
  const acc = C.accuracyOf(net, XOR);
  check('xorlin accuracy <= 0.75', acc <= 0.75, 'acc=' + acc + ' loss=' + r.loss.toFixed(4));
}

console.log('XOR hidden (2->2->1, seed 42, 2600 epochs lr 0.55) must SOLVE:');
{
  const net = C.createMLP([2,2,1],'sigmoid','sigmoid', C.mulberry32(42));
  const r = C.instantTrain(net, XOR, 2600, 0.55);
  const acc = C.accuracyOf(net, XOR);
  check('xor accuracy 1.0', acc === 1, 'acc=' + acc + ' loss=' + r.loss.toFixed(5) +
    ' outs=' + XOR.map(p=>C.forward(net,p.x).out[0].toFixed(3)).join(','));
  check('xor loss < 0.05', r.loss < 0.05, 'loss=' + r.loss);
}

console.log('XOR deep (2->3->3->1, seed 123, 3400 epochs lr 0.55) must SOLVE:');
{
  const net = C.createMLP([2,3,3,1],'sigmoid','sigmoid', C.mulberry32(123));
  const r = C.instantTrain(net, XOR, 3400, 0.55);
  const acc = C.accuracyOf(net, XOR);
  check('xor33 accuracy 1.0', acc === 1, 'acc=' + acc + ' loss=' + r.loss.toFixed(5));
}

console.log('blank canvas training from random (seed 999) learns XOR with continued training:');
{
  const net = C.createMLP([2,3,1],'sigmoid','sigmoid', C.mulberry32(999));
  const r = C.instantTrain(net, XOR, 4000, 0.6);
  const acc = C.accuracyOf(net, XOR);
  check('blank->trained accuracy 1.0', acc === 1, 'acc=' + acc + ' loss=' + r.loss.toFixed(5));
}

console.log('param counting:');
{
  const n1 = C.countParams(C.createMLP([2,3,1],'sigmoid','sigmoid', C.mulberry32(3)));
  check('2-3-1 => 9w+4b=13', n1.weights === 9 && n1.biases === 4 && n1.total === 13, JSON.stringify(n1));
  const n2 = C.countParams(C.createMLP([2,2,1],'sigmoid','sigmoid', C.mulberry32(3)));
  check('2-2-1 => 6w+3b=9', n2.weights === 6 && n2.biases === 3 && n2.total === 9, JSON.stringify(n2));
}

console.log('relu hidden XOR trains too:');
{
  const net = C.createMLP([2,4,1],'relu','sigmoid', C.mulberry32(11));
  const r = C.instantTrain(net, XOR, 3000, 0.3);
  const acc = C.accuracyOf(net, XOR);
  check('relu xor accuracy 1.0', acc === 1, 'acc=' + acc + ' loss=' + r.loss.toFixed(5));
}

console.log('perceptron learning rule:');
{
  const p = C.createPerceptron(2);
  check('starts at zero weights and bias', p.w[0] === 0 && p.w[1] === 0 && p.b === 0);
  check('threshold at z=0 predicts 1', C.perceptronPredict(p, [0, 0]) === 1);
  p.w = [1, 1]; p.b = -1.5;
  check('AND hand weights predict correctly',
    C.perceptronPredict(p, [1, 1]) === 1 &&
    C.perceptronPredict(p, [1, 0]) === 0 &&
    C.perceptronPredict(p, [0, 1]) === 0 &&
    C.perceptronPredict(p, [0, 0]) === 0);

  const q = C.createPerceptron(2);
  q.w = [-1, -1];
  const r = C.perceptronLearnExample(q, [1, 1], 1, 0.1);
  check('mistake updates weights toward the target',
    r.updated && r.pred === 0 && r.error === 1 &&
    approx(q.w[0], -0.9) && approx(q.w[1], -0.9) && approx(q.b, 0.1),
    JSON.stringify({w:q.w, b:q.b, r:r}));
  const q2 = C.createPerceptron(2);
  const r2 = C.perceptronLearnExample(q2, [0, 1], 0, 0.1);
  check('wrong positive prediction nudges weights down',
    r2.updated && q2.w[0] === 0 && approx(q2.w[1], -0.1) && approx(q2.b, -0.1),
    JSON.stringify({w:q2.w, b:q2.b, r:r2}));
  const q3 = C.createPerceptron(2);
  q3.w = [1, 0]; q3.b = -0.5;
  const r3 = C.perceptronLearnExample(q3, [1, 0], 1, 0.1);
  check('correct prediction makes no change', !r3.updated && q3.w[0] === 1 && q3.b === -0.5);
}

console.log('perceptron convergence:');
{
  const AND01 = [{x:[0,0],y:0},{x:[1,0],y:0},{x:[0,1],y:0},{x:[1,1],y:1}];
  const OR01  = [{x:[0,0],y:0},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:1}];
  const XOR01 = [{x:[0,0],y:0},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:0}];

  const andP = C.createPerceptron(2);
  const andR = C.perceptronTrain(andP, AND01, 0.1, 50);
  check('AND converges', andR.converged && C.perceptronAccuracy(andP, AND01) === 1,
    JSON.stringify({andR, w:andP.w, b:andP.b}));

  const orP = C.createPerceptron(2);
  const orR = C.perceptronTrain(orP, OR01, 0.1, 50);
  check('OR converges', orR.converged && C.perceptronAccuracy(orP, OR01) === 1,
    JSON.stringify({orR, w:orP.w, b:orP.b}));

  const xorP = C.createPerceptron(2);
  const xorR = C.perceptronTrain(xorP, XOR01, 0.1, 200);
  check('XOR does not converge', !xorR.converged && C.perceptronAccuracy(xorP, XOR01) < 1,
    JSON.stringify({xorR, w:xorP.w, b:xorP.b}));

  const noBias = C.createPerceptron(2);
  C.perceptronTrain(noBias, AND01, 0.1, 200, false);
  check('AND without a bias cannot separate the corner',
    C.perceptronAccuracy(noBias, AND01) < 1,
    JSON.stringify({w:noBias.w, b:noBias.b}));
}

console.log('circle dataset needs a hidden layer:');
{
  const circle = C.makeCircleData(7);
  check('40 points, balanced classes',
    circle.length === 40 &&
    circle.filter(p => p.y === 1).length === 20 &&
    circle.every(p => p.x[0] > 0 && p.x[0] < 1 && p.x[1] > 0 && p.x[1] < 1));

  const linear = C.createMLP([2,1],'sigmoid','sigmoid', C.mulberry32(42));
  C.instantTrain(linear, circle, 1500, 0.5);
  check('2->1 cannot solve the circle', C.accuracyOf(linear, circle) < 1,
    'acc=' + C.accuracyOf(linear, circle));

  const hidden = C.createMLP([2,6,1],'sigmoid','sigmoid', C.mulberry32(42));
  C.instantTrain(hidden, circle, 1600, 0.5);
  check('2->6->1 solves the circle', C.accuracyOf(hidden, circle) === 1,
    'acc=' + C.accuracyOf(hidden, circle) + ' loss=' + C.lossOf(hidden, circle).toFixed(5));

  // The app's Circle preset (seed 42, default lr 0.30) must reach the
  // training auto-stop (accuracy 1 and loss < 0.01) within 1500 epochs.
  const circleApp = C.createMLP([2,6,1],'sigmoid','sigmoid', C.mulberry32(42));
  C.instantTrain(circleApp, circle, 1500, 0.30);
  check('app circle preset auto-stops by 1500 epochs',
    C.accuracyOf(circleApp, circle) === 1 && C.lossOf(circleApp, circle) < 0.01,
    'acc=' + C.accuracyOf(circleApp, circle) + ' loss=' + C.lossOf(circleApp, circle).toFixed(5));
}

console.log('network XOR preset (matching the app):');
{
  const XOR01 = [{x:[0,0],y:0},{x:[1,0],y:1},{x:[0,1],y:1},{x:[1,1],y:0}];
  const net = C.createMLP([2,3,1],'sigmoid','sigmoid', C.mulberry32(42));
  C.instantTrain(net, XOR01, 2500, 0.55);
  check('2-3-1 seed 42 pretrains XOR to 100% with loss < 0.01',
    C.accuracyOf(net, XOR01) === 1 && C.lossOf(net, XOR01) < 0.01,
    'acc=' + C.accuracyOf(net, XOR01) + ' loss=' + C.lossOf(net, XOR01).toFixed(5));
  C.instantTrain(net, XOR01, 24, 0.30);
  check('continuing to train keeps the XOR solution',
    C.accuracyOf(net, XOR01) === 1 && C.lossOf(net, XOR01) < 0.01,
    'acc=' + C.accuracyOf(net, XOR01) + ' loss=' + C.lossOf(net, XOR01).toFixed(5));
  const fail = C.createMLP([2,1],'sigmoid','sigmoid', C.mulberry32(7));
  C.instantTrain(fail, XOR01, 80, 0.30);
  check('2-1 xor_fail preset stays at or below 75% after 80 epochs',
    C.accuracyOf(fail, XOR01) <= 0.75, 'acc=' + C.accuracyOf(fail, XOR01));
}

console.log('helpers:');
{
  check('fmtS(0) has no sign', C.fmtS(0) === '0.00', C.fmtS(0));
  check('fmtS positive/negative', C.fmtS(1.2) === '+1.20' && C.fmtS(-1.2) === '-1.20');
  const net = C.createMLP([2,1],'sigmoid','sigmoid', C.mulberry32(1));
  net.W = [[[1.6,1.6]]]; net.B = [[-1.6]];
  check('lossOf matches a hand-computed MSE', approx(C.lossOf(net, AND), 0.02118, 1e-4),
    C.lossOf(net, AND).toFixed(5));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
