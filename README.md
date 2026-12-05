# M-Lab — Browser Scientific Computing Studio

An independent, browser-based MATLAB/Octave-compatible scientific workspace. The project combines a MATLAB-like interpreter, a code editor, a command window, a local script library, a variable inspector, and interactive scientific plots.

> This project is an independent educational implementation. It is not MATLAB, is not affiliated with MathWorks, and does not claim full MATLAB or toolbox compatibility.

## Current architecture

- **Interpreter:** [MathJSLab](https://github.com/MathJSLab/mathjslab), an MIT-licensed TypeScript interpreter for a documented subset of MATLAB/Octave syntax. It runs in a dedicated browser Worker through its public runtime API.
- **Application reference:** [MathJSLab App](https://github.com/MathJSLab/mathjslab-app), used as an architectural reference for runtime sessions, command execution, and plot-output handling. This project does not copy its application source.
- **Editor:** [Monaco Editor](https://github.com/microsoft/monaco-editor), the browser editor used by VS Code, with a MATLAB-like language definition.
- **Plots:** [Plotly.js](https://github.com/plotly/plotly.js), loaded on demand for interactive 2D and 3D figures.
- **Workspace design:** The dockable-panel and scientific-workflow concepts of [JupyterLab](https://github.com/jupyterlab/jupyterlab) inform the layout; no JupyterLab source is bundled.
- **Persistence:** Scripts and user data are stored in the browser using IndexedDB. No account or API key is required.

## Features

- Monaco-based .m editor with syntax highlighting, multiple open tabs, keyboard shortcuts, and script execution.
- Persistent command window with command history, diagnostics, and execution status.
- MATLAB-like matrix and numerical evaluation through MathJSLab.
- Interactive Plotly figures from supported plot, plot3, surf, and histogram requests.
- Workspace inspector showing user variables, type, and array dimensions.
- Local script manager: create, open, save, upload, download, and delete .m files.
- Example scripts for matrices, linear algebra, and plotting.
- Dedicated Worker execution, cancellation, and a bounded execution timeout.
- Responsive desktop, tablet, and narrow-screen layouts.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| Ctrl/Cmd + S | Save the active script |
| F5 | Run the selected code, or the full script if nothing is selected |
| Ctrl/Cmd + Enter | Run the selected code, or the full script |
| Ctrl/Cmd + K | Focus script search |
| Enter in Command Window | Execute the command |
| Shift + Enter in Command Window | Insert a new line |
| Escape | Close the mobile file explorer |

## Run locally

Requires Node.js 22 or newer and npm.

~~~bash
npm install
npm run dev
~~~

Open the local URL printed by Vite.

Production build:

~~~bash
npm run build
npm run preview
~~~

Run the interpreter regression tests:

~~~bash
npm test
~~~

## Compatibility boundary

MathJSLab implements a subset of MATLAB/Octave syntax and functions. M-Lab exposes that supported subset; it does not provide the complete MathWorks MATLAB language, proprietary toolboxes, Simulink, MATLAB Compiler, or MATLAB Online services. Compatibility must be verified function-by-function against the interpreter's capability documentation.

The first release prioritizes an honest, working numerical-computing workflow over a superficial claim of complete MATLAB compatibility.

A fuller GNU Octave WebAssembly backend is a possible next-stage upgrade. The public Octave WASM projects we inspected require custom Emscripten/Docker builds; the JupyterLite/Xeus demonstration also documents unresolved silent WASM-loading issues. They are not treated as stable drop-in dependencies in this first increment.

## Security and privacy

- Code execution occurs in a dedicated browser Worker.
- User scripts are kept in the browser's IndexedDB by default.
- No source code is sent to an AI provider.
- The browser app does not require an API key.
- The interpreter is not a security sandbox for arbitrary untrusted code. Do not execute scripts from untrusted sources.
- The current Monaco Editor release triggers two npm audit advisories through its bundled DOMPurify integration. Treat this build as a development preview, not a production deployment, until a reviewed dependency remediation is applied.

## Open-source acknowledgements

See THIRD_PARTY_NOTICES.md for dependency licenses and attribution.

## Project status

See APPFORGE-REPLICATION-PROGRESS.md for the Study → Blueprint → Build → Check → Refine record and the tests actually performed.
