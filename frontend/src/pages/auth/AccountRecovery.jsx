import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n';
import { errorText } from '../../hooks/useApiError';
import { AuthLayout, Field, FormMessage } from './AuthForm';

export const ForgotPassword = () => {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ submitting: false, error: '', sent: false });

  const submit = async (e) => {
    e.preventDefault();
    setState({ submitting: true, error: '', sent: false });
    try {
      await authApi.forgotPassword(email.trim());
      setState({ submitting: false, error: '', sent: true });
    } catch (err) {
      setState({ submitting: false, error: errorText(t, err), sent: false });
    }
  };

  return (
    <AuthLayout
      title={t('auth.forgotTitle')}
      subtitle={t('auth.forgotSubtitle')}
      footer={
        <Link to="/login" className="text-fg underline underline-offset-4">
          {t('auth.backToLogin')}
        </Link>
      }
    >
      <form onSubmit={submit} className="space-y-4">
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
        <FormMessage error={state.error} success={state.sent ? t('auth.resetSent') : ''} />
        <button type="submit" disabled={state.submitting} className="btn-primary w-full">
          {t('auth.sendResetLink')}
        </button>
      </form>
    </AuthLayout>
  );
};

export const ResetPassword = () => {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState({ submitting: false, error: '', done: false });

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 8) return setState((s) => ({ ...s, error: t('auth.passwordShort') }));
    if (password !== confirm) return setState((s) => ({ ...s, error: t('auth.passwordMismatch') }));
    setState({ submitting: true, error: '', done: false });
    try {
      await authApi.resetPassword({ token, new_password: password });
      setState({ submitting: false, error: '', done: true });
    } catch (err) {
      setState({ submitting: false, error: errorText(t, err), done: false });
    }
  };

  if (!token) {
    return (
      <AuthLayout title={t('auth.resetTitle')}>
        <FormMessage error={t('auth.missingToken')} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t('auth.resetTitle')}>
      {state.done ? (
        <div className="space-y-4">
          <FormMessage success={t('auth.resetDone')} />
          <Link to="/login" className="btn-primary w-full">
            {t('auth.login')}
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field
            id="new-password"
            type="password"
            label={t('auth.newPassword')}
            hint={t('auth.passwordHint')}
            autoComplete="new-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Field
            id="confirm"
            type="password"
            label={t('auth.confirmPassword')}
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <FormMessage error={state.error} />
          <button type="submit" disabled={state.submitting} className="btn-primary w-full">
            {t('auth.resetButton')}
          </button>
        </form>
      )}
    </AuthLayout>
  );
};

export const VerifyEmail = () => {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { refreshUser } = useAuth();
  const [state, setState] = useState(token ? 'pending' : 'error');
  const [error, setError] = useState(token ? '' : t('auth.missingToken'));
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single-use: guard against StrictMode's double effect.
    if (!token || started.current) return;
    started.current = true;
    authApi
      .verifyEmail(token)
      .then(() => {
        setState('done');
        refreshUser();
      })
      .catch((err) => {
        setState('error');
        setError(errorText(t, err));
      });
  }, [token, t, refreshUser]);

  return (
    <AuthLayout title={t('auth.verifyTitle')}>
      {state === 'pending' && <p className="text-muted">{t('auth.verifying')}</p>}
      {state === 'done' && <FormMessage success={t('auth.verified')} />}
      {state === 'error' && <FormMessage error={error} />}
      {state !== 'pending' && (
        <Link to="/" className="btn-ghost mt-6">
          {t('error.home')}
        </Link>
      )}
    </AuthLayout>
  );
};
