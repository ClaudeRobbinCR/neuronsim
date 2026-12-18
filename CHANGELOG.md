# Changelog

All notable changes to NeuroSim are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-18

The first public release. Everything below ships in this version.

### Added

- **Neuron workspace** with a live signal-flow diagram, input/weight/bias
  sliders, sigmoid/ReLU/tanh/step activations, presets (AND, OR, NOT, all off),
  a live equation, an activation curve with the current `z` marker, and a
  fire-signal animation.
- **Perceptron workspace** with the classic mistake-driven learning rule,
  Step / Run epoch / Train / Stop controls, learning-rate and bias toggles,
  a live decision-boundary map, a mistakes-per-epoch history chart, an
  observation box that explains each nudge, and an example table.
- **Network builder** with dense layers, add/remove hidden layers and neurons,
  AND/OR/XOR presets, a pretrained XOR demo, an XOR-without-hidden-layer
  counterexample, a deeper network, and a **Circle** dataset that needs a
  hidden layer. Includes step-epoch training, adjustable learning rate and
  speed, a decision-boundary map, and a loss curve.
- **Activations lab** comparing sigmoid, tanh, ReLU, Leaky ReLU, linear, and
  step on one plot, with direct plot dragging, a derivative (slope) overlay,
  per-function readouts, and plain-English notes on when each matters.
- **Learn workspace** with a four-step learning path, a six-formula sheet,
  key ideas, a biological-to-artificial mapping, a searchable glossary, and a
  beginner FAQ.
- **Ten guided missions** grouped into Foundations, Logic gates, Activations,
  Perceptron, and Networks. Each mission has a goal, a teaching hint, live
  progress, completion confetti, a toast with a next-mission action, and
  localStorage progress saving.
- **Adaptive inspector** that shows the values relevant to the current
  workspace, plus a live mission status panel with "Set up workspace" and
  "Next mission" actions.
- Keyboard shortcuts (`1`–`5`, `Space`, `R`, `?`, `Esc`), a help dialog with
  shortcuts and privacy notes, reduced-motion support, and ARIA labels.
- Open-source project files: MIT license, contributing guide, code of conduct,
  security policy, changelog, issue/PR templates, CI, and a release workflow.
- `docs/CURRICULUM.md` with a classroom guide and `docs/DESIGN.md` with design
  notes and architecture.
- `dist/NeuroSim-web.zip` packaging the offline web version alongside
  `dist/NeuroSim.zip` for the desktop app.

### Changed

- `build.ps1` only creates a Desktop shortcut when `-Shortcut` is passed;
  `BUILD.bat` passes the flag for the double-click workflow.
- Network XOR preset is pretrained with learning rate 0.55 so it reaches a
  clean 100% solution (loss below 0.01) with a recorded loss history.
- README rewritten as a public project landing page with screenshots.
- Design notes moved from `docs/PLAN.md` to `docs/DESIGN.md`.

### Fixed

- `fmtS(0)` no longer prints `+0.00`.
- The AND-gate mission evaluates the two-input gate independently of the
  unused third input.
- Network Reset keeps a custom architecture instead of falling back to XOR.
- The inspector no longer shows neuron values while another workspace is open.
- Switching workspaces stops any running training loop.
- Resetting progress also resets the workspaces so old state cannot
  re-complete missions unexpectedly.

[1.0.0]: https://github.com/ClaudeRobbinCR/neuronsim/releases/tag/v1.0.0
