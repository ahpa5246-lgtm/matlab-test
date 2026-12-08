import * as monaco from 'monaco-editor/editor/editor.api.js';
import 'monaco-editor/editor/contrib/suggest/browser/suggestController.js';
import 'monaco-editor/editor/contrib/folding/browser/folding.js';
import 'monaco-editor/editor/contrib/find/browser/findController.js';
import 'monaco-editor/editor/contrib/hover/browser/hoverContribution.js';
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js';
import 'monaco-editor/editor/contrib/comment/browser/comment.js';
import 'monaco-editor/editor/contrib/multicursor/browser/multicursor.js';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import { bootEngine, executeCode, interruptExecution, splitRuntimeOutputs } from './engine.js';
import { listFiles, saveFile, deleteFile } from './storage.js';
import { EXAMPLES } from './examples.js';
import './styles.css';

globalThis.MonacoEnvironment = {
  getWorker() {
    return new EditorWorker();
  }
};

const $ = (selector) => document.querySelector(selector);
const state = {
  files: [],
  tabs: [],
  activeKey: null,
  workspace: [],
  history: [],
  running: false,
  commandIndex: -1,
  commandDraft: '',
  editor: null
};

function registerMatlabLanguage() {
  if (!monaco.languages.getLanguages().some((language) => language.id === 'matlab')) {
    monaco.languages.register({ id: 'matlab' });
  }
  monaco.languages.setLanguageConfiguration('matlab', {
    comments: { lineComment: '%' },
    brackets: [['{', '}'], ['[', ']'], ['(', ')']],
    autoClosingPairs: [
      { open: '(', close: ')' },
      { open: '[', close: ']' },
      { open: '{', close: '}' },
      { open: "'", close: "'", notIn: ['string', 'comment'] },
      { open: '"', close: '"', notIn: ['string', 'comment'] }
    ],
    surroundingPairs: [['(', ')'], ['[', ']'], ['{', '}'], ["'", "'"], ['"', '"']]
  });
  monaco.languages.setMonarchTokensProvider('matlab', {
    defaultToken: '',
    tokenizer: {
      root: [
        [/%.*$/, 'comment'],
        [/'(?:[^']|'')*'/, 'string'],
        [/"(?:[^"]|"")*"/, 'string'],
        [/\b(function|if|else|elseif|end|for|parfor|while|switch|case|otherwise|try|catch|return|break|continue|global|persistent|classdef|properties|methods|events|enumeration|arguments)\b/, 'keyword'],
        [/\b(true|false|Inf|NaN|pi|eps|i|j)\b/, 'constant'],
        [/\b[a-zA-Z_]\w*(?=\s*\()/, 'function'],
        [/\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, 'number'],
        [/[+\-*\/\\^=<>~&|:;,.]/, 'operator'],
        [/[()[\]{}]/, 'delimiter.bracket'],
        [/[a-zA-Z_]\w*/, 'identifier']
      ]
    }
  });
  monaco.languages.registerCompletionItemProvider('matlab', {
    provideCompletionItems(model, position) {
      const words = ['plot', 'plot3', 'surf', 'histogram', 'det', 'inv', 'eig', 'zeros', 'ones', 'eye', 'rand', 'randi', 'linspace', 'sin', 'cos', 'tan', 'exp', 'log', 'sqrt', 'sum', 'mean', 'std', 'size', 'length', 'numel', 'meshgrid', 'clear', 'clc'];
      const currentWord = model.getWordUntilPosition(position);
      const range = new monaco.Range(position.lineNumber, currentWord.startColumn, position.lineNumber, currentWord.endColumn);
      return {
        suggestions: words.map((word) => ({
          label: word,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: word + (['clear', 'clc'].includes(word) ? '' : '($0)'),
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range
        }))
      };
    }
  });
}

