import React from 'react';
import { useI18n } from '../../i18n';
import { isSpeechSupported, speak } from '../../lib/speech';
import Icon from '../Icon';

const SpeakButton = ({ text, className = '' }) => {
  const { t } = useI18n();
  if (!isSpeechSupported() || !text) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      aria-label={t('word.pronounce', { word: text })}
      title={t('word.pronounce', { word: text })}
      className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-line/50 hover:text-fg ${className}`}
    >
      <Icon name="volume" />
    </button>
  );
};

export default SpeakButton;
