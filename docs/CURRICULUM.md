# NeuroSim Curriculum and Classroom Guide

NeuroSim was built for the first hour of neural networks. This guide turns
the five workspaces and ten missions into a ready-to-use lesson sequence for a
45–60 minute session, a CS/AI club, or self-study. No prior programming or
calculus is assumed.

## Learning objectives

By the end of a session, a learner should be able to:

1. Explain what a neuron computes: weighted sum, bias, and activation.
2. Predict how changing an input, weight, or bias moves the output.
3. Describe how a perceptron learns from mistakes and why the bias matters.
4. Explain why a single perceptron cannot solve XOR, and how a hidden layer
   with a non-linear activation can.
5. Read a loss curve, a decision boundary, and an activation function with
   its slope.
6. Connect these ideas to biological neurons and to larger neural networks.

## Suggested 45–60 minute flow

| Time | Workspace | Mission(s) | What to do | Discuss |
| --- | --- | --- | --- | --- |
| 0–5 min | Learn | — | Read the four-step learning path and the formula sheet together. | What is a model? What does "learning" mean here? |
| 5–15 min | Neuron | `m_fire`, `m_negative` | Drag inputs, weights, and bias. Load AND, OR, and NOT presets. Fire the signal. | Which slider is the volume knob? Which one shifts the threshold? Why does bias matter for NOT? |
| 15–25 min | Neuron + Perceptron | `m_and`, `m_perc_and`, `m_perc_nobias` | Build AND in the Neuron lab, then train the perceptron on AND. Turn bias updates off and watch it stall. | What does each mistake change? Why can't a line through the origin separate AND? |
| 25–35 min | Perceptron | `m_perc_xor` | Run XOR. Step examples, watch the boundary keep flipping, and read the observation box. | Why does the mistake count never stay at zero? What would you need to fix it? |
| 35–42 min | Activations | `m_relu` | Compare all six functions. Drag `z` past −0.5 and turn on the derivative overlay. | What is saturation? Why does ReLU go flat? Why do we need a non-linearity at all? |
| 42–52 min | Network | `m_xor_fail`, `m_xor_solve`, `m_circle` | First run the no-hidden-layer XOR network, then the hidden-layer network, then the Circle dataset. Edit the architecture and retrain. | What did the hidden layer add? What does the loss curve tell you before accuracy does? |
| 52–60 min | Learn | — | Search the glossary for terms from the session and review the FAQ. | What is the difference between a perceptron and a deep network? What is still the same? |

Missions can be completed in any order. Each workspace stays free to explore
even when no mission is active, so learners can linger or skip ahead.

## Mission-by-mission teacher notes

### Foundations

- **Wake the neuron (`m_fire`)** — Goal: output `a > 0.80`. Nudge weights and
  inputs up, or lower the bias. Teaching point: weights scale the inputs;
  sigmoid saturates smoothly as `z` grows.
- **Flip the sign (`m_negative`)** — Goal: output `a < 0.20` with a positive
  input present. Teaching point: a negative weight (or bias) inverts the
  signal. The NOT preset is a useful reference after the mission.

### Logic gates

- **Build an AND gate (`m_and`)** — Goal: output above 0.7 when both inputs are
  1 and below 0.35 when only one is on. Teaching point: a single neuron is a
  linear threshold unit; AND is linearly separable. The AND preset is a
  worked example.

### Activations

- **Feel the bend (`m_relu`)** — Goal: move `z` below −0.5 with ReLU selected.
  Teaching point: ReLU outputs exactly 0 for negative `z`; its slope is 0
  there. The derivative overlay makes "dead" regions visible.

### Perceptron

- **Train a perceptron (`m_perc_and`)** — Goal: finish an AND epoch with zero
  mistakes. Teaching point: the 1958 rule `w += η(y − ŷ)x` only changes
  parameters when a prediction is wrong. Step through a few mistakes first,
  then let it train.
- **Bias is not optional (`m_perc_nobias`)** — Goal: train AND with bias
  updates off for at least 10 epochs and see accuracy stay below 100%.
  Teaching point: without a bias, the decision boundary must pass through the
  origin, which cannot separate AND's single `1` at `(1,1)`.
