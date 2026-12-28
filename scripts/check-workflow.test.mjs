import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { steps } from './check.mjs';

const read = (file) =>
  readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const workflow = read('.github/workflows/check.yml');
const jobs = Object.fromEntries(
  workflow
    .slice(workflow.indexOf('\njobs:\n') + 7)
    .split(/^(?= {2}\w[\w-]*:$)/m)
    .map((job) => [job.match(/^ {2}([\w-]+):/)[1], job]),
);

test('the workflow runs every step of the local check', () => {
  const { scripts } = JSON.parse(read('package.json'));
  const [, groups] = jobs.static.match(/ checks: \[(.*)\]/);
  const atOnce = groups.replaceAll("'", '').split(/,? /);
  const mobile = 'pnpm --filter @mireqo/mobile test';
  assert.equal(scripts.test, `pnpm run test:packages && ${mobile}`);
  assert.deepEqual(
    ['build', ...atOnce].sort(),
    steps.map(({ name }) => (name === 'test' ? 'test:packages' : name)).sort(),
  );
  assert.match(jobs.static, /run: pnpm run build\n/);
  assert.ok(
    jobs.mobile.includes(
      `run: ${mobile} --shard=\${{ matrix.shard }}/\${{ strategy.job-total }}\n`,
    ),
  );
});

test('the required check waits for every other job, also after a failure', () => {
  const { check, ...others } = jobs;
  assert.deepEqual(
    check
      .match(/needs: \[(.*)\]/)[1]
      .split(', ')
      .sort(),
    Object.keys(others).sort(),
  );
  assert.match(check, /if: \$\{\{ always\(\) \}\}/);
  assert.match(check, /all\(\. == "success"\)/);
  // It would turn a failed job into a success.
  assert.doesNotMatch(workflow, /continue-on-error/);
});
