import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, browserTimezone } from '../api';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES, useI18n } from '../i18n';
import { useToast } from '../components/ui/Toast';
import { errorText } from '../hooks/useApiError';

const Section = ({ title, description, children }) => (
  <section className="grid gap-4 border-t border-line py-8 sm:grid-cols-[200px_1fr]">
    <div>
      <h2 className="font-medium">{title}</h2>
      {description && <p className="mt-1 text-xs text-muted">{description}</p>}
    </div>
    <div className="min-w-0">{children}</div>
  </section>
);

const CARD_TYPES = ['recognition', 'production', 'cloze', 'listening'];

const StudySettings = () => {
  const { t } = useI18n();
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState(String(user?.daily_new_limit ?? 20));
  const [timezone, setTimezone] = useState(user?.timezone || browserTimezone());
  const [cardTypes, setCardTypes] = useState(user?.card_types || ['recognition', 'production']);
  const [saving, setSaving] = useState(false);
  const detected = browserTimezone();

  const submit = async (e) => {
    e.preventDefault();
    const value = Number(limit);
    if (!Number.isInteger(value) || value < 0 || value > 500) {
      toast.error(t('settings.limitInvalid'));
      return;
    }
    if (cardTypes.length === 0) {
      toast.error(t('settings.cardTypesInvalid'));
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        daily_new_limit: value,
        timezone: timezone.trim(),
        card_types: cardTypes,
      });
      // Due counts and stats depend on both values.
      queryClient.invalidateQueries();
      toast.success(t('settings.saved'));
    } catch (err) {
      toast.error(errorText(t, err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-sm space-y-4">
      <div>
        <label htmlFor="daily-new-limit" className="mb-1.5 block text-xs text-muted">
          {t('settings.dailyNew')}
        </label>
        <input
          id="daily-new-limit"
          type="number"
          min={0}
          max={500}
          className="input"
          aria-describedby="daily-new-limit-hint"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
        />
        <p id="daily-new-limit-hint" className="mt-1.5 text-xs text-muted">
          {t('settings.dailyNewHint')}
        </p>
      </div>
      <div>
        <label htmlFor="timezone" className="mb-1.5 block text-xs text-muted">
          {t('settings.timezone')}
        </label>
        <div className="flex gap-2">
          <input
            id="timezone"
            className="input"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            spellCheck={false}
          />
          {timezone !== detected && (
            <button
              type="button"
              className="btn-ghost shrink-0"
              onClick={() => setTimezone(detected)}
            >
              {t('settings.useDetected')}
            </button>
          )}
        </div>
        <p className="mt-1.5 text-xs text-muted">{t('settings.detected', { tz: detected })}</p>
      </div>
      <fieldset aria-describedby="card-types-hint">
        <legend className="mb-1.5 block text-xs text-muted">{t('settings.cardTypes')}</legend>
        <div className="space-y-1.5">
          {CARD_TYPES.map((type) => (
            <label key={type} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={cardTypes.includes(type)}
                onChange={(e) =>
                  setCardTypes((prev) =>
                    e.target.checked
                      ? CARD_TYPES.filter((item) => item === type || prev.includes(item))
                      : prev.filter((item) => item !== type)
                  )
                }
              />
              {t(`settings.cardType.${type}`)}
            </label>
          ))}
        </div>
        <p id="card-types-hint" className="mt-1.5 text-xs text-muted">
          {t('settings.cardTypesHint')}
        </p>
      </fieldset>
      <button type="submit" className="btn-primary" disabled={saving}>
        {saving ? t('common.saving') : t('common.save')}
      </button>
    </form>
  );
};

const PasswordSettings = () => {
  const { t } = useI18n();
  const toast = useToast();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.next.length < 8) return setError(t('auth.passwordShort'));
    if (form.next !== form.confirm) return setError(t('auth.passwordMismatch'));
    setError('');
    setSaving(true);
    try {
      await authApi.changePassword({ current_password: form.current, new_password: form.next });
      setForm({ current: '', next: '', confirm: '' });
      toast.success(t('settings.passwordChanged'));
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    ['current', 'current-password', t('settings.currentPassword'), 'current-password'],
    ['next', 'new-password', t('auth.newPassword'), 'new-password'],
    ['confirm', 'confirm-password', t('auth.confirmPassword'), 'new-password'],
  ];

  return (
    <form onSubmit={submit} className="max-w-sm space-y-4">
      {fields.map(([field, id, label, autoComplete]) => (
        <div key={field}>
          <label htmlFor={id} className="mb-1.5 block text-xs text-muted">
            {label}
          </label>
          <input
            id={id}
            type="password"
            className="input"
            autoComplete={autoComplete}
            required
            value={form[field]}
            onChange={set(field)}
          />
        </div>
      ))}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={saving}>
        {saving ? t('common.saving') : t('settings.changePassword')}
      </button>
    </form>
  );
};

const VerificationNotice = () => {
  const { t } = useI18n();
  const { user } = useAuth();
  const toast = useToast();
  const [sending, setSending] = useState(false);

  if (!user || user.is_verified !== false) return null;

  const resend = async () => {
    setSending(true);
    try {
      await authApi.resendVerification(user.email);
      toast.success(t('settings.verificationSent'));
    } catch (err) {
      toast.error(errorText(t, err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-4">
      <p className="text-muted">{t('settings.unverified')}</p>
      <button type="button" className="btn-ghost" onClick={resend} disabled={sending}>
        {t('settings.resend')}
      </button>
    </div>
  );
};

const Settings = () => {
  const { t, lang, setLang } = useI18n();
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">{t('nav.settings')}</h1>
      <p className="mt-1 mb-8 text-muted">{user?.email}</p>

      <VerificationNotice />

      <Section title={t('settings.language')} description={t('settings.languageHint')}>
        <div role="radiogroup" aria-label={t('settings.language')} className="flex gap-2">
          {LANGUAGES.map((option) => (
            <button
              key={option.code}
              type="button"
              role="radio"
              aria-checked={lang === option.code}
              onClick={() => setLang(option.code)}
              className={lang === option.code ? 'btn-primary' : 'btn-ghost'}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title={t('settings.study')} description={t('settings.studyHint')}>
        <StudySettings />
      </Section>

      <Section title={t('settings.password')}>
        <PasswordSettings />
      </Section>
    </div>
  );
};

export default Settings;
