import { Hono } from 'hono';

type Env = {
  API_VERSION?: string;
};

const indexRouter = new Hono<{ Bindings: Env }>();

indexRouter.get('/', c => {
  const version = c.env.API_VERSION || 'unknown';
  return c.json({
    message: 'Welcome to Hono API on CloudFlare Workers!',
    timestamp: new Date().toISOString(),
    status: 'healthy',
    version,
  });
});

export default indexRouter;