function defineEditorTheme() {
  monaco.editor.defineTheme('mlab-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '71869B', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'D78BFF' },
      { token: 'number', foreground: 'E8B66A' },
      { token: 'string', foreground: '9BCB9A' },
      { token: 'function', foreground: '75C6D8' },
      { token: 'constant', foreground: 'E8B66A' },
      { token: 'operator', foreground: 'A9B8C7' }
    ],
    colors: {
      'editor.background': '#111b26',
      'editor.foreground': '#d9e3ed',
      'editorLineNumber.foreground': '#53677b',
      'editorLineNumber.activeForeground': '#d8e4ef',
      'editorCursor.foreground': '#e5a34e',
      'editor.selectionBackground': '#25445c',
      'editor.lineHighlightBackground': '#172635',
      'editorIndentGuide.background1': '#253546',
      'editorIndentGuide.activeBackground1': '#49627a',
      'editorWidget.background': '#172635',
      'editorSuggestWidget.background': '#172635',
      'editorSuggestWidget.border': '#314457'
    }
  });
}

function initEditor() {
  registerMatlabLanguage();
  defineEditorTheme();
  state.editor = monaco.editor.create($('#editor'), {
    value: '',
    language: 'matlab',
    theme: 'mlab-dark',
    automaticLayout: true,
    minimap: { enabled: true, scale: 0.8, showSlider: 'mouseover' },
    fontFamily: 'JetBrains Mono, Cascadia Code, Consolas, monospace',
    fontSize: 13,
    lineHeight: 21,
    tabSize: 4,
    insertSpaces: true,
    wordWrap: 'on',
    scrollBeyondLastLine: false,
    smoothScrolling: true,
    cursorBlinking: 'smooth',
    renderLineHighlight: 'all',
    bracketPairColorization: { enabled: true },
    guides: { indentation: true, bracketPairs: true },
    padding: { top: 14, bottom: 20 },
    fixedOverflowWidgets: true,
    suggest: { preview: true, showWords: true },
    ariaLabel: 'MATLAB-like code editor'
  });
  state.editor.onDidChangeCursorPosition((event) => {
    $('#editor-cursor').textContent = 'Ln ' + event.position.lineNumber + ', Col ' + event.position.column;
  });
  state.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, saveActiveFile);
  state.editor.addCommand(monaco.KeyCode.F5, runEditorCode);
  state.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, runEditorCode);
}

function activeTab() {
  return state.tabs.find((tab) => tab.key === state.activeKey) ?? null;
}

function setStatus(message, mode = 'ready') {
  const runtimeStatus = $('#runtime-status');
  const appStatus = $('#app-status');
  runtimeStatus.className = 'runtime-status ' + mode;
  runtimeStatus.innerHTML = '<span class="status-light"></span>' + message;
  appStatus.textContent = message;
  $('#stop-code').disabled = !state.running;
  $('#run-code').disabled = state.running;
  $('#execute-command').disabled = state.running;
}

function updateFileLabels() {
  const tab = activeTab();
  const name = tab?.name ?? 'untitled.m';
  $('#active-file-label').textContent = name;
  $('#editor-file-name').textContent = name;
  $('#status-file').textContent = name;
  $('#dirty-indicator').hidden = !tab?.dirty;
}

function createTab(file) {
  const key = file.key ?? (file.id ? 'file:' + file.id : 'untitled:' + Date.now());
  const tab = {
    key,
    id: file.id ?? null,
    name: file.name,
    content: file.content ?? '',
    isExample: file.isExample === true,
    dirty: false,
    model: monaco.editor.createModel(file.content ?? '', 'matlab'),
    listener: null
  };
  tab.listener = tab.model.onDidChangeContent(() => {
    tab.dirty = true;
    renderTabs();
    updateFileLabels();
  });
  state.tabs.push(tab);
  state.activeKey = key;
  state.editor.setModel(tab.model);
  renderTabs();
  updateFileLabels();
  return tab;
}

function openFile(file) {
  const key = file.key ?? (file.id ? 'file:' + file.id : 'example:' + file.name);
  let tab = state.tabs.find((item) => item.key === key);
  if (!tab) tab = createTab({ ...file, key });
  else {
    state.activeKey = key;
    state.editor.setModel(tab.model);
  }
  renderTabs();
  updateFileLabels();
  state.editor.focus();
}

