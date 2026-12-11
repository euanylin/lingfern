import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const message = 'Open dialogs with showModal() from src/app/modal.ts. HTMLDialogElement.showModal() skips the shared focus trap, scrollbar gutter and backdrop press.';
const pastCalls = [
  ['src/app/useTaskDialog.ts', 'dialog.current?.showModal();'],
  ['src/app/MaterialWorkspace.tsx', 'dialog.showModal();'],
  ['src/app/App.tsx', 'updateDialog.current?.showModal();'],
];

function pastSource(path) {
  try {
    return execFileSync('git', ['show', `e4d0c12:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 128) return undefined;
    throw error;
  }
}

function restricted(result) {
  return result.messages.filter(item => item.ruleId === 'no-restricted-syntax').map(item => item.message);
}

test('raw dialog.showModal from e4d0c12 is rejected and the shared opener is not', async () => {
  const eslint = new ESLint({ cwd: process.cwd() });
  for (const [path, call] of pastCalls) {
    const source = pastSource(path);
    if (source !== undefined) assert.match(source, new RegExp(call.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const [result] = await eslint.lintText(`export function open(dialog: HTMLDialogElement & { current?: HTMLDialogElement | null }) { ${call} }\n`, { filePath: path });
    assert.deepEqual(restricted(result), [message]);
    if (source !== undefined) {
      const [historical] = await eslint.lintText(source, { filePath: path });
      assert.ok(restricted(historical).includes(message), path);
    }
  }
  const [computed] = await eslint.lintText(`export function open(dialog: HTMLDialogElement) { dialog['showModal'](); }
`, { filePath: 'src/app/App.tsx' });
  assert.deepEqual(restricted(computed), [message]);
  const [other] = await eslint.lintText(`export function run(receiver: { show: () => void }) { const showModal = 'show'; receiver[showModal](); }
`, { filePath: 'src/app/App.tsx' });
  assert.deepEqual(restricted(other), []);
  const current = await eslint.lintFiles(['src/app/modal.ts', 'src/app/useTaskDialog.ts', 'src/app/App.tsx', 'src/app/MaterialWorkspace.tsx']);
  for (const result of current) assert.deepEqual(restricted(result), [], result.filePath);
});
