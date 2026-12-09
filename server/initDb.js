import { closePool, initDatabase } from './db.js';

const shouldSeed = process.argv.includes('--seed');

try {
  await initDatabase({ seedSample: shouldSeed });
  console.log(
    shouldSeed
      ? 'MySQL database initialized with sample data.'
      : 'MySQL database schema initialized successfully.'
  );
} catch (error) {
  console.error('Failed to initialize MySQL database:', error.message);
  process.exitCode = 1;
} finally {
  await closePool();
}
