const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Split ``sentence`` around every occurrence of ``word`` (case-insensitive), for a
 * fill-in-the-blank card. Returns the text pieces between the blanks, or ``null``
 * when the word does not appear in the sentence.
 */
export function clozeParts(sentence, word) {
  const term = (word || '').trim();
  if (!sentence || !term) return null;
  const parts = sentence.split(new RegExp(escapeRegExp(term), 'i'));
  return parts.length > 1 ? parts : null;
}

/** Typed card types: the learner produces the English word instead of recognising it. */
export const TYPED_CARD_TYPES = ['production', 'cloze', 'listening'];

/** The card type actually shown: falls back to a production card when a cloze can't be built. */
export function effectiveCardType(card) {
  const type = card?.card_type || 'recognition';
  if (type === 'cloze' && !clozeParts(card.word?.example, card.word?.word)) return 'production';
  return type;
}
