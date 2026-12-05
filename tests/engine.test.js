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

test('prepares a 3D surface from meshgrid data', async () => {
  await withSession(async (session) => {
    const result = await session.execute('x = -1:0.5:1; y = -1:0.5:1; [X, Y] = meshgrid(x, y); Z = X.^2 + Y.^2; surf(X, Y, Z)');
    assert.equal(result.status, 'success', result.diagnostics.map((item) => item.message).join('\\n'));
    const visualization = result.outputs.find((output) => output.type === 'visualization');
    assert.ok(visualization);
    assert.equal(visualization.request.type, 'surf');
  });
});

test('prepares a 3D line plot', async () => {
  await withSession(async (session) => {
    const result = await session.execute('plot3([1 2 3], [1 4 9], [1 8 27])');
    assert.equal(result.status, 'success', result.diagnostics.map((item) => item.message).join('\\n'));
    const visualization = result.outputs.find((output) => output.type === 'visualization');
    assert.ok(visualization);
    assert.equal(visualization.request.type, 'plot3');
  });
});

test('returns a diagnostic for an undefined variable instead of crashing the session', async () => {
  await withSession(async (session) => {
    const failed = await session.execute('unknown_mlab_variable');
    assert.equal(failed.status, 'error');
    assert.ok(failed.diagnostics.length > 0);
    const recovered = await session.execute('2 + 2');
    assert.equal(recovered.status, 'success');
    assert.match(outputText(recovered), /4/);
  });
});