function renderTabs() {
  const host = $('#editor-tabs');
  host.replaceChildren();
  for (const tab of state.tabs) {
    const button = document.createElement('button');
    button.className = 'editor-tab' + (tab.key === state.activeKey ? ' active' : '');
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(tab.key === state.activeKey));
    const icon = document.createElement('span');
    icon.className = 'tab-file-icon';
    icon.textContent = 'M';
    const name = document.createElement('span');
    name.className = 'tab-name';
    name.textContent = tab.name;
    const dirty = document.createElement('span');
    dirty.className = 'tab-dirty';
    dirty.textContent = tab.dirty ? '●' : '';
    const close = document.createElement('span');
    close.className = 'tab-close';
    close.textContent = '×';
    close.title = 'Close tab';
    close.addEventListener('click', (event) => {
      event.stopPropagation();
      closeTab(tab.key);
    });
    button.append(icon, name, dirty, close);
    button.addEventListener('click', () => {
      state.activeKey = tab.key;
      state.editor.setModel(tab.model);
      renderTabs();
      updateFileLabels();
    });
    host.append(button);
  }
  if (!state.tabs.length) {
    const empty = document.createElement('span');
    empty.className = 'no-tabs';
    empty.textContent = 'No open scripts';
    host.append(empty);
  }
}

function closeTab(key) {
  const index = state.tabs.findIndex((tab) => tab.key === key);
  if (index < 0) return;
  const tab = state.tabs[index];
  if (tab.dirty && !window.confirm('Discard unsaved changes to ' + tab.name + '?')) return;
  tab.listener?.dispose();
  tab.model.dispose();
  state.tabs.splice(index, 1);
  if (state.activeKey === key) {
    const next = state.tabs[Math.max(0, index - 1)] ?? state.tabs[0] ?? null;
    state.activeKey = next?.key ?? null;
    state.editor.setModel(next?.model ?? null);
  }
  renderTabs();
  updateFileLabels();
}

function newScript() {
  const count = state.tabs.filter((tab) => tab.name.startsWith('untitled')).length + 1;
  createTab({
    key: 'untitled:' + Date.now(),
    name: count === 1 ? 'untitled.m' : 'untitled-' + count + '.m',
    content: '% New MATLAB script\n% Write your code here.\n\n'
  });
  state.editor.focus();
}

async function refreshFiles() {
  state.files = await listFiles();
  renderFileList();
}

function makeFileRow(file, isExample = false) {
  const row = document.createElement('div');
  row.className = 'file-row';
  const open = document.createElement('button');
  open.className = 'file-item';
  open.type = 'button';
  const icon = document.createElement('span');
  icon.className = 'file-icon' + (isExample ? ' example-icon' : '');
  icon.textContent = 'M';
  const details = document.createElement('span');
  details.className = 'file-details';
  const name = document.createElement('span');
  name.className = 'file-name';
  name.textContent = file.name;
  const description = document.createElement('span');
  description.className = 'file-description';
  description.textContent = file.description ?? (isExample ? 'Example script' : 'Saved script');
  details.append(name, description);
  open.append(icon, details);
  open.addEventListener('click', () => openFile({
    ...file,
    key: isExample ? file.key : 'file:' + file.id,
    isExample
  }));
  row.append(open);

  if (!isExample) {
    const remove = document.createElement('button');
    remove.className = 'file-delete';
    remove.type = 'button';
    remove.title = 'Delete script';
    remove.textContent = '×';
    remove.addEventListener('click', async (event) => {
      event.stopPropagation();
      if (!window.confirm('Delete ' + file.name + ' from this browser?')) return;
      await deleteFile(file.id);
      const openTab = state.tabs.find((tab) => tab.key === 'file:' + file.id);
      if (openTab) closeTab(openTab.key);
      await refreshFiles();
    });
    row.append(remove);
  }
  return row;
}

