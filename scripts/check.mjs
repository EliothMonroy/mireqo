import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Documents only affect the format check; no other step reads them.
const isDocument = (file) => file.endsWith('.md');

// `reads` tells which files can change a step's result. Build always runs,
// because its ignored output can differ from the sources it was made from.
export const steps = [
  { name: 'build' },
  { name: 'lint', reads: (file) => !isDocument(file) },
  {
    name: 'typecheck',
    reads: (file) => !isDocument(file),
    // The build step already type-checks these two with the same options.
    command: [
      '-r',
      '--filter=!@mireqo/contracts',
      '--filter=!@mireqo/backend',
      '--if-present',
      'typecheck',
    ],
  },
  { name: 'format:check', reads: () => true },
  { name: 'test', reads: (file) => !isDocument(file) },
];

function listFiles(root) {
  const result = spawnSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  if (result.status !== 0) throw new Error(`git ls-files: ${result.stderr}`);
  return [...new Set(result.stdout.split('\0').filter(Boolean))].sort();
}

// Content of every file the step reads, plus the runtime and the packages
// actually installed, which can differ from the lockfile.
function fingerprint(root, step) {
  const hash = createHash('sha256');
  const add = (label, content) =>
    hash.update(`${label}\0${content.length}\0`).update(content);
  add('step', step.name);
  add('node', process.version);
  const installed = path.join(root, 'node_modules/.pnpm/lock.yaml');
  add('installed', existsSync(installed) ? readFileSync(installed) : 'none');
  for (const file of listFiles(root).filter(step.reads)) {
    const full = path.join(root, file);
    const stat = lstatSync(full, { throwIfNoEntry: false });
    if (!stat) add(file, 'deleted');
    else if (stat.isSymbolicLink()) add(file, `link ${readlinkSync(full)}`);
    else if (stat.isFile()) add(file, readFileSync(full));
  }
  return hash.digest('hex');
}

export function runCheck({ root, force = false, run, log = console.log }) {
  const directory = path.join(root, 'node_modules/.cache/mireqo-check');
  for (const step of steps) {
    const key = step.reads && fingerprint(root, step);
    const record = key && path.join(directory, `${key}.txt`);
    if (record && !force && existsSync(record)) {
      log(
        `${step.name}: not run again. The same files passed at ${readFileSync(record, 'utf8')} (--force runs it).`,
      );
      continue;
    }
    const status = run(step.name, step.command);
    if (status !== 0) {
      // With --force, the same files may have an older pass that no longer holds.
      if (record) rmSync(record, { force: true });
      return status;
    }
    // A file edited while the step ran leaves unknown what was checked.
    if (record && fingerprint(root, step) === key) {
      mkdirSync(directory, { recursive: true });
      writeFileSync(record, new Date().toISOString());
    }
  }
  return 0;
}

// A Node older than the pinned one has no import.meta.main. Without the fallback
// this would do nothing there and exit with 0.
if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const unknown = process.argv.slice(2).filter((arg) => arg !== '--force');
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(' ')}`);
  process.exit(
    runCheck({
      root,
      force: process.argv.includes('--force'),
      run: (name, command = ['run', name]) => {
        const result = spawnSync('pnpm', command, {
          cwd: root,
          stdio: 'inherit',
        });
        if (result.error) console.error(result.error.message);
        return result.status ?? 1;
      },
    }),
  );
}
