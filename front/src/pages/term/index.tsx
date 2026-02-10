import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import type { Session } from '@supabase/supabase-js';
import Button from '../../components/common/Button/Button.tsx';

function App() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleBack = () => {
    if (session) {
      navigate({ to: '/dashboard' });
    } else {
      navigate({ to: '/' });
    }
  };

  return (
    <div>
      <h1>{t('term.title')}</h1>

      <p>{t('term.intro')}</p>

      <hr />

      <h3>{t('term.article1.title')}</h3>
      <p>{t('term.article1.content')}</p>

      <hr />
      <h3>{t('term.article2.title')}</h3>
      <p>{t('term.article2.intro')}</p>
      <ol>
        <li>
          <strong>{t('term.article2.item1')}</strong>
        </li>
        <li>
          <strong>{t('term.article2.item2')}</strong>
        </li>
        <li>{t('term.article2.item3')}</li>
      </ol>

      <hr />

      <h3>{t('term.article3.title')}</h3>
      <p>
        <strong>{t('term.article3.content')}</strong>
      </p>

      <hr />

      <h3>{t('term.article4.title')}</h3>
      <p>
        <strong>{t('term.article4.content')}</strong>
      </p>

      <hr />

      <h3>{t('term.article5.title')}</h3>
      <p>{t('term.article5.content')}</p>

      <hr />

      <h3>{t('term.article6.title')}</h3>
      <p>{t('term.article6.content')}</p>

      <hr />

      <div style={{ marginTop: '3rem', textAlign: 'center' }}>
        <Button variant="outline" onClick={handleBack}>
          {t('common.back')}
        </Button>
      </div>
    </div>
  );
}

export default App;
