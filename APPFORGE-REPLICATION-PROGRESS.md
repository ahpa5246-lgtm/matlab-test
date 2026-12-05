# M-Lab build log

## Phase and status

- Study: complete.
- Blueprint: complete.
- Build: first implementation committed to main.
- Check: Node regression suite and production build passed in GitHub Actions.
- Refine: two code/build refinement cycles completed; browser-level review remains open.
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
| Interpreter regression tests | Passed: 6/6 | GitHub Actions run [47527924522](https://github.com/ahpa5246-lgtm/matlab-test/actions/runs/47527924522) |
| Vite production build | Passed | GitHub Actions run [47528194071](https://github.com/ahpa5246-lgtm/matlab-test/actions/runs/47528194071) |
| 2D plot request | Passed | Test 3 in tests/engine.test.js |
| 3D surface request | Passed | Test 4 in tests/engine.test.js |
| 3D line request | Passed | Test 5 in tests/engine.test.js |
| Interpreter recovery after an error | Passed | Test 6 in tests/engine.test.js |
| Browser interaction walkthrough | Not tested | No browser automation was available in the connected GitHub workflow |
| Desktop/tablet/mobile visual comparison | Not tested | No reference screenshots or browser captures were available |
| Dependency audit | Pending | CI now emits the npm audit summary; inspect the next run |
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

## Known limitations and risks

- MathJSLab implements a subset of MATLAB/Octave syntax. This is not the full MATLAB language, proprietary toolboxes, Simulink, MATLAB Compiler, or MathWorks MATLAB Online.
- Workspace metadata reports variable names, broad types, and dimensions; it is not yet a full variable inspector with editable values or live previews.
- Browser persistence is local to the current browser profile and is not cloud-synchronized.
- Browser Worker startup, Monaco worker behavior, actual Plotly rendering, command input interaction, and responsive layout still require browser verification.
- The dependency installation reported two npm advisories; their package-level details are not yet assessed.
- The published MathJSLab bundle triggers a Vite warning because it uses eval internally. Do not run untrusted scripts.
- No deployment or public URL is claimed.

## Next actions

1. Inspect the dependency-audit summary from the latest CI run and decide whether any direct or transitive package needs updating.
2. Obtain approval to add a browser automation dependency/browser binary if browser-level verification is desired.
3. Review MATLAB Online reference screenshots or user-provided captures at 1440, 768, and 390 px before claiming visual parity.
4. Exercise the real Worker, editor, command window, IndexedDB file flows, 2D plots, and 3D plots in a browser.
5. Refine based on recorded browser evidence; only then consider deployment.
