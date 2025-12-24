import { useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';

function App() {
  const navigate = useNavigate();

  useEffect(() => {
    // ダッシュボードページにリダイレクト
    navigate({ to: '/dashboard' });
  }, [navigate]);

  return (
    <div className="app">
      <div>ダッシュボードにリダイレクト中...</div>
    </div>
  );
}

export default App;