function renderFileList() {
  const query = $('#file-search').value.trim().toLowerCase();
  const examplesHost = $('#example-list');
  const filesHost = $('#user-file-list');
  examplesHost.replaceChildren();
  filesHost.replaceChildren();

  const matchingExamples = EXAMPLES.filter((file) => (file.name + ' ' + file.description).toLowerCase().includes(query));
  matchingExamples.forEach((file) => examplesHost.append(makeFileRow(file, true)));

  const filtered = state.files.filter((file) => file.name.toLowerCase().includes(query));
  filtered.forEach((file) => filesHost.append(makeFileRow(file, false)));
  $('#user-file-count').textContent = String(state.files.length);

  const empty = $('#empty-files');
  if (query && !matchingExamples.length && !filtered.length) {
    empty.textContent = 'No scripts match your search.';
    empty.hidden = false;
  } else if (!query && !state.files.length) {
    empty.textContent = 'Your saved scripts stay in this browser.';
    empty.hidden = false;
  } else {
    empty.hidden = true;
  }
}

async function saveActiveFile() {
  const tab = activeTab();
  if (!tab) return;
  const content = state.editor.getValue();
  const id = tab.id ?? (globalThis.crypto?.randomUUID?.() ?? String(Date.now()) + Math.random().toString(16).slice(2));
  const saved = await saveFile({ id, name: tab.name, content });
  tab.id = saved.id;
  tab.key = 'file:' + saved.id;
  tab.isExample = false;
  tab.dirty = false;
  state.activeKey = tab.key;
  tab.content = content;
  renderTabs();
  updateFileLabels();
  await refreshFiles();
  setStatus('Saved locally', 'ready');
}

