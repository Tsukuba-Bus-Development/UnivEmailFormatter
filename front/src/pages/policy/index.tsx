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
      <h1>{t('policy.title')}</h1>
      <p>{t('policy.intro1')}</p>
      <p>{t('policy.intro2')}</p>
      <h2>{t('policy.definitions.title')}</h2>
      <p>{t('policy.definitions.intro')}</p>
      <br />
      {/* use table */}
      <table>
        <thead>
          <tr>
            <th>{t('policy.definitions.term')}</th>
            <th>{t('policy.definitions.definition')}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>{t('policy.definitions.personalInfo')}</td>
            <td>{t('policy.definitions.personalInfoDef')}</td>
          </tr>
          <tr>
            <td>{t('policy.definitions.user')}</td>
            <td>{t('policy.definitions.userDef')}</td>
          </tr>
          <tr>
            <td>{t('policy.definitions.content')}</td>
            <td>{t('policy.definitions.contentDef')}</td>
          </tr>
          <tr>
            <td>{t('policy.definitions.account')}</td>
            <td>{t('policy.definitions.accountDef')}</td>
          </tr>
          <tr>
            <td>{t('policy.definitions.terms')}</td>
            <td>{t('policy.definitions.termsDef')}</td>
          </tr>
        </tbody>
      </table>
      <h2>{t('policy.collection.title')}</h2>
      <p>{t('policy.collection.intro')}</p>
      <p>
        <strong>{t('policy.collection.purpose')}</strong>
        {t('policy.collection.purposeContent')}
      </p>
      <p>{t('policy.collection.consent')}</p>
      <p>{t('policy.collection.disclosure')}</p>
      <p>{t('policy.collection.sharing')}</p>
      <h2>{t('policy.contact.title')}</h2>
      <p>{t('policy.contact.content')}</p>
      <br />
      {t('policy.contact.web')} <br />
      {t('policy.contact.email')}
      <h2>{t('policy.law.title')}</h2>
      <p>{t('policy.law.content')}</p>
      <p>
        <strong>{t('policy.law.severability')}</strong>
        {t('policy.law.severabilityContent')}
      </p>
      <h2>{t('policy.changes.title')}</h2>
      <p>{t('policy.changes.content')}</p>
      <p>{t('policy.changes.effectiveDate')}</p>
      <div style={{ marginTop: '3rem', textAlign: 'center' }}>
        <Button variant="outline" onClick={handleBack}>
          {t('common.back')}
        </Button>
      </div>
    </div>
  );
}

export default App;
