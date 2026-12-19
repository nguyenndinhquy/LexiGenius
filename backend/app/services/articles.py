"""Find real articles that use a learner's words.

The Guardian Content API is searched first (full text, so we can show the
sentence that uses the word); Wikipedia search is the fallback. Only a title,
link, date and one short sentence per article are returned: enough to decide
what to read, without copying the article.

Results are cached in ``ai_cache`` for a day, since news search results change.
"""

import hashlib
import html
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import timedelta

from flask import current_app
from sqlalchemy.exc import IntegrityError

from ..clock import utcnow
from ..extensions import db
from ..models import AiCache

GUARDIAN_URL = 'https://content.guardianapis.com/search'
WIKIPEDIA_URL = 'https://en.wikipedia.org/w/api.php'
USER_AGENT = 'LexiGenius/1.0 (vocabulary learning app)'
CACHE_TTL = timedelta(days=1)
CACHE_VERSION = 'a1'
SNIPPET_LIMIT = 260
MAX_QUERY_WORDS = 8

_TAG_RE = re.compile(r'<[^>]+>')
_SENTENCE_RE = re.compile(r'[^.!?\n]+[.!?]?')


class ArticleSourceError(Exception):
    """No article source could be reached."""


def word_pattern(word):
    """Whole-word, case-insensitive match that also accepts common inflections."""
    forms = r'(?:s|es|d|ed|ing|ly)?'
    if ' ' in word.strip():
        forms = ''
    escaped = r'\s+'.join(re.escape(part) for part in word.split())
    return re.compile(rf'\b{escaped}{forms}\b', re.IGNORECASE)


def find_articles(words, limit=6):
    """Articles using any of ``words``, ranked by how many of them they use.

    Returns ``{'articles': [...], 'source': 'guardian'|'wikipedia', 'cached': bool}``.
    Each article: title, url, source, section, published, snippet, matched (words used).
    """
    words = _clean_words(words)
    if not words:
        return {'articles': [], 'source': None, 'cached': False}

    key = _cache_key(words, limit)
    cached = _cache_get(key)
    if cached is not None:
        return {**cached, 'cached': True}

    articles, source, errors = [], None, 0
    for name, search in (('guardian', _search_guardian), ('wikipedia', _search_wikipedia)):
        if name == 'guardian' and not current_app.config.get('GUARDIAN_API_KEY'):
            continue
        try:
            found = search(words)
        except ArticleSourceError as exc:
            errors += 1
            current_app.logger.warning('Article search via %s failed: %s', name, exc)
            continue
        articles = _rank(found, words, limit)
        source = name
        if articles:
            break
    if not articles and errors and source is None:
        raise ArticleSourceError('No article source is reachable')

    result = {'articles': articles, 'source': source}
    if not errors:
        # Don't keep a result for a day when a source was only briefly down.
        _cache_put(key, result)
    return {**result, 'cached': False}


# --- Sources ---


def _fetch_json(url, params):
    """GET a JSON document. Tests replace this function."""
    full_url = f'{url}?{urllib.parse.urlencode(params)}'
    request = urllib.request.Request(full_url, headers={'User-Agent': USER_AGENT})
    try:
        with urllib.request.urlopen(request, timeout=8) as response:  # noqa: S310 (fixed hosts)
            return json.loads(response.read().decode('utf-8'))
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        raise ArticleSourceError(str(exc)[:200]) from exc


def _or_query(words):
    return ' OR '.join(f'"{w}"' if ' ' in w else w for w in words)


