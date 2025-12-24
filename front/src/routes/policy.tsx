import { createFileRoute } from '@tanstack/react-router';

import VisiterLayout from '../layouts/visiter.tsx';
import Policy from '../pages/policy/index.tsx';

export const Route = createFileRoute('/policy')({
  component: () => (
    <VisiterLayout>
      <Policy />
    </VisiterLayout>
  ),
});
