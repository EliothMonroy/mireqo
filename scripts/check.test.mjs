import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { runCheck, steps } from './check.mjs';

const every = steps.map((step) => step.name);

function repository(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'mireqo-check-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  // Git hooks export variables that would point git at the outer repository.
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
  execFileSync('git', ['init', '-q'], { cwd: root, env });
  const write = (file, content) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  };
  write('.gitignore', 'node_modules\nignored.js\n');
  write('app.ts', 'one');
  write('notes.md', 'one');
  const check = (options = {}) => {
    const ran = [];
    const status = runCheck({
      root,
      log: () => {},
      run: (name) => {
        ran.push(name);
        return options.result?.(name) ?? 0;
      },
      force: options.force,
    });
    return { ran, status };
  };
  return { root, write, check };
}

test('an unchanged tree only builds again', (t) => {
  const { check } = repository(t);
  assert.deepEqual(check(), { ran: every, status: 0 });
  assert.deepEqual(check(), { ran: ['build'], status: 0 });
});

test('a changed, added or deleted code file runs everything again', (t) => {
  const { root, write, check } = repository(t);
  check();
  write('app.ts', 'two');
  assert.deepEqual(check().ran, every);
  write('untracked.ts', 'new');
  assert.deepEqual(check().ran, every);
  rmSync(path.join(root, 'untracked.ts'));
  assert.deepEqual(check().ran, ['build'], 'back to a tree that passed');
  rmSync(path.join(root, 'app.ts'));
  assert.deepEqual(check().ran, every);
});

test('a document change repeats only the format check', (t) => {
  const { write, check } = repository(t);
  check();
  write('notes.md', 'two');
  assert.deepEqual(check().ran, ['build', 'format:check']);
});

test('different installed packages run everything again', (t) => {
  const { write, check } = repository(t);
  check();
  write('node_modules/.pnpm/lock.yaml', 'other');
  assert.deepEqual(check().ran, every);
});

test('a failure stops the check, is returned and is never reused', (t) => {
  const { check } = repository(t);
  const result = (name) => (name === 'typecheck' ? 2 : 0);
  assert.deepEqual(check({ result }), {
    ran: ['build', 'lint', 'typecheck'],
    status: 2,
  });
  assert.deepEqual(check(), {
    ran: ['build', 'typecheck', 'format:check', 'test'],
    status: 0,
  });
});

test('--force runs every step, and a failure removes the earlier pass', (t) => {
  const { check } = repository(t);
  check();
  const result = (name) => (name === 'test' ? 1 : 0);
  assert.deepEqual(check({ force: true, result }), { ran: every, status: 1 });
  assert.deepEqual(check().ran, ['build', 'test']);
});

test('files edited while a step runs are not recorded as passing', (t) => {
  const { write, check } = repository(t);
  check({
    result: (name) => {
      if (name === 'test') write('app.ts', 'edited during the tests');
    },
  });
  assert.deepEqual(check().ran, every);
});

test('starting it through a symbolic link does not look like a pass', (t) => {
  const { root } = repository(t);
  const link = path.join(root, 'link');
  symlinkSync(fileURLToPath(new URL('.', import.meta.url)), link);
  const { status, stderr } = spawnSync(
    process.execPath,
    [path.join(link, 'check.mjs'), '--bogus'],
    { encoding: 'utf8' },
  );
  assert.match(stderr, /Unknown option: --bogus/);
  assert.equal(status, 1);
});
