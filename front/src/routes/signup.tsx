import { createFileRoute, useNavigate } from '@tanstack/react-router';
import VisiterLayout from '../layouts/visiter.tsx';
import SignupForm from '../components/common/auth/SignupForm';

const Signup = () => {
  const navigate = useNavigate();

  const handleSignupSuccess = () => {
    // 新規登録成功時の処理
    console.log('新規登録に成功しました');
  };

  const handleSwitchToLogin = () => {
    navigate({ to: '/dashboard' });
  };

  return (
    <SignupForm
      onSignupSuccess={handleSignupSuccess}
      onSwitchToLogin={handleSwitchToLogin}
    />
  );
};

export const Route = createFileRoute('/signup')({
  component: () => (
    <VisiterLayout>
      <Signup />
    </VisiterLayout>
  ),
});
