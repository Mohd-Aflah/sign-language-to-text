import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraProblem } from '../src/camera.js';
test('each camera problem has its own message', () => {
  const error = (name) => cameraProblem({ name });
  assert.match(cameraProblem({ name: 'TypeError' }, { secure: false, supported: false }), /https/);
  assert.match(cameraProblem({ name: 'TypeError' }, { supported: false }), /cannot use a camera/);
  assert.match(error('NotAllowedError'), /blocked/);
  assert.match(error('NotFoundError'), /No camera/);
  assert.match(error('OverconstrainedError'), /No camera/);
  assert.match(error('NotReadableError'), /in use/);
  assert.match(error('DetectorError'), /detector/);
  assert.match(error('Other'), /could not start/);
  assert.match(cameraProblem(), /could not start/);
});
