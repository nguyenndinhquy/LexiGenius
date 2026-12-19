import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { errorText } from '../hooks/useApiError';
import { useDemoInfo } from '../hooks/queries';

/** One click into the demo account (with sample decks). Renders nothing when demo mode is off. */
const DemoButton = ({ className = 'btn-primary', redirectTo = '/' }) => {
  const { t } = useI18n();
  const { loginDemo } = useAuth();
  const navigate = useNavigate();
  const { data } = useDemoInfo();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');

  if (!data?.enabled) return null;

  const open = async () => {
    setError('');
    setOpening(true);
    try {
      await loginDemo();
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(errorText(t, err));
      setOpening(false);
    }
  };

  return (
    <>
      <button type="button" onClick={open} disabled={opening} className={className}>
        {opening ? t('demo.opening') : t('demo.try')}
      </button>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </>
  );
};

export default DemoButton;