function downloadActiveFile() {
  const tab = activeTab();
  if (!tab) return;
  const blob = new Blob([state.editor.getValue()], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = tab.name.endsWith('.m') ? tab.name : tab.name + '.m';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function uploadScript(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const saved = await saveFile({
    id: globalThis.crypto?.randomUUID?.() ?? String(Date.now()),
    name: file.name.endsWith('.m') ? file.name : file.name + '.m',
    content: await file.text()
  });
  await refreshFiles();
  openFile(saved);
  event.target.value = '';
}

function renderWorkspace(items) {
  state.workspace = Array.isArray(items) ? items : [];
  const host = $('#workspace-list');
  host.replaceChildren();
  $('#workspace-count').textContent = String(state.workspace.length);
  if (!state.workspace.length) {
    const empty = document.createElement('div');
    empty.className = 'inspector-empty';
    empty.innerHTML = '<div class="empty-grid-icon">▦</div><strong>Workspace is empty</strong><span>Run a script or enter a command to create variables.</span>';
    host.append(empty);
    return;
  }
  for (const item of state.workspace) {
    const row = document.createElement('div');
    row.className = 'workspace-item';
    const symbol = document.createElement('span');
    symbol.className = 'variable-symbol';
    symbol.textContent = item.type === 'Function' ? 'ƒ' : item.type === 'String' ? 'T' : '▦';
    const name = document.createElement('span');
    name.className = 'variable-name';
    name.textContent = item.name;
    const type = document.createElement('span');
    type.className = 'variable-type';
    type.textContent = item.type + ' · ' + item.size;
    row.append(symbol, name, type);
    if (/^[a-zA-Z_]\w*$/.test(item.name) && item.type !== 'Function') {
      const inspect = document.createElement('button');
      inspect.type = 'button';
      inspect.className = 'variable-inspect';
      inspect.textContent = 'Inspect';
      inspect.title = 'Display value of ' + item.name;
      inspect.setAttribute('aria-label', 'Inspect variable ' + item.name);
      inspect.addEventListener('click', () => void executeSource(item.name, 'command'));
      row.append(inspect);
    }
    host.append(row);
  }
}

function addHistory(source) {
  state.history = [source, ...state.history.filter((item) => item !== source)].slice(0, 30);
  renderHistory();
}

function renderHistory() {
  const host = $('#history-list');
  host.replaceChildren();
  if (!state.history.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-note';
    empty.textContent = 'Commands from this session appear here.';
    host.append(empty);
    return;
  }
  state.history.forEach((command, index) => {
    const button = document.createElement('button');
    button.className = 'history-item';
    button.type = 'button';
    button.textContent = command.replace(/\s+/g, ' ').slice(0, 58);
    button.title = command;
    button.addEventListener('click', () => {
      $('#command-input').value = command;
      $('#command-input').focus();
    });
    host.append(button);
  });
}

function appendCommandBlock(source, origin) {
  const block = document.createElement('div');
  block.className = 'command-block';
  const line = document.createElement('div');
  line.className = 'command-line';
  const prompt = document.createElement('span');
  prompt.className = 'prompt-symbol';
  prompt.textContent = origin === 'script' ? '▶' : '>>';
  const code = document.createElement('code');
  code.textContent = source;
  line.append(prompt, code);
  block.append(line);
  $('#command-output').append(block);
  return block;
}

function appendText(target, text, className = 'output-text') {
  if (!text || !String(text).trim()) return;
  const pre = document.createElement('pre');
  pre.className = className;
  pre.textContent = String(text).replace(/\n+$/, '');
  target.append(pre);
}

async function renderOutputs(result, target) {
  for (const output of result.outputs ?? []) {
    if (output.type === 'text') {
      appendText(target, output.text);
    } else if (output.type === 'visualization' && output.renderer === 'plotly') {
      const plot = document.createElement('div');
      plot.className = 'plot-output';
      target.append(plot);
      try {
        const module = await import('plotly.js-dist-min');
        const Plotly = module.default;
        const request = output.request ?? {};
        await Plotly.newPlot(
          plot,
          request.data ?? [],
          request.layout ?? {},
          { ...(request.config ?? {}), responsive: true, displaylogo: false }
        );
      } catch (error) {
        throw new Error('Plot rendering failed: ' + (error?.message ?? String(error)));
      }
    }
  }
}

function appendDiagnostics(result, target) {
  for (const diagnostic of result.diagnostics ?? []) {
    appendText(target, diagnostic.code + ': ' + diagnostic.message, diagnostic.severity === 'warning' ? 'warning-output' : 'diagnostic');
  }
}

function showHelp() {
  const block = appendCommandBlock('help', 'command');
  const help = document.createElement('div');
  help.className = 'help-output';
  help.innerHTML = '<strong>M-Lab quick help</strong><p>Enter MATLAB-like expressions in the Command Window or write a script in the editor.</p><div class="help-grid"><span>Arrays</span><code>A = [1 2; 3 4]</code><span>Linear algebra</span><code>det(A), inv(A), eig(A)</code><span>Plots</span><code>plot(x, y), plot3(x,y,z), surf(X,Y,Z)</code><span>Functions</span><code>sin, cos, exp, sqrt, sum, mean</code><span>Workspace</span><code>clear</code><span>Command window</span><code>clc</code></div><p class="help-note">Function coverage depends on the MathJSLab interpreter. This is not the full MATLAB language or toolbox set.</p>';
  block.append(help);
}

async function executeSource(source, origin = 'command') {
  const code = String(source ?? '').trim();
  if (!code || state.running) return;
  if (/^clc\s*;?$/i.test(code)) {
    clearCommandWindow();
    addHistory(code);
    return;
  }
  if (/^help\s*;?$/i.test(code)) {
    showHelp();
    addHistory(code);
    return;
  }

  state.running = true;
  setStatus('Running', 'running');
  const block = appendCommandBlock(code, origin);
  const output = document.createElement('div');
  output.className = 'command-block-output';
  block.append(output);
  addHistory(code);
  try {
    const raw = await executeCode(code);
    const result = splitRuntimeOutputs(raw);
    if (result.workspace) renderWorkspace(result.workspace);
    await renderOutputs(result, output);
    appendDiagnostics(result, output);
    if (result.status === 'success') {
      setStatus('Ready', 'ready');
    } else if (result.status === 'cancelled') {
      setStatus('Execution stopped', 'warning');
    } else {
      setStatus(result.status === 'timeout' ? 'Execution timed out' : 'Execution error', 'error');
    }
    if (!output.childNodes.length && result.status === 'success') {
      const note = document.createElement('span');
      note.className = 'no-output';
      note.textContent = 'Executed successfully. No display output was returned.';
      output.append(note);
    }
  } catch (error) {
    appendText(output, error?.message ?? String(error), 'diagnostic');
    setStatus('Execution error', 'error');
  } finally {
    state.running = false;
    $('#stop-code').disabled = true;
    $('#run-code').disabled = false;
    $('#execute-command').disabled = false;
    $('#command-output').scrollTop = $('#command-output').scrollHeight;
    $('#command-input').focus();
  }
}

function runEditorCode() {
  const selection = state.editor.getSelection();
  const selected = selection && !selection.isEmpty() ? state.editor.getModel().getValueInRange(selection) : '';
  const source = selected.trim() ? selected : state.editor.getValue();
  if (source.trim()) void executeSource(source, 'script');
}

function clearCommandWindow() {
  $('#command-output').querySelectorAll('.js-plotly-plot').forEach(plot => {
    void import('plotly.js-dist-min').then(module => module.default.purge(plot)).catch(() => {});
  });
  $('#command-output').replaceChildren();
}

function toggleFiles() {
  if (window.matchMedia('(max-width: 700px)').matches) {
    $('#file-panel').classList.toggle('mobile-open');
  } else {
    $('.workspace-grid').classList.toggle('files-collapsed');
  }
}

function renameActiveFile() {
  const tab = activeTab();
  if (!tab) return;
  const value = window.prompt('Script filename (.m)', tab.name);
  if (value === null) return;
  const clean = value.trim();
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_. -]{0,100}$/.test(clean)) {
    setStatus('Invalid script filename', 'error');
    return;
  }
  tab.name = /\.m$/i.test(clean) ? clean : clean + '.m';
  tab.dirty = true;
  renderTabs();
  updateFileLabels();
}

