import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import indexRouter from './routes/index';
import apiRouter from './routes/api';
import authRouter from './routes/auth';
import analyticsRouter from './routes/analytics';
import v1Router from './routes/v1/index';

import type { User } from '@supabase/supabase-js';

type Variables = {
  user: User;
};

// Initialize Hono app
const app = new Hono<{ Variables: Variables }>();

// Middleware
app.use('*', logger());
app.use(
  '*',
  cors({
    origin: _origin => '*',
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  })
);

// Routes
app.route('/', indexRouter);
app.route('/api', apiRouter);
app.route('/api/auth', authRouter);
app.route('/analytics', analyticsRouter); // 認証不要（既存維持）
app.route('/api/v1', v1Router); // 新しいv1エンドポイント

// 404 handler
app.notFound(c => {
  return c.json({ error: 'Not Found', path: c.req.path }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error('Error:', err);
  return c.json(
    {
      error: 'Internal Server Error',
      message: err.message,
    },
    500
  );
});

export default app;
