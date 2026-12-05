# M-Lab build log

## Phase and status

- Study: complete.
- Blueprint: complete.
- Build: first implementation committed to main.
- Check: Node regression suite (6/6) and production build passed in GitHub Actions after the latest UI refinements.
- Refine: three code/interaction refinement cycles completed; browser-level and visual review remain open.
- Overall: Partially ready — not a verified production release.

## Scope

- One browser-based MATLAB Online-style scientific workspace.
- Independent implementation; no authenticated MathWorks session or protected source was inspected.
- Reference behavior is based on the public MathJSLab runtime contract and open-source scientific IDE patterns. Pixel-level matching to MATLAB Online is not claimed because no reference capture of the authenticated workspace was supplied or inspected.
- No deployment or external hosting change was requested or performed.

## Study evidence

- The supplied AppForge skill and its workflow, functional QA, permissions, visual fidelity, source map, and reporting references were read.
- The target repository was confirmed empty before project creation.
- MathJSLab 2.10.0 and its browser Worker runtime were inspected through the public repository, package exports, runtime contracts, Worker server, and plotting contract.
- MathJSLab App was inspected as an integration reference for persistent prompt sessions and Plotly output handling.
- Monaco Editor and Plotly.js were selected for the editor and scientific visualization.
- JupyterLab informed the workspace-panel concept; no JupyterLab source was copied.
- GNU Octave was used as a compatibility reference only; no GNU Octave source was bundled.
- Investigated rwl/octave-wasm and baibhavbista/octave-xeus-lite as a possible full-Octave WebAssembly backend. The build path requires custom Emscripten/Docker work; the Xeus Lite README reports an incomplete demonstration and unresolved silent WASM-loading issues, so neither was adopted as a drop-in engine.

## Blueprint

- Vite browser application.
- MathJSLab executes in a dedicated module Worker through the public browser runtime.
- Monaco provides the .m editor, MATLAB-like tokenization, and completions.
- Plotly is dynamically loaded only when a visualization is returned.
- IndexedDB stores scripts and interpreter host-storage values locally.
- Worker returns a compact workspace snapshot after each command.
- Node regression tests and GitHub Actions build verification are configured.

## Build scope delivered

- Responsive single-workspace shell with file explorer, editor tabs, workspace inspector, command window, history, and status indicators.
- Local script create/open/save/upload/download/delete flows.
- Worker-backed MathJSLab session with stop control and a 60-second execution timeout.
- Plot output adapter for 2D and 3D Plotly requests.
- Example scripts for matrices, linear algebra, 2D signals, and 3D surfaces.
- README, third-party attribution, and this progress log.

## Verification record

| Check | Result | Evidence |
|---|---|---|
| Repository state before build | Passed | Repository was empty before the first commit |
| AppForge skill review | Passed | Supplied skill archive and selected references inspected |
| MathJSLab runtime API review | Passed | Public runtime exports, Worker server, runtime contracts, and plotting contract |
| Interpreter regression tests | Passed: 6/6 | GitHub Actions run [47528822831](https://github.com/ahpa5246-lgtm/matlab-test/actions/runs/47528822831) |
| Vite production build | Passed | GitHub Actions run [47528822831](https://github.com/ahpa5246-lgtm/matlab-test/actions/runs/47528822831) |
| Keyboard and empty-state refinements | Built successfully | GitHub Actions run [47528822831](https://github.com/ahpa5246-lgtm/matlab-test/actions/runs/47528822831) |
| 2D plot request | Passed | Test 3 in tests/engine.test.js |
| 3D surface request | Passed | Test 4 in tests/engine.test.js |
| 3D line request | Passed | Test 5 in tests/engine.test.js |
| Interpreter recovery after an error | Passed | Test 6 in tests/engine.test.js |
| Octave WASM feasibility review | Completed; not adopted | Inspected rwl/octave-wasm and Octave Xeus Lite; custom build and incomplete-demo constraints recorded |
| Browser interaction walkthrough | Blocked by environment | Local Chromium headless timed out even on a trivial data URL, so this is not evidence of an app defect |
| Desktop/tablet/mobile visual comparison | Not tested | No usable browser capture or reference screenshots were available |
| Dependency audit | Issues found: 2 advisories (1 high, 1 moderate) | CI run [47528324566](https://github.com/ahpa5246-lgtm/matlab-test/actions/runs/47528324566); both advisories trace to Monaco's DOMPurify integration |
| Deployment | Not requested or performed | No hosting service was changed |

## Refinement cycles

### Cycle 1 — Worker import resolution

- First production build exposed a Monaco worker import resolution error.
- Changed the worker import to the package-export path documented by Monaco.
- Retest: production build passed.

### Cycle 2 — Monaco bundle isolation and functional coverage

- Replaced the full Monaco package entry with the editor API and only the editor features required by this app.
- Split Monaco and Plotly into separate vendor chunks.
- Expanded interpreter tests from 3 to 6, adding 3D surface, 3D line, and recovery-after-error coverage.
- Retest: all 6 tests passed and the production build passed.
- Current production bundle report: application entry 1.97 MB (444 KB gzip), Monaco 2.84 MB (736 KB gzip), Plotly 4.80 MB (1.48 MB gzip). Plotly is loaded on demand.
- Remaining build warnings: MathJSLab's published bundle uses eval internally; Vite reports large vendor chunks. These are documented rather than hidden.

### Cycle 3 — UI interaction and accessibility polish

- Added a semantic page-level heading and accessible labels for script search and command input.
- Implemented Ctrl/Cmd+K search focus and Escape to close the mobile file explorer.
- Added a visible no-results state for script search.
- Made the desktop View control collapse and restore the file explorer.
- Corrected the Command Window's no-output message.
- Retest: GitHub Actions run 47528822831 passed.

## Known limitations and risks

- MathJSLab implements a subset of MATLAB/Octave syntax. This is not the full MATLAB language, proprietary toolboxes, Simulink, MATLAB Compiler, or MathWorks MATLAB Online.
- Workspace metadata reports variable names, broad types, and dimensions; it is not yet a full variable inspector with editable values or live previews.
- Browser persistence is local to the current browser profile and is not cloud-synchronized.
- Browser Worker startup, Monaco worker behavior, actual Plotly rendering, command input interaction, and responsive layout still require browser verification; the available container Chromium timed out on a trivial page, so browser-level checks could not proceed.
- npm audit reports two Monaco-related advisories: one high-severity indirect DOMPurify advisory and one moderate advisory against Monaco Editor. The audit's suggested automatic fix is a breaking downgrade; no dependency downgrade or hand-patch was applied.
- The published MathJSLab bundle triggers a Vite warning because it uses eval internally. Do not run untrusted scripts.
- A fuller GNU Octave WebAssembly engine remains a future upgrade; the currently inspected public builds are not production-ready drop-ins.
- No deployment or public URL is claimed.

## Next actions

1. Resolve the Monaco/DOMPurify advisories by selecting an approved stable upgrade, reviewed patch, or editor replacement; do not use npm audit fix --force blindly.
2. Obtain approval before adding Playwright or installing browser binaries for browser-level verification.
3. Review MATLAB Online reference screenshots or user-provided captures at 1440, 768, and 390 px before claiming visual parity.
4. Exercise the real Worker, editor, command window, IndexedDB file flows, 2D plots, and 3D plots in a browser.
5. Refine based on recorded browser evidence; only then consider deployment.
