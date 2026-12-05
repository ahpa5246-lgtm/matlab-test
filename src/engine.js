import { createBrowserMathJSLabRuntime } from 'mathjslab/runtime/browser';
import { findFileByName, getStoredValue, setStoredValue } from './storage.js';

export const WORKSPACE_PREFIX = '\u001eMLAB_WORKSPACE:';

let runtime;
let session;

function abortableDelay(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('Execution cancelled.'));
      return;
    }
    const timer = setTimeout(finish, milliseconds);
    function finish() {
      signal?.removeEventListener('abort', abort);
      resolve();
    }
    function abort() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      reject(signal?.reason ?? new Error('Execution cancelled.'));
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
}

async function handleHostEffect(effect, context = {}) {
  switch (effect.type) {
    case 'read-text': {
      const file = await findFileByName(effect.reference);
      if (!file) throw new Error('load: file not found in this browser workspace: ' + effect.reference);
      return { value: file.content };
    }
    case 'read-binary': {
      const file = await findFileByName(effect.reference);
      if (!file) throw new Error('load: file not found in this browser workspace: ' + effect.reference);
      return { value: new TextEncoder().encode(file.content).buffer };
    }
    case 'storage-get':
      return { value: await getStoredValue(effect.key) };
    case 'storage-set':
      await setStoredValue(effect.key, effect.value);
      return {};
    case 'clock-now':
      return { value: Date.now() };
    case 'delay':
      await abortableDelay(effect.milliseconds, context.signal);
      return {};
    case 'publish-output':
      return { value: effect.output };
    default:
      throw new Error('M-Lab does not provide the requested host capability: ' + effect.type);
  }
}

export async function bootEngine() {
  if (session) return session;
  runtime = createBrowserMathJSLabRuntime({
    workerFactory: () => new Worker(new URL('./mathjslab.worker.js', import.meta.url), {
      type: 'module',
      name: 'm-lab-interpreter'
    }),
    host: { request: handleHostEffect },
    maxWorkers: 1
  });
  session = await runtime.createSession({ parfor: 'fallback' });
  const initialized = await session.execute('clear', { timeoutMs: 30000 });
  if (initialized.status !== 'success') {
    throw new Error(initialized.diagnostics.map((item) => item.message).join('\n') || 'Interpreter initialization failed.');
  }
  return session;
}

export async function executeCode(source, options = {}) {
  if (!session) await bootEngine();
  return session.execute(source, { timeoutMs: 60000, ...options });
}

export async function interruptExecution() {
  if (session) await session.interrupt('Execution stopped by the user.');
}

export async function resetWorkspace() {
  if (!session) await bootEngine();
  await session.reset();
  return executeCode('clear');
}

export function splitRuntimeOutputs(result) {
  let workspace = null;
  const outputs = [];
  for (const output of result.outputs ?? []) {
    if (output.type === 'text' && output.text.startsWith(WORKSPACE_PREFIX)) {
      try {
        workspace = JSON.parse(output.text.slice(WORKSPACE_PREFIX.length));
      } catch {
        workspace = [];
      }
    } else {
      outputs.push(output);
    }
  }
  return { ...result, outputs, workspace };
}

export async function disposeEngine() {
  await runtime?.dispose();
  runtime = undefined;
  session = undefined;
}
