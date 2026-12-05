# Third-party software and acknowledgements

M-Lab is an independent application. It uses the following open-source projects as dependencies or documented architectural references.

## Runtime dependencies

### MathJSLab — MIT License

- Repository: https://github.com/MathJSLab/mathjslab
- Version pinned by this project: 2.10.0
- Role: MATLAB/Octave-like parser, interpreter, numerical operations, runtime sessions, and browser Worker protocol.
- Copyright: Sergio Lindau and MathJSLab contributors.
- The upstream MIT license and copyright notice are retained with the npm package.

### Monaco Editor — MIT License

- Repository: https://github.com/microsoft/monaco-editor
- Version pinned by this project: 0.58.0
- Role: browser-based code editor and editor infrastructure.
- Copyright: Microsoft Corporation.
- The upstream MIT license and copyright notice are retained with the npm package.

### Plotly.js — MIT License

- Repository: https://github.com/plotly/plotly.js
- Package: plotly.js-dist-min
- Version pinned by this project: 4.3.0
- Role: interactive scientific charts and 3D plots.
- Copyright: Plotly Technologies Inc.
- The upstream MIT license and copyright notice are retained with the npm package.

## Development dependency

### Vite — MIT License

- Repository: https://github.com/vitejs/vite
- Version pinned by this project: 7.3.7
- Role: development server and production bundler.
- The upstream MIT license and copyright notice are retained with the npm package.

## Architectural references (not bundled)

- MathJSLab App: https://github.com/MathJSLab/mathjslab-app — MIT-licensed reference for public runtime integration, session ownership, and plot rendering. M-Lab uses the published MathJSLab engine and does not copy the upstream app source.
- JupyterLab: https://github.com/jupyterlab/jupyterlab — BSD-3-Clause reference for browser-based scientific workspace organization. No JupyterLab source is bundled.
- GNU Octave: https://github.com/gnu-octave/octave — GPL-3.0 reference for MATLAB-compatible language behavior. No GNU Octave source is bundled.
- octave-wasm: https://github.com/rwl/octave-wasm — BSD-3-Clause build-system reference for compiling GNU Octave to WebAssembly. Evaluated only; no source or compiled artifacts are bundled. The underlying GNU Octave code remains subject to its own GPL terms.
- Octave Xeus Lite: https://github.com/baibhavbista/octave-xeus-lite — JupyterLite/Xeus demonstration of a browser-based Octave kernel. Evaluated only; no source or compiled artifacts are bundled. Its README documents incomplete status and unresolved WASM-loading issues.
- Craft Anything/AppForge workflow: the project follows the supplied AppForge skill's Study → Blueprint → Build → Check → Refine method; it does not include Craft Anything code.

Users should consult each upstream repository and its license file for complete license text and notices.