def _search_guardian(words):
    data = _fetch_json(
        GUARDIAN_URL,
        {
            'q': _or_query(words),
            'api-key': current_app.config.get('GUARDIAN_API_KEY', ''),
            'show-fields': 'trailText,bodyText',
            'page-size': 20,
            'order-by': 'relevance',
            'lang': 'en',
        },
    )
    response = (data or {}).get('response') or {}
    if response.get('status') not in (None, 'ok'):
        raise ArticleSourceError(response.get('message') or 'Guardian search failed')
    out = []
    for item in response.get('results') or []:
        fields = item.get('fields') or {}
        out.append(
            {
                'title': _plain(item.get('webTitle')),
                'url': item.get('webUrl') or '',
                'source': 'The Guardian',
                'section': _plain(item.get('sectionName')),
                'published': (item.get('webPublicationDate') or '')[:10],
                'text': _plain(fields.get('bodyText') or fields.get('trailText')),
            }
        )
    return out


def _search_wikipedia(words):
    data = _fetch_json(
        WIKIPEDIA_URL,
        {
            'action': 'query',
            'list': 'search',
            'srsearch': _or_query(words),
            'srlimit': 20,
            'srprop': 'snippet',
            'format': 'json',
            'utf8': 1,
        },
    )
    out = []
    for item in ((data or {}).get('query') or {}).get('search') or []:
        title = _plain(item.get('title'))
        if not title:
            continue
        out.append(
            {
                'title': title,
                'url': 'https://en.wikipedia.org/wiki/'
                + urllib.parse.quote(title.replace(' ', '_')),
                'source': 'Wikipedia',
                'section': '',
                'published': '',
                'text': _plain(item.get('snippet')),
            }
        )
    return out


# --- Ranking ---


def _rank(found, words, limit):
    patterns = [(w, word_pattern(w)) for w in words]
    ranked = []
    seen_urls = set()
    for article in found:
        if not article['url'] or article['url'] in seen_urls:
            continue
        seen_urls.add(article['url'])
        haystack = f"{article['title']}\n{article['text']}"
        matched = [w for w, pattern in patterns if pattern.search(haystack)]
        if not matched:
            continue
        snippet = _snippet(article['text'], patterns, matched) or article['title']
        ranked.append(
            {
                'title': article['title'],
                'url': article['url'],
                'source': article['source'],
                'section': article['section'],
                'published': article['published'],
                'snippet': snippet,
                'matched': matched,
            }
        )
    # Stable sort keeps the source's relevance order among equal matches.
    ranked.sort(key=lambda a: len(a['matched']), reverse=True)
    return ranked[:limit]


def _snippet(text, patterns, matched):
    """The sentence that uses the most of the matched words, trimmed around the first hit."""
    best, best_hits = '', 0
    wanted = [p for w, p in patterns if w in matched]
    for sentence in _SENTENCE_RE.findall(text or ''):
        sentence = sentence.strip()
        hits = sum(1 for p in wanted if p.search(sentence))
        if hits > best_hits:
            best, best_hits = sentence, hits
    if len(best) <= SNIPPET_LIMIT:
        return best
    first = min(m.start() for p in wanted if (m := p.search(best)))
    start = max(0, first - SNIPPET_LIMIT // 3)
    piece = best[start : start + SNIPPET_LIMIT].strip()
    return ('…' if start else '') + piece + '…'


# --- Helpers ---


def _plain(value):
    if not isinstance(value, str):
        return ''
    return ' '.join(html.unescape(_TAG_RE.sub('', value)).split())


def _clean_words(words):
    out, seen = [], set()
    for word in words or []:
        term = ' '.join(str(word).split())[:60]
        if term and term.lower() not in seen:
            seen.add(term.lower())
            out.append(term)
        if len(out) == MAX_QUERY_WORDS:
            break
    return out


def _cache_key(words, limit):
    raw = json.dumps([CACHE_VERSION, sorted(w.lower() for w in words), limit])
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def _cache_get(key):
    entry = AiCache.query.filter_by(cache_key=key).first()
    if entry is None:
        return None
    if entry.created_at < utcnow() - CACHE_TTL:
        db.session.delete(entry)
        db.session.commit()
        return None
    entry.hits = (entry.hits or 0) + 1
    db.session.commit()
    return dict(entry.payload)


def _cache_put(key, payload):
    db.session.add(AiCache(cache_key=key, kind='articles', payload=payload))
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
