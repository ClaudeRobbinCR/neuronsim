# NeuroSim

[![CI](https://github.com/ClaudeRobbinCR/neuronsim/actions/workflows/ci.yml/badge.svg)](https://github.com/ClaudeRobbinCR/neuronsim/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**A free, offline, hands-on lab for learning how neurons, perceptrons, and tiny neural networks work.**

No accounts, no installs, no internet, no telemetry. Open it, drag a few sliders, train a perceptron, and watch a network bend its decision boundary.

![NeuroSim neuron workspace](docs/screenshots/neuron.png)

NeuroSim is designed for first-time learners. Every number is real math computed in your browser, and every control changes something you can see immediately. Nothing is pre-recorded, faked, or sent anywhere.

## What you can explore

### One neuron, live

The **Neuron** workspace shows the whole math of a neuron at a glance:

```text
z = w1·x1 + w2·x2 + w3·x3 + b        a = f(z)
```

Drag inputs, weights, and bias and watch the signal-flow diagram, the live equation, and the activation curve update together. Switch between sigmoid, ReLU, tanh, and step activations, fire a signal pulse through the neuron, or load the AND, OR, and NOT presets.

### Teach a perceptron

| Perceptron workspace | Network builder |
| --- | --- |
| ![Perceptron workspace after learning AND](docs/screenshots/perceptron.png) | ![Network builder showing a network that solved XOR](docs/screenshots/network.png) |

The **Perceptron** workspace is the original 1958 learning machine — no calculus required:

- Step through one example, run a whole epoch, or press **Train**.
- Every mistake nudges the weights and bias with `w ← w + η(y − ŷ)x`.
- Watch the decision boundary move, the mistake chart fall to zero, and the example table update.
- Turn off the bias to see why a line stuck through the origin can't separate AND.
- Try XOR to see the wall that a single perceptron can never climb.

The **Network** workspace stacks neurons into dense layers and trains them with real backpropagation:

- Start with pretrained XOR, a XOR counterexample with no hidden layer, AND, OR, a deeper 2-3-2-1 network, or the **Circle** dataset (a ring of points that only a hidden layer can separate).
- Add or remove hidden layers and neurons, then reset while keeping your custom shape.
- Step a single epoch, or train continuously with adjustable learning rate and speed.
- Watch the decision boundary, loss curve, live network diagram, epoch counter, parameter count, and accuracy update as it learns.

### See why activations matter

| Activations lab | Learn workspace |
| --- | --- |
| ![Activations lab comparing six functions with slopes shown](docs/screenshots/activations.png) | ![Learn workspace with a learning path, formula sheet, glossary, and FAQ](docs/screenshots/learn.png) |

The **Activations** lab plots sigmoid, tanh, ReLU, Leaky ReLU, linear, and step on the same axes. Drag anywhere on the plot to move `z`, compare `f(z)` and the slope `f′(z)`, and toggle the dashed derivative overlay. It is the quickest way to see saturation, dead ReLU, and why a linear-only stack adds no power.

The **Learn** workspace is the big picture in one place: a four-step learning path, a six-line formula sheet, key ideas, a biological-to-artificial mapping, a searchable glossary of 20 terms, and a beginner FAQ.

## 10 guided missions

Missions sit in the left rail. Pick one, and the workspace shows a goal, a live progress bar, and a hint that teaches without giving the answer away. Completion is checked automatically, celebrated, saved locally, and added to your mission progress.

| Group | Mission | Your goal |
| --- | --- | --- |
| Foundations | **Wake the neuron** | Make the output `a` greater than 0.80. |
| Foundations | **Flip the sign** | Push the output below 0.20 using a negative weight. |
| Logic gates | **Build an AND gate** | Fire when both inputs are 1, and stay quiet when only one is on. |
| Activations | **Feel the bend** | In the Activations lab, move `z` below −0.5 and see ReLU flatten at 0. |
| Perceptron | **Train a perceptron** | Train the AND dataset until an epoch finishes with zero mistakes. |
| Perceptron | **Bias is not optional** | Train AND with bias updates off for at least 10 epochs and see accuracy get stuck. |
| Perceptron | **The perceptron's wall** | Run XOR for at least 12 epochs; it keeps updating but never separates the classes. |
| Networks | **The XOR wall** | Train the no-hidden-layer XOR network for at least 80 epochs and watch it stay stuck. |
| Networks | **Hidden layer = superpower** | Train the hidden-layer XOR network to 100% accuracy. |
| Networks | **Beyond XOR: the ring** | Train the Circle dataset to 100% accuracy. |

Missions with a specific setup show a **Set up workspace** button. **Next mission →** moves you along, and **Reset** clears all progress and resets every workspace to its starting state. Progress is stored only in your browser's `localStorage`.

## Run it

### Option 1 — Portable Windows app

Download `NeuroSim.zip` from the [latest release](https://github.com/ClaudeRobbinCR/neuronsim/releases), unzip it anywhere, and double-click **NeuroSim.exe**.

- Windows 10/11, 64-bit.
- No installation and no internet needed at runtime: it uses .NET Framework 4.8 and the Microsoft Edge WebView2 Runtime, both included with Windows 10/11.
- The whole UI is embedded in the executable. Nothing is installed; settings and progress stay in your browser profile.
- The executable is unsigned, so Windows SmartScreen may show a "Windows protected your PC" prompt. Choose **More info → Run anyway** if you downloaded it from this repository.

### Option 2 — Web version, no install

Open [`src/NeuroSim/wwwroot/index.html`](src/NeuroSim/wwwroot/index.html) directly in Edge, Chrome, or Firefox. It works straight from `file://`, fully offline. After building, `dist/web/index.html` is an identical copy, and `dist/NeuroSim-web.zip` packages those files for sharing.

### Option 3 — Build from source

Prerequisites: Windows with the [.NET SDK](https://dotnet.microsoft.com/download) 6.0 or newer for the desktop build, and [Node.js](https://nodejs.org/) 18+ (or [Bun](https://bun.sh/)) for tests.

```powershell
git clone https://github.com/ClaudeRobbinCR/neuronsim.git
cd neuronsim

.\build.ps1            # builds dist\app\NeuroSim.exe, dist\web\index.html, dist\NeuroSim.zip, dist\NeuroSim-web.zip
.\build.ps1 -Shortcut  # same, plus a Desktop shortcut
```

The first desktop build restores the WebView2 NuGet package, so it needs internet access once. `BUILD.bat` is a double-click wrapper that passes `-Shortcut`.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `1` – `5` | Switch workspaces: Neuron, Perceptron, Network, Activations, Learn |
| `Space` | Start / stop training in the Perceptron and Network workspaces |
| `R` | Reset the current workspace |
| `?` | Open the About & shortcuts dialog |
| `Esc` | Close dialogs and dismiss the mission toast |

You can also deep-link a workspace with `?mode=neuron`, `?mode=perceptron`, `?mode=network`, `?mode=activations`, or `?mode=learn`.

## Real math, zero dependencies

There are no frameworks, no CDNs, and no build step for the web app. The interface is plain HTML, CSS, SVG, and Canvas, and it runs the same way from a USB stick or a school computer.

- **Activations:** sigmoid, tanh, ReLU, Leaky ReLU, linear, and step, each with its derivative.
- **Perceptron:** step threshold (`z ≥ 0 → 1`) and the classic mistake-driven update, applied one example at a time.
- **Networks:** dense layers, forward pass, mean squared error, and backpropagation with gradient descent (one example at a time). Training is deterministic for every preset because each network starts from a fixed seed.
- **Pretrained XOR:** the XOR preset starts from a recorded 2,500-epoch training run (loss 0.0029, 100% accuracy) so learners can press **Train** and watch a solved network stay stable. The XOR-wall and Circle missions require fresh training of their own.
- **Datasets:** 0/1 logic gates (AND, OR, NAND, XOR) for the perceptron and network, plus a seeded 40-point Circle dataset (20 inner points of class 1, 20 outer points of class 0) for the network.
- **Tested core:** `engine.js` is pure math with no DOM, shared by the UI and a headless test suite of 39 checks.

This is a teaching lab, not a production ML library. The tiny networks use sigmoid hidden units and train with simple online gradient descent. They show the same core ingredients as real systems — parameters, activations, loss, derivatives, and backpropagation — at a scale where every number fits on screen.

## Privacy

NeuroSim is completely offline.

- No network requests, analytics, tracking, or accounts.
- The only data stored is your completed mission list, under the `localStorage` key `neurosim_done`.
- In the desktop app, the UI is extracted from the executable to `%LOCALAPPDATA%\NeuroSim\wwwroot` and served locally through a virtual WebView2 host (`app.local`). DevTools, the status bar, and default context menus are disabled in the shell.

## Project structure

```text
src/NeuroSim/wwwroot/
  index.html            single-page shell for all five workspaces
  style.css             design system and responsive layout
  engine.js             pure math: activations, MLP, backprop, perceptron, datasets
  app.js                UI state, rendering, training loops, missions, glossary
  icon.svg              app icon and favicon
src/NeuroSim/
  Program.cs            WinForms + WebView2 desktop host (DPI-aware, single instance)
  NeuroSim.csproj       .NET Framework 4.8 project; embeds wwwroot into the exe
  icon.ico              Windows app icon
tests/
  engine.test.mjs       39 headless checks for the math engine
  syntax.check.mjs      parses engine.js and app.js without a browser
docs/
  DESIGN.md             goals, design system, architecture, and decisions
  MISSIONS.md           how to add missions, presets, and workspaces
  CURRICULUM.md         classroom guide and lesson ideas
  screenshots/          images used in this README
build.ps1 / BUILD.bat   one-command Windows build
.github/                CI, release workflow, issue and PR templates
```

## For teachers and self-learners

Start with [docs/CURRICULUM.md](docs/CURRICULUM.md) for a ready-to-use lesson sequence, learning objectives, discussion prompts, and extension challenges. It pairs each mission with the workspace and concept it teaches, so NeuroSim can be used for a single 45–60 minute session, a CS/AI club, or self-study.

## Tests

```powershell
npm test              # engine tests + syntax checks (Node 18+)
# or without Node:
bun tests/engine.test.mjs
bun tests/syntax.check.mjs
```

If you change math or add a dataset, add a focused test. If you change UI behavior, update `docs/MISSIONS.md` or `docs/DESIGN.md` when relevant and include a screenshot for visible changes.

## Contributing

Contributions of every size are welcome — new missions, clearer explanations, accessibility improvements, translations, bug reports, and small math or UI fixes.

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, style, and pull request guidance.
- See [docs/MISSIONS.md](docs/MISSIONS.md) for the mission template and design rules.
- Report bugs and ideas with the issue templates.
- By participating, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
- Please report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 ClaudeRobbinCR