- **The perceptron's wall (`m_perc_xor`)** — Goal: run XOR for at least 12
  epochs and observe that it never converges. Teaching point: XOR is not
  linearly separable. The perceptron updates forever without a stable line.
  This motivates hidden layers.

### Networks

- **The XOR wall (`m_xor_fail`)** — Goal: train the 2→1 network on XOR for at
  least 80 epochs and see accuracy stay at or below 75%. Teaching point:
  without a hidden layer, a network is just a perceptron with a smooth
  activation; depth without non-linearity adds nothing.
- **Hidden layer = superpower (`m_xor_solve`)** — Goal: run fresh training on
  the 2→3→1 XOR network until it reaches 100% accuracy after at least 10
  epochs. Teaching point: hidden units can build intermediate features that
  make XOR linearly separable at the output. Note that the workspace starts
  with a pretrained solution so learners can inspect a solved network; the
  mission only completes after they train it themselves.
- **Beyond XOR: the ring (`m_circle`)** — Goal: train the 2→6→1 Circle network
  to 100% accuracy. Teaching point: a 40-point ring inside another ring is a
  non-linear boundary that a 2→1 network cannot solve. Watch the loss curve
  and decision boundary bend around the inner ring.

## Concept checks and discussion prompts

- **Neuron:** If you double every weight and keep the bias, what happens to
  `z`? What happens to a sigmoid output? (It gets more confident, then
  saturates.)
- **Activations:** Why is the derivative of step zero almost everywhere? Why
  does that make it unsuitable for gradient descent?
- **Perceptron:** Why does the bias toggle reset the weights? Can a perceptron
  with no mistakes still be "wrong" on unseen data? (Yes — recall vs
  generalization, a bridge to overfitting.)
- **Backprop:** The loss is mean squared error. What does the network do when
  a prediction is already near the target? (The gradient is small; updates
  shrink.)
- **Scale:** A 2→6→1 network has 25 parameters. Modern models have billions.
  What stays the same? (Forward pass of weighted sums + activations, a loss,
  gradients, and iterative updates.)

## Extension challenges

- In the Neuron workspace, reproduce OR and NAND from the presets and explain
  in words how each weight and bias contributes.
- In the Perceptron workspace, set the learning rate very low or very high and
  observe how quickly the weights move. Does XOR still fail? Why?
- In the Network workspace, build a 2→4→1 network from scratch, train it on
  XOR, and compare its loss curve with the default 2→3→1 shape.
- Use the Circle dataset with different architectures (for example 2→2→1 vs.
  2→6→1) and record which shapes can separate the rings.
- In the Activations lab, find the `z` value where Leaky ReLU and ReLU differ
  most, and explain why the leak helps keep gradients alive.
- Write a one-paragraph explanation of the difference between the perceptron
  learning rule and gradient descent, using the observation boxes and loss
  curve as evidence.

## Assessment ideas

- **Exit ticket:** "Explain in three sentences why a single perceptron cannot
  solve XOR, and what a hidden layer adds."
- **Screenshot portfolio:** learners capture the decision boundary for the
  `m_xor_fail` and `m_xor_solve` states and annotate the difference.
- **Teach-back:** pair learners and have one walk the other through the
  Perceptron workspace using only the Step button and the observation box.

## Accessibility and classroom logistics

- The app is fully offline and stores only completed missions in the
  browser's `localStorage`; clearing site data or using **Reset** resets
  everything. No accounts are needed.
- Keyboard shortcuts: `1`–`5` switch workspaces, `Space` starts/stops training
  in Perceptron and Network, `R` resets the current workspace, `?` opens the
  help dialog, and `Esc` closes dialogs and toasts.
- Motion-sensitive users can enable the operating system's reduced-motion
  setting; confetti and the signal pulse are skipped.
- For a no-install classroom setup, copy the `dist/web/` folder (or
  `src/NeuroSim/wwwroot/`) to student machines and open `index.html` in a
  browser. The portable desktop app needs Windows 10/11 64-bit with no
  installation.
