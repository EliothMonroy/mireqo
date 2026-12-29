import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('..', import.meta.url));
const workflowPath = path.join(repositoryRoot, '.github/workflows/static.yml');

test('Pages workflow publishes the website public directory, not the repository root', () => {
  const workflow = readFileSync(workflowPath, 'utf8');
  assert.match(workflow, /path:\s*apps\/website\/public/);
  // One job, with the test before the upload: a failing page is never published.
  assert.equal(workflow.match(/^ {4}runs-on:/gm).length, 1);
  assert.match(
    workflow,
    /node --test apps\/website\/test\/page\.test\.mjs[^]*upload-pages-artifact/,
  );
});
