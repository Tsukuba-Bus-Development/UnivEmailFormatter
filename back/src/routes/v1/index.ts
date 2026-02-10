import { Hono } from 'hono';
import authRouter from './auth';
import userRouter from './user';
import supportRouter from './support';

const v1Router = new Hono();

// 認証関連エンドポイント（認証不要）
v1Router.route('/auth', authRouter);

// ユーザー関連エンドポイント（認証必須）
v1Router.route('/user', userRouter);

// サポートエージェント（認証不要）
v1Router.route('/support', supportRouter);

export default v1Router;
