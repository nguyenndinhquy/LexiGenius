/** Compact interval label for FSRS previews, e.g. 45 -> "<1m", 600 -> "10m", 86400*3 -> "3d". */
export function formatInterval(seconds) {
  if (seconds === undefined || seconds === null || Number.isNaN(seconds)) return '';
  const s = Math.max(0, Math.round(seconds));
  const minute = 60;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (s < minute) return '<1m';
  if (s < hour) return `${Math.round(s / minute)}m`;
  if (s < day) return `${Math.round(s / hour)}h`;
  if (s < 30 * day) return `${Math.round(s / day)}d`;
  if (s < 365 * day) return `${Math.round((s / (30 * day)) * 10) / 10}mo`.replace('.0mo', 'mo');
  return `${Math.round((s / (365 * day)) * 10) / 10}y`.replace('.0y', 'y');
}

/** Normalise free-text answers: case, surrounding space, inner whitespace, curly quotes. */
export function normalizeAnswer(value) {
  return (value || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*[.!?]+$/, '');
}

export function isCorrectAnswer(input, expected) {
  return normalizeAnswer(input) !== '' && normalizeAnswer(input) === normalizeAnswer(expected);
}

export function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Parse a comma/semicolon separated string into a trimmed, de-duplicated list. */
export function parseTermList(value) {
  const seen = new Set();
  return (value || '')
    .split(/[;,]/)
    .map((part) => part.trim())
    .filter((part) => {
      const key = part.toLowerCase();
      if (!part || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export async function downloadResponse(response, fallbackName) {
  const disposition = response.headers.get('content-disposition') || '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = match ? match[1] : fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
