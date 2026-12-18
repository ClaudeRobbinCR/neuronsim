# NeuroSim Design Notes

This document explains what NeuroSim is trying to be, how the interface is put
together, and how the code is organized. It is the reference for anyone
changing the UI or adding a workspace. For step-by-step recipes, see
[MISSIONS.md](MISSIONS.md).

## 1. Goals and constraints

NeuroSim is a learning lab for the first hour of neural networks. A learner
should leave understanding:

- what a neuron computes: weighted sum, bias, activation;
- how a perceptron learns from its mistakes, and why a single one cannot
  solve XOR;
- why non-linear activations and hidden layers matter;
- what loss, derivatives, and backpropagation are doing;
- that these ideas are real math, not magic.

The product constraints shape every decision:

| Constraint | What it means in practice |
| --- | --- |
| Offline | Zero network requests at runtime. Works from `file://` or the desktop exe. |
| Zero web dependencies | No frameworks, CDNs, bundlers, or build step. Plain HTML/CSS/JS + SVG/Canvas. |
| Fast on low-end PCs | Small DOM, tiny Canvas/SVG scenes, short training loops, no heavy assets. |
| Two deliverables, one UI | A single-file portable Windows app (net48 WinForms + WebView2) and a web build (`dist/web/index.html`). |
| Easy to extend | Missions, presets, and glossary entries are plain data objects. The math engine is separate and tested. |
| Safe for classrooms | No accounts, ads, analytics, or external links inside the app; progress stays in local storage. |

## 2. Design principles

1. **Direct manipulation first.** Sliders, presets, and draggable plots change
   the live diagram, equation, or graph in the same frame. There is no "Run"
   button needed to see what a value means.
2. **Real numbers only.** Every readout is computed from the current state.
   Nothing is pre-recorded, mocked, or timed to look good. The pretrained XOR
   preset is a genuine 2,500-epoch training result, and its loss history is the
   recorded curve from that run.
3. **One idea per workspace.** The five workspaces answer five separate
   questions: What is a neuron? How does a perceptron learn? How do layers
   help? Why do activations matter? How does it all fit together?
4. **Guided, not gated.** Missions give a goal, a hint, and live feedback, but
   every workspace is always free to explore. A learner can ignore the mission
   list entirely.
5. **Teach in small pieces.** A control gets a label, a live number, and at
   most one or two sentences of explanation. Hints teach the idea without
   spoiling the exact answer.
6. **A consistent instrument feel.** Dark lab theme, monospace numbers,
   uppercase micro-labels, rounded panels, semantic colors. Controls look and
   behave the same everywhere.
7. **Accessible and responsive by default.** Every interactive control is a
   real button, input, or checkbox; focus is visible; the canvas plot is
   mirrored by a slider; training can be stopped; reduced-motion users skip
   confetti and pulses.

## 3. Design system

Tokens live at the top of `src/NeuroSim/wwwroot/style.css`.

### Color

| Token | Value | Meaning |
| --- | --- | --- |
| `--bg` | `#0C1018` | Page background |
| `--bg-panel` | `#141A26` | Panels |
| `--bg-panel2` | `#182033` | Nested surfaces, active items |
| `--bg-inset` | `#0A0F19` | Inset fields and formulas |
| `--line` / `--line-strong` | `#26314D` / `#3A4A72` | Borders |
| `--text` / `--muted` / `--faint` | `#EDF1FA` / `#9AA8C8` / `#6F7DA3` | Type hierarchy |
| `--cyan` | `#2DD4E4` | Positive weights, inputs, class 1, focus |
| `--rose` | `#FB7185` | Negative weights, mistakes |
| `--violet` | `#A78BFA` | Sums, hidden neurons, class 0 |
| `--amber` | `#FBBF24` | Bias, current marker, plot cursor |
| `--green` | `#4ADE80` | Correct predictions, convergence, success |

Colors always carry the same meaning. A negative weight is rose on the neuron
diagram, on the perceptron diagram, and in the network builder. If a new
component needs a new color, it probably needs an existing semantic token.

### Type and spacing

- UI font: `"Segoe UI Variable", "Segoe UI", system-ui, ...`
- Numeric/data font: `"Cascadia Mono", "Consolas", ui-monospace`
- Base size is 15px; micro-labels are 10–11px uppercase with letter spacing;
  readouts use tabular numbers so they do not jitter while training.
- Spacing follows a 4/8px rhythm. Panels use `--radius: 14px`, controls
  8–10px. Interactive elements transition with `--trans` (160ms).

### Layout

- **Top bar:** brand, five workspace tabs, mission progress pill, help button.
- **Three-column workspace:** mission rail (left), stage (center), inspector +
  mission status + about (right).
