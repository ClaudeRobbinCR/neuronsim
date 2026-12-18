# Contributing to NeuroSim

Thanks for helping make neural networks easier to understand. NeuroSim is a
small, dependency-free project: a vanilla HTML/CSS/JS learning app plus a thin
Windows desktop shell. Contributions of all sizes are welcome — missions,
explanations, accessibility fixes, bug reports, and translations.

## Ways to help

- **Report a bug** with the bug report template. Include your OS and whether
  you used the web version or the desktop app.
- **Suggest a mission or lesson.** The best contributions make one idea
  clickable: bias, activation, loss, backprop, linear separability.
- **Improve the writing.** Clear micro-copy is a feature. If a sentence can be
  shorter and still teach the idea, it is probably better.
- **Fix accessibility or responsive layout.** Keyboard, screen reader, small
  screens, and reduced-motion support matter.
- **Add tests.** The math engine is pure JavaScript and easy to test.

## Development setup

You only need a browser for the web app. Tests need Node.js 18+ (or Bun).

```powershell
# Web app — open directly in a browser
start src/NeuroSim/wwwroot/index.html

# Or serve it (some browsers are happier over http)
bunx serve src/NeuroSim/wwwroot

# Tests
npm test
# or
bun tests/engine.test.mjs
bun tests/syntax.check.mjs
```

For the Windows desktop build you need the .NET SDK (6.0 or newer) and
internet access the first time to restore the WebView2 NuGet package.

```powershell
.\build.ps1            # dist/app, dist/web, dist/NeuroSim.zip
.\build.ps1 -Shortcut  # also creates a Desktop shortcut
```

`BUILD.bat` is a double-click wrapper that also creates the shortcut.

## Project layout

```
src/NeuroSim/wwwroot/
  engine.js     pure math: activations, MLP, backprop, perceptron
  app.js        UI state, rendering, workspace modes, missions
  index.html    single-page shell
  style.css     design system and responsive layout
src/NeuroSim/   .NET Framework 4.8 WinForms + WebView2 host
tests/          headless math and syntax tests
docs/           design notes, mission authoring, curriculum, screenshots
```

## Code style

- **Vanilla, offline, no runtime dependencies.** No frameworks, CDNs, or
  build step for the web UI. Keep the app usable by opening `index.html`.
- **Keep the math pure.** `engine.js` must not touch the DOM. UI code belongs
  in `app.js`. This is what makes the engine testable.
- **Follow the existing style.** ES5-style `var`/`function` in the browser
  code, two-space indentation, semantic CSS variables instead of new one-off
  colors.
- **Every control must do something visible.** No dead buttons, no decorative
  sliders.
- **Teach in small pieces.** Prefer a live number and one sentence over a
  paragraph. Use the semantic palette: cyan = positive, rose = negative,
  violet = neuron/sum, amber = bias, green = success.

## Adding a mission

Missions are plain objects in the `MISSIONS` array in `app.js`. See
[docs/MISSIONS.md](docs/MISSIONS.md) for the template, available state, and
design rules. A good mission has a clear goal, a hint that teaches rather than
spoils, live progress, and a check that cannot be satisfied by accident.

## Tests

Before opening a pull request:

```powershell
npm test
```

The suite covers activations and derivatives, forward passes, backprop,
XOR convergence/failure, perceptron learning, and syntax. If you change math
or add a dataset, add a focused test. If you change UI behavior, also check:

- Neuron: drag sliders, presets, activation switch, Fire signal.
- Perceptron: Step, Run epoch, Train, bias toggle, AND/OR convergence, XOR
  non-convergence.
- Network: each preset, add/remove layer and neuron, train, step, reset.
- Activations: click/drag the plot, derivative toggle, function toggles.
- Learn: learning-path buttons, glossary search, FAQ details.
- Narrow window (mobile width) and keyboard-only navigation.

## Pull requests

- Keep the change focused. One feature or fix per PR is easiest to review.
- Update `README.md`, `docs/`, or `CHANGELOG.md` when behavior changes.
- Include screenshots for visible UI changes.
- Do not commit `dist/`, `bin/`, `obj/`, or generated screenshots outside
  `docs/screenshots/`.
- By contributing you agree that your contribution is licensed under the
  project's MIT license.
