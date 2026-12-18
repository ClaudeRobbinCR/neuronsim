# Mission and Workspace Authoring Guide

Missions and workspaces are plain data and functions in
`src/NeuroSim/wwwroot/app.js`, so adding a new learning goal takes a few
minutes. Keep this guide updated whenever you add a mission, preset, or
workspace.

## Adding a mission

Missions live in the `MISSIONS` array in `app.js`. Order matters: it controls
the grouping in the left rail and which mission **Next mission →** picks.
Copy this template:

```js
{
  id: 'm_unique_id',                 // unique; also the localStorage key in neurosim_done
  group: 'Perceptron',                // group heading in the mission rail
  mode: 'perceptron',                 // workspace to open: neuron | perceptron | network | activations | learn
  title: 'Short imperative',          // e.g. "Train a perceptron"
  desc: 'One line for the list.',
  goal: 'What exactly must be true (shown in mission status).',
  hint: 'A nudge that teaches the idea without giving away the answer.',
  setup: function(){                  // optional; powers the "Set up workspace" button
    state.perceptron.useBias = true;
    loadPercPreset('and');
  },
  check: function(s){                 // true = completed; must not pass by accident
    var p = s.perceptron;
    return p.preset === 'and' && p.history.some(function(h){ return h.mistakes === 0; });
  },
  progress: function(s){              // 0..1 for the progress bar
    var p = s.perceptron;
    if (p.preset !== 'and') return 0;
    if (p.history.some(function(h){ return h.mistakes === 0; })) return 1;
    return clamp(p.epoch / 10, 0, 0.9);
  },
  statusText: function(s){            // live readout shown until the mission is complete
    return 'epoch ' + s.perceptron.epoch;
  }
}
```

Field notes:

- **`id`** becomes a key in `localStorage.neurosim_done`. Never rename an
  existing ID without accepting that saved progress for it will be lost.
- **`setup`** is optional and only needed when the mission requires a specific
  preset or setting. It should reset to a clean, known state for that mission.
- **`check`** runs after every state mutation via `evaluateMissions()` and must
  be safe to call at any time (guard against null networks, empty tethers, and
  non-finite values). A mission completes once and stays complete until the
  user resets progress.
- **`progress`** should be monotonic within a sensible attempt and return a
  number between 0 and 1. `clamp` is available from `NeuroSimCore`.
- **`statusText`** should show live evidence toward the goal (epochs, accuracy,
  values), not duplicate the goal text.
- **Groups:** all missions with the same `group` string are rendered under one
  heading in array order. Choose a group name that fits the curriculum
  (Foundations, Logic gates, Activations, Perceptron, Networks, ...).

### State passed to `check` / `progress` / `statusText`

- `s.neuron` — `{x:[3], w:[3], b, act, z, a, terms:[3]}`; updated by
  `computeNeuron()` inside every `renderNeuron()`.
- `s.actView` — `{selected:[keys], z, showDeriv}` for the Activations lab.
- `s.perceptron` — `{preset, data, w:[2], b, lr, epoch, mistakes, history,
  index, last, useBias}`. `history` is a list of `{epoch, mistakes}` and
  `last` (if present) is `{index, x, y, z, pred, error, updated}`.
- `s.net` — current MLP (`{sizes, W, B, ...}`) or `null`.
- `s.netPreset` — preset key (`and`, `or`, `xor`, `xor_fail`, `circle`,
  `deep`) or `'custom'` after editing layers/neurons.
- `s.netData` — `[{x:[x1,x2], y}]`; `s.netEpoch`, `s.netLoss`,
  `s.netLossHist`, `s.netPretrained`.
- `s.done` — `{[missionId]: true}`.

Call `evaluateMissions()` after any UI change that could satisfy a check
(`renderNeuron`, `renderPerc`, `updateNetStats`, `renderActReadouts`, and
training ticks already do this). If you need to mutate several workspaces in a
row without triggering missions on half-reset state, wrap the block in
`missionEvalPaused = true; ... missionEvalPaused = false;` and call
`evaluateMissions()` once at the end (see the reset-progress handler).

### Current missions

| ID | Group | Mode | Goal / check | Setup |
| --- | --- | --- | --- | --- |
| `m_fire` | Foundations | neuron | `a > 0.80` | — |
| `m_negative` | Foundations | neuron | `a < 0.20` and some input `> 0.5` | — |
| `m_and` | Logic gates | neuron | `(1,1) > 0.7`, `(1,0)/(0,1) < 0.35`, `(0,0) < 0.2` | — |
| `m_relu` | Activations | activations | `z < -0.5` (ReLU is flat at 0) | — |
| `m_perc_and` | Perceptron | perceptron | AND epoch with 0 mistakes | — |
| `m_perc_nobias` | Perceptron | perceptron | AND, bias updates off, `epoch >= 10`, accuracy `< 1` | bias off + AND |
| `m_perc_xor` | Perceptron | perceptron | XOR, `epoch >= 12`, accuracy `< 1` | XOR |
| `m_xor_fail` | Networks | network | `xor_fail`, `epoch >= 80`, accuracy `<= 0.75` | `xor_fail` preset |
| `m_xor_solve` | Networks | network | `!netPretrained`, `epoch > 10`, accuracy `1` | `xor` preset |
| `m_circle` | Networks | network | `circle`, `!netPretrained`, `epoch > 20`, accuracy `1` | `circle` preset |

`m_xor_solve` deliberately excludes the pretrained state: the button sets up a
solved network so the learner can watch it train, but completion requires
actually running training on it.