- **Breakpoints:**
  - `≤ 1400px`: narrower side rails, lesson/glossary grids drop to 2 columns.
  - `≤ 1320px`: brand tag hides, tabs tighten.
  - `≤ 1120px`: single column; the stage comes first, then missions, then
    inspector panels in a two-column grid.
  - `≤ 960px`: top bar wraps and the workspace tabs become a horizontally
    scrollable strip with a hidden scrollbar.
  - `≤ 800px`: single-column inspector/lesson grids, stacked stage header.
- **Motion:** pulse and confetti are skipped entirely under
  `prefers-reduced-motion: reduce`.

## 4. Architecture

```text
src/NeuroSim/wwwroot/
  index.html    semantic shell for all five workspaces + help dialog + toast
  style.css     tokens, components, responsive rules
  engine.js     pure math (no DOM); exposes globalThis.NeuroSimCore
  app.js        state, DOM rendering, canvases/SVG, training timers, missions
  icon.svg      favicon and logo mark
src/NeuroSim/
  Program.cs    WinForms shell; extracts embedded wwwroot, hosts via WebView2
  NeuroSim.csproj  net48, embeds wwwroot/* into the exe
tests/
  engine.test.mjs   headless checks of engine.js
  syntax.check.mjs  parses engine.js and app.js
build.ps1 / BUILD.bat
```

Two deliberate choices keep the app dead simple:

- **Classic scripts, no ES modules.** `engine.js` and `app.js` load as normal
  `<script>` tags, so the UI works when `index.html` is opened from `file://`
  (ES modules would hit CORS restrictions). Both use ES5-style `var` and
  `function` for consistency and maximum browser/runtime compatibility.
- **No DOM in `engine.js`.** The math engine can be evaluated by any JS runtime.
  Tests do `(0, eval)(readFileSync('engine.js'))` and inspect
  `globalThis.NeuroSimCore`. `app.js` owns all state and rendering.

### Engine API (`window.NeuroSimCore`)

- `ACTIVATIONS`, `ACT_KEYS` — six functions keyed as `sigmoid`, `tanh`, `relu`,
  `leaky`, `linear`, `step`. Each has `name`, `short`, `color`, `f(z)`, `d(z)`,
  `formula`, `range`, `deriv`, `about`, `best`, `watch`.
- `clamp`, `lerp`, `fmt`, `fmtS`, `mulberry32` — helpers.
- `createMLP(sizes, hiddenAct, outAct, rng)` — dense network
  `{sizes, hiddenAct, outAct, W[l][j][i], B[l][j]}`. Weights are initialised
  with a seeded random generator for reproducibility.
- `forward(net, x)` — `{zs, acts, out}` where `acts[0]` is the input and
  `acts[last]` is the output layer.
- `trainEpoch(net, data, lr)` — one pass of online gradient descent with mean
  squared error; returns the epoch's mean loss.
- `accuracyOf(net, data)` — fraction correct using a 0.5 threshold (0 for tanh
  output layers).
- `lossOf(net, data)`, `countParams(net)`, `predictClass(net, x)`.
- `instantTrain(net, data, epochs, lr)` — convenience loop returning
  `{epochs, hist, loss}`.
- `createPerceptron(n)`, `perceptronSum(p, x)`, `perceptronPredict(p, x)` —
  `z >= 0 → 1`, otherwise `0`.
- `perceptronLearnExample(p, x, y, lr, updateBias)` — applies
  `w += lr·(y − ŷ)·x` and optionally `b += lr·(y − ŷ)` only when wrong; returns
  `{pred, error, updated, z}`.
- `perceptronEpoch`, `perceptronAccuracy`, `perceptronTrain`.
- `makeCircleData(seed)` — 40 seeded points alternating inner (class 1) and
  outer (class 0) rings around (0.5, 0.5).

### App state and rendering (`app.js`)

- `state` holds the current `mode`, neuron values, activation-lab view,
  perceptron state (`w`, `b`, `lr`, `epoch`, `history`, `index`, `last`,
  `useBias`, `preset`), network state (`net`, `netPreset`, `netData`,
  `netEpoch`, `netLoss`, `netLossHist`, `netPretrained`, `lr`, `netSpeed`),
  and `done` (mission completion map).
- `setMode(mode, keepMission)` stops all training, toggles tabs and views, and
  picks the first incomplete mission for the target workspace (or none for
  Learn), unless a mission is already active and `keepMission` is true.
- Every mutation path calls `evaluateMissions()`, which checks all missions,
  saves newly completed ones to `localStorage` (`neurosim_done`), shows the
  toast, and refreshes progress. `missionEvalPaused` suppresses evaluation
  during bulk resets.
- `renderAll()` dispatches to the active workspace renderer, then
  `renderInspector()` and `evaluateMissions()`. Workspaces also update their
  own part of the inspector directly when the user changes a control.
- Canvas sizes are set in CSS pixels with `setupCanvas()`, which multiplies by
  `devicePixelRatio` and caps widths only when hidden (`≥ 300px`). This keeps
  charts crisp on HiDPI displays and avoids zero-size canvases.
