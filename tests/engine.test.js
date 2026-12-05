import test from 'node:test';
import assert from 'node:assert/strict';
import { InProcessMathJSLabRuntime } from 'mathjslab/runtime';

async function withSession(run) {
  const runtime = new InProcessMathJSLabRuntime({ sessionDefaults: { parfor: 'fallback' } });
  const session = await runtime.createSession({ parfor: 'fallback' });
  try {
    await run(session);
  } finally {
    await runtime.dispose();
  }
}

function outputText(result) {
  return result.outputs.filter((output) => output.type === 'text').map((output) => output.text).join('\n');
}

test('evaluates matrix expressions and determinant', async () => {
  await withSession(async (session) => {
    const result = await session.execute('A = [1 2; 3 4]; det(A)');
    assert.equal(result.status, 'success', result.diagnostics.map((item) => item.message).join('\n'));
    assert.match(outputText(result), /-2/);
  });
});

test('keeps variables between command executions', async () => {
  await withSession(async (session) => {
    const first = await session.execute('answer = 6 * 7');
    const second = await session.execute('answer');
    assert.equal(first.status, 'success');
    assert.equal(second.status, 'success');
    assert.match(outputText(second), /42/);
  });
});

test('emits a serializable visualization request for plot', async () => {
  await withSession(async (session) => {
    const result = await session.execute('x = 1:5; plot(x, x.^2)');
    assert.equal(result.status, 'success', result.diagnostics.map((item) => item.message).join('\n'));
    assert.ok(result.outputs.some((output) => output.type === 'visualization' && output.renderer === 'plotly'));
  });
});