function editorAction(id) {
  if (!state.editor?.getModel()) return;
  state.editor.focus();
  void state.editor.getAction(id)?.run();
}

function runSection() {
  const model = state.editor?.getModel();
  if (!model) return;
  const lines = model.getLinesContent();
  const current = state.editor.getPosition().lineNumber - 1;
  let start = current, end = current + 1;
  while (start > 0 && !/^\s*%%/.test(lines[start])) start--;
  while (end < lines.length && !/^\s*%%/.test(lines[end])) end++;
  const source = lines.slice(start, end).join('\n');
  if (source.trim()) void executeSource(source, 'script');
}

function bindMenus() {
  const menu = document.createElement('div');
  menu.className = 'app-menu';
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  document.body.append(menu);
  let opener = null;
  const close = (focus = false) => {
    menu.hidden = true;
    opener?.setAttribute('aria-expanded', 'false');
    if (focus) opener?.focus();
    opener = null;
  };
  const actions = {
    file: [
      ['New script', newScript], ['Save script', () => void saveActiveFile()],
      ['Rename script', renameActiveFile], ['Import .m file', () => $('#upload-input').click()],
      ['Export .m file', downloadActiveFile], ['Close script', () => { const t=activeTab(); if(t) closeTab(t.key); }]
    ],
    edit: [
      ['Undo', () => editorAction('undo')], ['Redo', () => editorAction('redo')],
      ['Find', () => editorAction('actions.find')], ['Replace', () => editorAction('editor.action.startFindReplaceAction')],
      ['Select all', () => editorAction('editor.action.selectAll')],
      ['Toggle line comment', () => editorAction('editor.action.commentLine')]
    ],
    view: [
      ['Toggle file explorer', toggleFiles], ['Focus editor', () => state.editor.focus()],
      ['Focus command window', () => $('#command-input').focus()],
      ['Toggle minimap', () => state.editor.updateOptions({minimap:{enabled:!state.editor.getOption(monaco.editor.EditorOption.minimap).enabled}})]
    ],
    run: [
      ['Run script / selection', runEditorCode], ['Run current section (%%)', runSection],
      ['Stop execution', () => { if(state.running) void interruptExecution(); }],
      ['Clear variables', () => void executeSource('clear', 'command')],
      ['Clear command window', clearCommandWindow]
    ],
    help: [
      ['Command reference', showHelp],
      ['Project documentation', () => window.open('https://github.com/ahpa5246-lgtm/matlab-test','_blank','noopener,noreferrer')]
    ]
  };
  document.querySelectorAll('[data-menu]').forEach(button => {
    button.setAttribute('aria-haspopup','menu');
    button.setAttribute('aria-expanded','false');
    button.addEventListener('click', () => {
      if (opener === button) { close(); return; }
      close();
      opener = button;
      button.setAttribute('aria-expanded','true');
      menu.replaceChildren();
      for (const [label, action] of actions[button.dataset.menu] ?? []) {
        const item = document.createElement('button');
        item.type='button'; item.textContent=label; item.setAttribute('role','menuitem');
        item.addEventListener('click', () => { close(); action(); });
        menu.append(item);
      }
      const bounds=button.getBoundingClientRect();
      menu.hidden=false;
      menu.style.top=bounds.bottom+'px';
      menu.style.left=Math.max(4,Math.min(bounds.left,innerWidth-menu.offsetWidth-4))+'px';
      menu.firstElementChild?.focus();
    });
  });
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !menu.contains(event.target) && !opener?.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if (menu.hidden) return;
    if (event.key === 'Escape') { event.preventDefault(); close(true); }
    if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();
      const items=[...menu.children], i=items.indexOf(document.activeElement);
      const next=event.key==='Home'?0:event.key==='End'?items.length-1:(i+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;
      items[next]?.focus();
    }
  });
  window.addEventListener('resize',()=>close());
}

