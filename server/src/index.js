import { createApp } from './app.js';
import { config } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { seedCaps, seedDemo } from './seedData.js';

await connectDb();
await seedCaps();
if (config.seedPassword && (await seedDemo(config.seedPassword))) console.log('Demo data created');

const server = createApp().listen(config.port, () =>
  console.log(`Namma Neeru API on http://localhost:${config.port}`),
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () =>
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    }),
  );
}
