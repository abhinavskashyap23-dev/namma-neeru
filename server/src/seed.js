import { config } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { seedCaps, seedDemo } from './seedData.js';

if (!config.seedPassword) throw new Error('Set SEED_PASSWORD first');
await connectDb();
await seedCaps();
console.log((await seedDemo(config.seedPassword)) ? 'Demo data created' : 'Users already exist: nothing changed');
await disconnectDb();