function bindEvents() {
  $('#new-script').addEventListener('click', newScript);
  $('#save-file').addEventListener('click', () => void saveActiveFile());
  $('#download-file').addEventListener('click', downloadActiveFile);
  $('#run-code').addEventListener('click', runEditorCode);
  $('#clear-workspace').addEventListener('click', () => void executeSource('clear', 'command'));
  $('#stop-code').addEventListener('click', async () => {
    await interruptExecution();
    setStatus('Stopping execution…', 'warning');
  });
  $('#clear-output').addEventListener('click', clearCommandWindow);
  $('#clear-history').addEventListener('click', () => {
    state.history = [];
    renderHistory();
  });
  $('#upload-script').addEventListener('click', () => $('#upload-input').click());
  $('#upload-input').addEventListener('change', (event) => void uploadScript(event));
  $('#file-search').addEventListener('input', renderFileList);
  $('#toggle-files').addEventListener('click', () => $('#file-panel').classList.toggle('mobile-open'));
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      $('#file-search').focus();
      $('#file-search').select();
    }
    if (event.key === 'Escape') $('#file-panel').classList.remove('mobile-open');
  });

  const commandInput = $('#command-input');
  commandInput.addEventListener('input', () => {
    commandInput.style.height = 'auto';
    commandInput.style.height = Math.min(commandInput.scrollHeight, 120) + 'px';
  });
  commandInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      const value = commandInput.value;
      commandInput.value = '';
      commandInput.style.height = 'auto';
      void executeSource(value, 'command');
      state.commandIndex = -1;
      state.commandDraft = '';
    } else if (event.key === 'ArrowUp' && !commandInput.value.includes('\n') && state.history.length) {
      event.preventDefault();
      if (state.commandIndex === -1) state.commandDraft = commandInput.value;
      state.commandIndex = Math.min(state.commandIndex + 1, state.history.length - 1);
      commandInput.value = state.history[state.commandIndex];
    } else if (event.key === 'ArrowDown' && state.commandIndex >= 0) {
      event.preventDefault();
      state.commandIndex -= 1;
      commandInput.value = state.commandIndex < 0 ? state.commandDraft : state.history[state.commandIndex];
    }
  });
  $('#execute-command').addEventListener('click', () => {
    const value = commandInput.value;
    commandInput.value = '';
    commandInput.style.height = 'auto';
    void executeSource(value, 'command');
  });

  bindMenus();
}

async function init() {
  initEditor();
  bindEvents();
  await refreshFiles();
  openFile({
    ...EXAMPLES[0],
    isExample: true
  });
  try {
    await bootEngine();
    renderWorkspace([]);
    setStatus('Ready', 'ready');
  } catch (error) {
    setStatus('Engine initialization failed', 'error');
    const block = appendCommandBlock('runtime initialization', 'command');
    appendText(block, error?.message ?? String(error), 'diagnostic');
  }
}

init().catch((error) => {
  setStatus('Application initialization failed', 'error');
  console.error(error);
});
