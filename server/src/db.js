import mongoose from 'mongoose';
import { config } from './config.js';

let memoryServer;

export async function connectDb() {
  let uri = config.mongoUri;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('namma-neeru');
    console.log('MONGODB_URI not set: using a temporary in-memory MongoDB');
  }
  // Naming the database here means an Atlas connection string can be pasted unchanged.
  await mongoose.connect(uri, { dbName: 'namma-neeru', serverSelectionTimeoutMS: 15000 });
  // Unique indexes must exist before we accept traffic.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export async function disconnectDb() {
  await mongoose.disconnect();
  await memoryServer?.stop();
}
