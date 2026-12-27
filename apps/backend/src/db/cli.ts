import { seedDemo } from './demo.ts';
import { config } from '../config.ts';
import { connect, defaultTimeouts, migrationTimeouts } from './database.ts';
import { migrate, seed } from './migrations.ts';
const operation = process.argv[2];
const db = connect(
  config().databaseUrl,
  operation === 'migrate' ? migrationTimeouts : defaultTimeouts,
);
try {
  if (operation === 'migrate') await migrate(db);
  else if (operation === 'seed') await seed(db);
  else if (operation === 'seed-demo')
    await seedDemo(db, config().databaseUrl, process.argv[3]);
  else throw new Error('Expected migrate, seed, or seed-demo');
  console.log('Database operation completed');
} catch {
  console.error(
    'Database operation failed; check configuration and database availability',
  );
  process.exitCode = 1;
} finally {
  await db.destroy();
}
