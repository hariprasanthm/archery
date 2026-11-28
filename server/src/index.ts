import { config } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { createApp } from './app.js';
import { seedAll } from './seed/seed.js';
import { startScheduler } from './jobs/scheduler.js';
import { initPush } from './services/push.js';
import { runAllSyncs } from './services/sync.js';
import { SyncStatus } from './models/index.js';

async function main() {
  await connectDb();
  await seedAll(); // idempotent upsert of educational content
  initPush();
  const app = createApp();
  const server = app.listen(config.port, () => console.log(`[api] ArcheryVerse API listening on http://localhost:${config.port}`));
  startScheduler();
  // first boot: pull official data once so the calendar & news aren't empty
  if (config.sync.enabled && !(await SyncStatus.exists({ status: 'ok' }))) {
    runAllSyncs().then(() => console.log('[sync] initial synchronisation finished')).catch((e) => console.error('[sync] initial', e));
  }
  const shutdown = async () => {
    server.close();
    await disconnectDb();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
