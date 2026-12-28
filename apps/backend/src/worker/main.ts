import { config } from '../config.ts';
import { connect, ready } from '../db/database.ts';
import { runJob, type Job } from './jobs.ts';
const db = connect(config().databaseUrl);
// No live source exists yet.
const jobs: Job[] = [];
const interval = 60_000;
let stopping = false;
let wake: (() => void) | undefined;
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    stopping = true;
    wake?.();
  });
try {
  await ready(db);
  console.log(
    JSON.stringify({ message: 'Worker started', sources: jobs.length }),
  );
  while (!stopping) {
    for (const job of jobs) {
      if (stopping) break;
      try {
        console.log(
          JSON.stringify({ source: job.source, result: await runJob(db, job) }),
        );
      } catch {
        console.error(
          JSON.stringify({ source: job.source, error: 'IMPORT_UNAVAILABLE' }),
        );
      }
    }
    if (!stopping)
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, interval);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
  }
} catch {
  console.error(
    'Worker startup failed; check database configuration and migrations',
  );
  process.exitCode = 1;
} finally {
  await db.destroy();
}