## Adding a dataset or preset

### Perceptron dataset

1. Add an entry to `percDatasets()` with `{short, data:[{x:[x1,x2], y}], note}`.
2. Add a chip in `index.html` inside `#percPresets`:
   `<button class="chip" data-perc="name">NAME</button>`.
   `loadPercPreset` and the chip wiring are generic.
3. If the dataset should auto-stop differently during **Train**, update the
   limit logic in `startPercTraining()` and add a note case in
   `renderPercHistory()` if it teaches something specific.
4. Add a focused engine test for convergence or non-convergence.

### Network preset

1. Add an entry to `netDatasets()` in `app.js`:
   `{name: {data, sizes, out:'sigmoid', note:'...'}}`.
2. Add a seed to `netSeed(name)` so runs are reproducible.
3. Add a chip in `index.html` inside the network `PRESET` row:
   `<button class="chip" data-netpreset="name">Label</button>`.
4. Presets train from scratch by default. Avoid pre-training unless the
   learning point is to inspect a solved network (as with XOR); if you do
   pre-train, record a real loss history and set `netPretrained = true`, then
   account for it in any mission check.
5. Add a test in `tests/engine.test.mjs` that recreates the preset's seed,
   shape, learning rate, and epoch budget, then asserts that training reaches
   the intended accuracy/loss (or fails, for counterexamples).

### Glossary entries

Append `{term, def}` to `GLOSSARY` in `app.js`. Keep definitions plain-English,
one to two sentences, and searchable by the words a beginner would type.

## Adding a workspace

1. **`index.html`:** add a tab button to `#modeNav` with
   `data-mode="X"` and `aria-pressed="false"`, and a
   `<div class="mode-view" id="mode-X">` inside `.stage`. Add any controls or
   canvases with unique IDs.
2. **`app.js`:**
   - Add `'X'` to `MODES` and to the keyboard shortcut map in the keydown
     handler.
   - `setMode()` already toggles `.mode-tab` and `.mode-view` generically.
   - Add state for the workspace to `state`, plus a renderer and event wiring.
   - Add a branch to `renderAll()` and to `renderInspector()` so the right
     rail shows only this workspace's live values.
   - Stop any running timer inside `stopAllTraining()` or on mode switch.
   - Modes without missions (like Learn) automatically get free exploration
     when `getModeMission()` returns `null`.
3. **`style.css`:** reuse existing tokens and components (`.panel`, `.btn`,
   `.chip`, `.slider-row`, `.stat-grid`, `.inspect-row`, ...). Add only the
   new component styles needed and check the 960px, 800px, and 390px layouts.
4. **`docs/`:** mention the workspace in `DESIGN.md`, add missions if useful,
   and update `README.md` when the feature is user-facing.

## Copy and design rules

- **Canvas first.** Each workspace is one stage with a hero diagram/plot, one
  controls panel, and one data panel. Do not turn it into a grid of cards.
- **Every control must do something visible.** No dead buttons or decorative
  sliders.
- **Real math only.** Compute readouts from state; never hard-code displayed
  results or use timers to fake progress.
- **Semantic color.** Cyan = positive/input/class 1, rose = negative/mistake,
  violet = sum/neuron/hidden/class 0, amber = bias/cursor, green = correct or
  converged. Do not introduce unrelated accent colors.
- **Short teaching copy.** Prefer a live number and one sentence over a
  paragraph. Hints should point at the mechanism, not the exact slider value.
- **Labels:** numbers in monospace with tabular digits; micro-labels are
  10–11px uppercase with letter spacing.
- **Feedback:** hover, active, and disabled states use `--trans`; training
  buttons must visibly disable while running and re-enable on stop.
- **Accessibility:** use real `<button>`/`<input>` elements, `aria-pressed` or
  `aria-label` where the visual is iconic, visible `:focus-visible` outlines,
  and honor `prefers-reduced-motion` for any animation.
- **No external code or assets.** No CDNs, fonts, frameworks, or network
  calls. Keep everything local and offline.

## Testing and quality checklist

Before opening a pull request that changes missions or UI:

1. `npm test` (or `bun tests/engine.test.mjs` + `bun tests/syntax.check.mjs`).
   The engine suite currently has 39 checks, including the exact presets the
   app uses (XOR pretraining, XOR failure, Circle at default learning rate).
2. Exercise the workspace in a browser by opening
   `src/NeuroSim/wwwroot/index.html` directly from disk:
   - Neuron: every slider, presets, activation switch, "Fire signal".
   - Perceptron: Step, Run epoch, Train/Stop, bias toggle, lr change, AND/OR
     convergence, XOR non-convergence.
   - Network: all presets, step, train/stop, speed and lr sliders, add/remove
     layer and neuron, Reset on a custom architecture.
   - Activations: click/drag the plot, slider, derivative toggle, function
     toggles.
   - Learn: learning-path buttons, glossary search (including empty state),
     FAQ expansion.
   - Modes switch cleanly while training; `1`–`5`, `Space`, `R`, `?`, and
     `Esc` behave; resetting progress clears missions and workspaces and
     persists across reload.
   - Check narrow widths (for example 820px and 390px) for horizontal overflow.
3. If the desktop shell changed, run `.\build.ps1` and launch
   `dist\app\NeuroSim.exe`. `-Shortcut` is opt-in; `BUILD.bat` passes it.
4. Update `CHANGELOG.md`, `README.md`, and screenshots in `docs/screenshots/`
   when behavior or visuals change.
