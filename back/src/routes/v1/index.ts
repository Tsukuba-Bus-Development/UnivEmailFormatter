import { Hono } from 'hono';
import authRouter from './auth';
import userRouter from './user';

const v1Router = new Hono();

// 認証関連エンドポイント（認証不要）
v1Router.route('/auth', authRouter);

// ユーザー関連エンドポイント（認証必須）
v1Router.route('/user', userRouter);

export default v1Router;

