import { createFileRoute } from '@tanstack/react-router';
import VisiterLayout from '../layouts/visiter.tsx';
import ForgotPasswordForm from '../components/common/auth/ForgotPasswordForm';

export const Route = createFileRoute('/forgot-password')({
  component: () => (
    <VisiterLayout>
      <ForgotPasswordForm />
    </VisiterLayout>
  ),
});
