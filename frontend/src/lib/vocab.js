// Shared vocabulary metadata: CEFR levels, suggested topics, word highlighting.

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// Mirrors the backend's suggested topics (models.TOPICS); learners may type their own.
export const TOPICS = [
  'Daily life',
  'Food & drink',
  'Home',
  'Travel',
  'Work & business',
  'Money & finance',
  'Education',
  'Science',
  'Technology',
  'Health',
  'Environment',
  'Society',
  'Politics & law',
  'Arts & culture',
  'Media',
  'Sports',
  'Feelings & personality',
  'Relationships',
  'Academic',
];

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Same rule as the backend's word_pattern: whole words, plus common inflections. */
function wordPattern(word) {
  const parts = word.trim().split(/\s+/).map(escapeRegExp);
  const forms = parts.length > 1 ? '' : '(?:s|es|d|ed|ing|ly)?';
  return `\\b${parts.join('\\s+')}${forms}\\b`;
}

/** Split ``text`` into ``[{ text, hit }]`` parts, marking where any of ``words`` appear. */
export function highlightParts(text, words) {
  const terms = (words || []).filter((w) => w && w.trim());
  if (!text || terms.length === 0) return [{ text: text || '', hit: false }];
  // Longest first, so "take off" wins over "take".
  const pattern = terms
    .sort((a, b) => b.length - a.length)
    .map(wordPattern)
    .join('|');
  const regex = new RegExp(pattern, 'gi');
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(regex)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), hit: false });
    parts.push({ text: match[0], hit: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), hit: false });
  return parts;
}

/** Count words per CEFR level and per topic (case-insensitive) for filter chips. */
export function wordFacets(words) {
  const levels = Object.fromEntries([...CEFR_LEVELS, 'none'].map((l) => [l, 0]));
  const topics = new Map();
  for (const word of words) {
    levels[CEFR_LEVELS.includes(word.level) ? word.level : 'none'] += 1;
    const name = (word.topic || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const entry = topics.get(key) || { topic: name, count: 0 };
    entry.count += 1;
    topics.set(key, entry);
  }
  return {
    levels,
    topics: [...topics.values()].sort(
      (a, b) => b.count - a.count || a.topic.localeCompare(b.topic)
    ),
  };
}
