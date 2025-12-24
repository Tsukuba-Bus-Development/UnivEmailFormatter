import { Hono } from 'hono';

const indexRouter = new Hono();

indexRouter.get('/', c => {
  return c.json({
    message: 'Welcome to Hono API on CloudFlare Workers!',
    timestamp: new Date().toISOString(),
    status: 'healthy',
  });
});

export default indexRouter;
