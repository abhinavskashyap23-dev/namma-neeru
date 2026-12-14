import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/error.js';
import admin from './routes/admin.js';
import auth from './routes/auth.js';
import bookings from './routes/bookings.js';
import complaints from './routes/complaints.js';
import insights from './routes/insights.js';
import operators from './routes/operators.js';
import prices from './routes/prices.js';

const CLIENT_DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

const limiter = (limit, message) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: message },
  });

export function createApp({ loginLimit = 20, apiLimit = 1000 } = {}) {
  const app = express();
  app.set('trust proxy', config.isProduction ? 1 : false); // Render sits one proxy in front
  app.use(helmet());
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    const up = mongoose.connection.readyState === 1;
    res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'database unavailable' });
  });

  app.use('/api', limiter(apiLimit, 'Too many requests. Try again in a few minutes.'));
  app.use(
    ['/api/auth/login', '/api/auth/register', '/api/auth/password'],
    limiter(loginLimit, 'Too many attempts. Try again in 15 minutes.'),
  );
  app.use('/api/auth', auth);
  app.use('/api/prices', prices);
  app.use('/api/bookings', bookings);
  app.use('/api/complaints', complaints);
  app.use('/api/operators', operators);
  app.use('/api/insights', insights);
  app.use('/api/admin', admin);
  app.use('/api', notFound);

  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false }));
    app.use((req, res, next) => {
      if (!['GET', 'HEAD'].includes(req.method) || path.extname(req.path)) return next();
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  }
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
