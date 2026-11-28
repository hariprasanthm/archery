import { connectDb, disconnectDb } from '../db.js';
import { seedAll } from './seed.js';

const res = await (async () => {
  await connectDb();
  try {
    return await seedAll();
  } finally {
    await disconnectDb();
  }
})();
console.log('Seeded:', res);