- Training timers:
  - **Perceptron:** one example every ~170ms, so learners can read each nudge.
    Training auto-stops when an epoch has zero mistakes, at 24 epochs for XOR,
    at 20 epochs for AND with bias updates off, and at 200 epochs otherwise.
  - **Network:** `netSpeed` epochs (default 8) every 30ms. Auto-stop triggers
    when accuracy is 1, loss is below 0.01, and at least 20 epochs have run.
    The pretrained XOR solution has loss 0.0029, so pressing Train on it
    completes the mission and stops cleanly.

### Presets and determinism

All seeded networks use `mulberry32`:

| Preset | Shape | Seed | Notes |
| --- | --- | --- | --- |
| XOR (solved) | 2 → 3 → 1 | 42 | Pretrained 2,500 epochs at lr 0.55; loss 0.0029, accuracy 100% |
| XOR (no hidden) fails | 2 → 1 | 7 | Best accuracy stays at 75% |
| AND / OR | 2 → 1 | 1 / 2 | Linearly separable gates |
| Circle (needs hidden) | 2 → 6 → 1 | 42 | 40 points; default lr 0.30 reaches auto-stop around epoch 1,455 |
| Deeper | 2 → 3 → 2 → 1 | 77 | Shows depth |

Perceptron datasets use 0/1 inputs: AND, OR, NAND, XOR. Starting weights are
always zero and reset when the dataset or bias toggle changes.

### Desktop host (`Program.cs`)

- .NET Framework 4.8 WinForms with Per-Monitor-V2 DPI awareness.
- All `wwwroot/*` files are embedded into the exe as manifest resources,
  extracted to `%LOCALAPPDATA%\NeuroSim\wwwroot` on launch, and mapped to the
  virtual host `https://app.local` for WebView2.
- DevTools, the status bar, and default context menus are disabled; zoom stays
  enabled for accessibility. A single-instance mutex prevents duplicate
  windows.
- `build.ps1` compiles to `dist\app`, trims `.pdb`/`runtimes`/WPF WebView2 DLLs,
  copies `wwwroot` to `dist\web`, and zips the app to `dist\NeuroSim.zip` and
  the web files to `dist\NeuroSim-web.zip`. `-Shortcut` is opt-in; `BUILD.bat`
  passes it.

## 5. Motion and feedback

- **Pulse ("Fire signal"):** a dot travels inputs → sum → activation → output
  over 700ms; skipped for reduced-motion users.
- **Pulse/mistake feedback:** perceptron observation box states whether the
  example was correct or which parameters were nudged, with `η(y − ŷ)` shown.
- **Confetti:** short celebratory canvas burst when a mission completes; removed
  automatically and skipped for reduced-motion users.
- **Toast:** bottom-center confirmation with a **Next mission →** button when
  another incomplete mission exists; auto-dismisses after 9 seconds.
- **Charts:** perceptron history colors zero-mistake epochs green and mistakes
  amber. Network loss is green. Decision boundaries use violet for class 0
  and cyan for class 1.

## 6. Decisions log

- **2026-12 — Learning-lab direction.** The UI is a workspace plus guided
  missions, not a pure level game and not a generic dashboard. The canvas is
  the hero; panels are docked instruments.
- **2026-12 — Offline first.** No frameworks or external assets. Classic
  scripts instead of ES modules so `file://` works everywhere.
- **2026-12 — Pure engine.** Keep math free of DOM code so it can be verified
  headlessly and reused from UI and tests.
- **2026-12 — Five workspaces.** Neuron, Perceptron, Network, Activations,
  Learn. Perceptron was added as its own workspace because the 1958 learning
  rule is conceptually distinct from gradient descent and deserves direct
  stepping controls.
- **2026-12 — Mission checks evaluate real state.** Goals are computed from
  the same state the UI displays. "Set up workspace" exists only where the
  mission needs a specific preset or setting (perceptron bias/XOR and network
  presets). Resetting progress also resets workspaces so stale state cannot
  immediately re-complete missions.
- **2026-12 — Pretrained XOR is a recorded run.** The preset starts from a real
  2,500-epoch training history so the loss curve and accuracy are immediately
  meaningful; the XOR-solve mission requires training it further
  (`!netPretrained && netEpoch > 10`) to earn completion.
- **2026-12 — Opt-in shortcut.** `build.ps1` never touches the Desktop unless
  `-Shortcut` is passed; CI and release builds stay clean.

## 7. Known limits and future ideas

- Networks are tiny and CPU-only by design. Sigmoid hidden units are used for
  simple gradient behavior; backprop uses one example at a time.
- There is no save/share of custom networks beyond mission progress.
- Activations can be toggled and dragged, but the canvas itself is not
  keyboard-focusable; the `z` slider provides the same control via keyboard.
- Ideas that fit the architecture: additional datasets (spirals, moons) with
  new tests, direct weight dragging on network edges, a "confusion matrix"
  panel, translated UI strings, and more missions built on existing state.
