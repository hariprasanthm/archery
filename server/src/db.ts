import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { config, DATA_DIR } from './config.js';

let embedded: { stop: () => Promise<boolean> } | null = null;

/**
 * Connects to MongoDB. When MONGODB_URI is not configured we start an embedded
 * mongod (via mongodb-memory-server) that persists to server/.data/db so a
 * single-user local install needs no separate database setup.
 */
export async function connectDb(uri = config.mongoUri, opts: { ephemeral?: boolean } = {}) {
  let target = uri;
  if (!target) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const instance: Record<string, unknown> = {};
    if (!opts.ephemeral) {
      const dbPath = path.join(DATA_DIR, 'db');
      fs.mkdirSync(dbPath, { recursive: true });
      Object.assign(instance, { dbPath, storageEngine: 'wiredTiger', port: 27027 });
    }
    const server = await MongoMemoryServer.create({ instance });
    embedded = server;
    target = server.getUri('archeryverse');
    if (!opts.ephemeral) console.log(`[db] embedded MongoDB running (data: ${path.join(DATA_DIR, 'db')})`);
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(target, { dbName: 'archeryverse' });
  await mongoose.connection.syncIndexes();
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
  if (embedded) await embedded.stop();
  embedded = null;
}
