import { createFileRoute } from '@tanstack/react-router';
import VisiterLayout from '../layouts/visiter.tsx';
import AuthForm from '../components/common/auth/AuthForm';

const Login = () => {
  const handleLoginSuccess = () => {
    // ログイン成功時の処理（必要に応じて）
    console.log('ログインに成功しました');
  };

  return <AuthForm onAuthSuccess={handleLoginSuccess} />;
};

export const Route = createFileRoute('/login')({
  component: () => (
    <VisiterLayout>
      <Login />
    </VisiterLayout>
  ),
});
