import { Hono } from 'hono';
import authRouter from './auth';

const apiRouter = new Hono();

// 認証ルートを追加
apiRouter.route('/auth', authRouter);

apiRouter.get('/health', c => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: Date.now(),
  });
});

apiRouter.get('/hello/:name', c => {
  const name = c.req.param('name');
  return c.json({
    message: `Hello, ${name}!`,
    timestamp: new Date().toISOString(),
  });
});

export default apiRouter;
