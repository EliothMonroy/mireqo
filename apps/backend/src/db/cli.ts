import { seedDemo } from './demo.ts';
import { config } from '../config.ts';
import { connect, defaultTimeouts, migrationTimeouts } from './database.ts';
import { migrate } from './migrations.ts';
const operation = process.argv[2];
const db = connect(
  config().databaseUrl,
  operation === 'migrate' ? migrationTimeouts : defaultTimeouts,
);
try {
  if (operation === 'migrate') await migrate(db);
  else if (operation === 'seed-demo')
    await seedDemo(db, config().databaseUrl, process.argv[3]);
  else throw new Error('Expected migrate or seed-demo');
  console.log('Database operation completed');
} catch (error) {
  // The message of a network failure holds the address, so its code has to do.
  const { code, message, syscall } = error as NodeJS.ErrnoException;
  console.error(
    `Database operation failed: ${syscall || !message ? code : message}`,
  );
  process.exitCode = 1;
} finally {
  await db.destroy();
}
