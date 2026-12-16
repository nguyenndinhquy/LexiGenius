import { useCallback } from 'react';
import { useI18n } from '../i18n';
import { useToast } from '../components/ui/Toast';

export function errorText(t, error, fallbackKey = 'error.generic') {
  if (!error) return t(fallbackKey);
  if (error.status === 0) return t('error.network');
  if (error.status === 429) return t('error.rateLimited');
  return error.message || t(fallbackKey);
}

/** Returns ``(error, fallbackKey?) => void`` that shows a translated error toast. */
export function useApiErrorToast() {
  const { t } = useI18n();
  const toast = useToast();
  return useCallback(
    (error, fallbackKey) => toast.error(errorText(t, error, fallbackKey)),
    [t, toast]
  );
}
