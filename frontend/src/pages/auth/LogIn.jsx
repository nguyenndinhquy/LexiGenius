import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n';
import { errorText } from '../../hooks/useApiError';
import DemoButton from '../../components/DemoButton';
import { useDemoInfo } from '../../hooks/queries';
import { AuthLayout, Field, FormMessage } from './AuthForm';

const LogIn = () => {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const demo = useDemoInfo().data;
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ''}`
    : '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError(t('auth.fillAll'));
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={t('auth.login')}
      subtitle={t('auth.welcomeBack')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="text-fg underline underline-offset-4">
            {t('auth.signup')}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field
          id="email"
          type="email"
          label={t('auth.email')}
          autoComplete="email"
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          id="password"
          type="password"
          label={t('auth.password')}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="text-right">
          <Link to="/forgot-password" className="text-xs text-muted hover:text-fg">
            {t('auth.forgot')}
          </Link>
        </div>
        <FormMessage error={error} />
        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? t('auth.signingIn') : t('auth.login')}
        </button>
      </form>
      {demo?.enabled && (
        <div className="mt-6 space-y-2 border-t border-line pt-6 text-center">
          <DemoButton className="btn-ghost w-full" redirectTo={redirectTo} />
          <p className="text-xs text-muted">
            {t('demo.credentials', { email: demo.email, password: demo.password })}
          </p>
        </div>
      )}
    </AuthLayout>
  );
};

export default LogIn;
