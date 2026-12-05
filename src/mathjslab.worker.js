import { CharString, FunctionHandle, MultiArray } from 'mathjslab';
import { InProcessMathJSLabRuntime, RuntimeWorkerServer } from 'mathjslab/runtime';

const WORKSPACE_PREFIX = '\u001eMLAB_WORKSPACE:';

function describeEntry(name, entry) {
  const value = entry?.node;
  let type = value?.constructor?.name ?? 'Value';
  let size = '1 × 1';

  if (value instanceof MultiArray) {
    type = 'Array';
    size = value.dimension.join(' × ');
  } else if (value instanceof CharString) {
    type = 'String';
  } else if (value instanceof FunctionHandle) {
    type = 'Function';
    size = '—';
  }

  return { name, type, size };
}

function readWorkspace(interpreter) {
  if (!interpreter?.context?.currentScope) return [];
  const context = interpreter.context;
  const names = context.currentScope.nameTable ?? {};
  return Object.entries(names)
    .filter(([name, entry]) => entry && entry.node && !context.nativeNameSet?.has(name))
    .map(([name, entry]) => describeEntry(name, entry))
    .sort((a, b) => a.name.localeCompare(b.name));
}

new RuntimeWorkerServer(globalThis, (host) => {
  let activeInterpreter;
  const localRuntime = new InProcessMathJSLabRuntime({
    host,
    sessionDefaults: { parfor: 'fallback' },
    evaluate: (interpreter, operation) => {
      activeInterpreter = interpreter;
      return { value: operation() };
    }
  });

  return {
    async createSession(options) {
      const session = await localRuntime.createSession(options);
      return {
        parse: (source) => session.parse(source),
        async execute(source, executionOptions) {
          const result = await session.execute(source, executionOptions);
          const workspace = readWorkspace(activeInterpreter);
          return {
            ...result,
            outputs: [
              ...result.outputs,
              { type: 'text', text: WORKSPACE_PREFIX + JSON.stringify(workspace) }
            ]
          };
        },
        interrupt: (reason) => session.interrupt(reason),
        reset: () => session.reset(),
        dispose: () => session.dispose()
      };
    },
    dispose: () => localRuntime.dispose()
  };
});
