import { createFileRoute } from '@tanstack/react-router';

import VisiterLayout from '../layouts/visiter.tsx';
import Term from '../pages/term/index.tsx';

export const Route = createFileRoute('/term')({
  component: () => (
    <VisiterLayout>
      <Term />
    </VisiterLayout>
  ),
});
