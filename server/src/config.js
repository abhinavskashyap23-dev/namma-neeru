import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
  for (const key of ['MONGODB_URI', 'JWT_SECRET']) {
    if (!process.env[key]) throw new Error(`${key} must be set in production`);
  }
  if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
}

export const config = {
  isProduction,
  // Hosts set PORT. API_PORT wins locally, where other tools may set PORT for the web server.
  port: Number(process.env.API_PORT || process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  // Outside production a random secret is fine: it only logs people out on restart.
  jwtSecret: process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex'),
  seedPassword: process.env.SEED_PASSWORD || '',
  sessionHours: 12,
};
