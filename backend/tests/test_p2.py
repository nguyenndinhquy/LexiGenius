import io
import zipfile
from datetime import timedelta
from types import SimpleNamespace

import pytest

from app.clock import utcnow
from app.extensions import db
from app.models import AiCache, Review
from app.services import llm_service
from app.services.srs import AGAIN, EASY, GOOD, apply_rating, preview_intervals
from app.services.transfer import parse_apkg, parse_csv


def _list(client, headers, name='Core'):
    res = client.post('/api/vocabulary/lists', json={'name': name}, headers=headers)
    assert res.status_code == 201
    return res.get_json()['list']['id']


def _word(client, headers, list_id, term, **extra):
    res = client.post(
        f'/api/vocabulary/lists/{list_id}/words',
        json={'word': term, 'definition': f'meaning of {term}', **extra},
        headers=headers,
    )
    assert res.status_code == 201, res.get_json()
    return res.get_json()['word']


# --- FSRS -----------------------------------------------------------------


def test_fsrs_schedules_new_and_graduated_cards():
    now = utcnow()
    card = Review(state=1, step=0, repetitions=0, due_date=now, last_reviewed=None)

    previews = preview_intervals(card, now)
    assert set(previews) == {'1', '2', '3', '4'}
    assert previews['1'] < previews['3'] < previews['4']

    apply_rating(card, EASY, now)
    assert card.state == 2  # Easy on a new card graduates straight to Review
    assert card.stability > 0 and card.difficulty is not None
    assert card.due_date > now + timedelta(days=1)
    first_due = card.due_date

    later = card.due_date
    apply_rating(card, GOOD, later)
    assert card.due_date - later > first_due - now  # interval grows on success

    apply_rating(card, AGAIN, card.due_date)
    assert card.state == 3  # lapse -> Relearning
    assert card.repetitions == 0


def test_grade_with_rating_and_daily_new_limit(client, auth_headers):
    assert client.put(
        '/api/auth/me', json={'daily_new_limit': 2}, headers=auth_headers
    ).get_json()['user']['daily_new_limit'] == 2

    list_id = _list(client, auth_headers)
    for term in ('one', 'two', 'three'):
        _word(client, auth_headers, list_id, term)

    due = client.get('/api/review/due', headers=auth_headers).get_json()
    assert due['counts']['new'] == 2
    assert due['counts']['new_available'] == 3
    assert len(due['reviews']) == 2
    assert set(due['reviews'][0]['intervals']) == {'1', '2', '3', '4'}

    first = due['reviews'][0]['id']
    graded = client.post(f'/api/review/{first}', json={'rating': 4}, headers=auth_headers)
    assert graded.status_code == 200
    assert graded.get_json()['review']['is_new'] is False

    bad = client.post(f'/api/review/{first}', json={'rating': 9}, headers=auth_headers)
    assert bad.status_code == 400

    # One new card used today, so only one more new card is offered.
    due = client.get('/api/review/due', headers=auth_headers).get_json()
    assert due['counts']['new_remaining_today'] == 1
    assert due['counts']['new'] == 1


def test_due_filtered_by_list(client, auth_headers):
    a = _list(client, auth_headers, 'A')
    b = _list(client, auth_headers, 'B')
    _word(client, auth_headers, a, 'apple')
    _word(client, auth_headers, b, 'banana')
    _word(client, auth_headers, b, 'cherry')

    only_b = client.get(f'/api/review/due?list_id={b}', headers=auth_headers).get_json()
    assert {r['word']['word'] for r in only_b['reviews']} == {'banana', 'cherry'}
    assert client.get('/api/review/due?list_id=9999', headers=auth_headers).status_code == 404


def test_progress_stats(client, auth_headers, app):
    list_id = _list(client, auth_headers)
    word = _word(client, auth_headers, list_id, 'alpha')
    client.post(f"/api/review/{word['review_id']}", json={'rating': 4}, headers=auth_headers)

    res = client.get('/api/review/stats?days=30&forecast_days=60', headers=auth_headers)
    assert res.status_code == 200
    stats = res.get_json()['stats']
    assert sum(day['count'] for day in stats['heatmap']) == 1
    assert len(stats['forecast']) == 60  # Easy + fuzz can land ~10 days out
    assert sum(day['count'] for day in stats['forecast']) == 1
    assert stats['card_states']['review'] == 1
    assert stats['retention']['pass_rate'] == 100.0


# --- Words with AI fields and saved quiz ----------------------------------


QUESTION = {
    'question': 'Which word means "able to recover quickly"?',
    'options': ['fragile', 'resilient', 'rigid', 'weak'],
    'answer_index': 1,
    'explanation': 'Resilient people bounce back.',
}


def test_word_ai_fields_and_quiz(client, auth_headers):
    list_id = _list(client, auth_headers)
    word = _word(
        client,
        auth_headers,
        list_id,
        'resilient',
        ipa='/rɪˈzɪliənt/',
        meaning_vi='kiên cường',
        synonyms=['tough', 'hardy'],
        antonyms=['fragile'],
        mnemonic='Re-zi: bật lại như lò xo.',
        level='b2',
        topic='  Feelings   &  personality ',
        word_family=['resilience (n)', 'resiliently (adv)'],
        questions=[QUESTION],
    )
    assert word['ipa'] == '/rɪˈzɪliənt/'
    assert word['level'] == 'B2'
    assert word['topic'] == 'Feelings & personality'
    assert word['word_family'] == ['resilience (n)', 'resiliently (adv)']
    assert word['synonyms'] == ['tough', 'hardy']
    assert word['questions'][0]['answer_index'] == 1

    bad_q = client.post(
        f'/api/vocabulary/lists/{list_id}/words',
        json={'word': 'x', 'questions': [{**QUESTION, 'answer_index': 8}]},
        headers=auth_headers,
    )
    assert bad_q.status_code == 400

    _word(client, auth_headers, list_id, 'brave')
    _word(client, auth_headers, list_id, 'calm')

    quiz = client.get(f'/api/vocabulary/quiz?list_id={list_id}', headers=auth_headers)
    items = quiz.get_json()['questions']
    assert len(items) == 3
    saved = next(i for i in items if i['kind'] == 'saved')
    assert saved['options'][saved['answer_index']] == 'resilient'
    for item in items:
        assert 0 <= item['answer_index'] < len(item['options'])

    cleared = client.put(
        f"/api/vocabulary/words/{word['id']}", json={'questions': []}, headers=auth_headers
    )
    assert cleared.get_json()['word']['questions'] == []


def test_bulk_add_skips_duplicates(client, auth_headers):
    list_id = _list(client, auth_headers)
    _word(client, auth_headers, list_id, 'alpha')
    res = client.post(
        f'/api/vocabulary/lists/{list_id}/words/bulk',
        json={'words': [{'word': 'Alpha'}, {'word': 'beta'}, {'word': 'beta'}]},
        headers=auth_headers,
    )
    assert res.status_code == 201
    assert res.get_json() == {'created': 1, 'skipped': ['Alpha', 'beta']}


# --- AI: SDK structured output + cache ------------------------------------


class _FakeCompletions:
    def __init__(self, parsed):
        self.parsed = parsed
        self.calls = 0

    def parse(self, **kwargs):
        self.calls += 1
        assert kwargs['response_format'] is not None
        message = SimpleNamespace(parsed=self.parsed, refusal=None)
        return SimpleNamespace(choices=[SimpleNamespace(message=message)])


@pytest.fixture()
def fake_llm(app, monkeypatch):
    app.config['OPENAI_API_KEY'] = 'test-key'

    def install(parsed):
        completions = _FakeCompletions(parsed)
        client = SimpleNamespace(chat=SimpleNamespace(completions=completions))
        monkeypatch.setattr(llm_service, '_client', lambda: client)
        return completions

    return install


def test_ai_generate_uses_cache(client, auth_headers, fake_llm, app):
    parsed = llm_service._StudyPack(
        ipa='/rɪˈzɪliənt/',
        part_of_speech='adjective',
        definition='Able to recover quickly.',
        meaning_vi='kiên cường',
        example='She is resilient.',
        synonyms=['tough'],
        antonyms=['fragile'],
        mnemonic='Re-zi: bật lại như lò xo.',
        level='b2',
        topic='feelings & personality',
        word_family=['resilience (n)', 'Resilient', 'resiliently (adv)'],
        questions=[llm_service._Question(**QUESTION)],
    )
    completions = fake_llm(parsed)

    first = client.post('/api/ai/generate', json={'word': 'Resilient'}, headers=auth_headers)
    assert first.status_code == 200
    body = first.get_json()
    assert body['cached'] is False
    assert body['meaning_vi'] == 'kiên cường'
    assert body['level'] == 'B2'
    assert body['topic'] == 'Feelings & personality'
    assert body['word_family'] == ['resilience (n)', 'resiliently (adv)']
    assert body['questions'][0]['options'][1] == 'resilient'

    second = client.post('/api/ai/generate', json={'word': ' resilient '}, headers=auth_headers)
    assert second.get_json()['cached'] is True
    assert completions.calls == 1
    with app.app_context():
        assert db.session.query(AiCache).one().hits == 1


def test_ai_topic_list(client, auth_headers, fake_llm):
    parsed = llm_service._TopicList(
        name='Airport',
        description='Words for travelling by plane.',
        topic='travel',
        words=[
            llm_service._TopicWord(
                word=w,
                ipa='',
                definition=f'def {w}',
                meaning_vi='',
                example='',
                level='a2',
                word_family=[],
            )
            for w in ('boarding pass', 'gate', 'Gate', 'customs')
        ],
    )
    fake_llm(parsed)
    res = client.post(
        '/api/ai/topic-list', json={'topic': 'airport', 'count': 3}, headers=auth_headers
    )
    assert res.status_code == 200
    data = res.get_json()
    assert [w['word'] for w in data['words']] == ['boarding pass', 'gate', 'customs']
    assert data['topic'] == 'Travel'
    assert {(w['level'], w['topic']) for w in data['words']} == {('A2', 'Travel')}

    bad = client.post(
        '/api/ai/topic-list', json={'topic': 'x', 'level': 'expert'}, headers=auth_headers
    )
    assert bad.status_code == 400


# --- Import / export / sample decks ---------------------------------------


def test_csv_roundtrip(client, auth_headers):
    list_id = _list(client, auth_headers)
    _word(client, auth_headers, list_id, 'alpha', synonyms=['first', 'start'], meaning_vi='đầu')
    _word(client, auth_headers, list_id, '=SUM(A1)')

    exported = client.get(
        f'/api/vocabulary/lists/{list_id}/export?format=csv', headers=auth_headers
    )
    assert exported.status_code == 200
    assert 'attachment' in exported.headers['Content-Disposition']
    text = exported.get_data(as_text=True)
    assert text.startswith('﻿word,ipa,definition')
    assert "'=SUM(A1)" in text  # formula injection neutralized

    target = _list(client, auth_headers, 'Copy')
    res = client.post(
        f'/api/vocabulary/lists/{target}/import',
        data={'file': (io.BytesIO(exported.data), 'copy.csv')},
        headers=auth_headers,
        content_type='multipart/form-data',
    )
    assert res.status_code == 201, res.get_json()
    assert res.get_json()['created'] == 2

    words = client.get(
        f'/api/vocabulary/lists/{target}/words', headers=auth_headers
    ).get_json()['words']
    alpha = next(w for w in words if w['word'] == 'alpha')
    assert alpha['synonyms'] == ['first', 'start']
    assert alpha['meaning_vi'] == 'đầu'


def test_parse_csv_without_header_and_semicolons():
    rows = parse_csv('apple;a fruit;I ate an apple\nbanana;yellow fruit\n'.encode())
    assert [r['word'] for r in rows] == ['apple', 'banana']
    assert rows[0]['example'] == 'I ate an apple'


def test_apkg_roundtrip(client, auth_headers):
    list_id = _list(client, auth_headers, 'Anki deck')
    _word(client, auth_headers, list_id, 'alpha', ipa='/ˈælfə/', example='<b>bold</b> alpha')
    exported = client.get(
        f'/api/vocabulary/lists/{list_id}/export?format=apkg', headers=auth_headers
    )
    assert exported.status_code == 200
    assert zipfile.is_zipfile(io.BytesIO(exported.data))

    rows = parse_apkg(exported.data)
    assert rows[0]['word'] == 'alpha'
    assert rows[0]['ipa'] == '/ˈælfə/'
    assert rows[0]['example'] == '<b>bold</b> alpha'  # escaped on export, unescaped on import

    bad = client.post(
        f'/api/vocabulary/lists/{list_id}/import',
        data={'file': (io.BytesIO(b'not a zip'), 'x.apkg')},
        headers=auth_headers,
        content_type='multipart/form-data',
    )
    assert bad.status_code == 400


def test_sample_decks(client, auth_headers):
    decks = client.get('/api/vocabulary/decks', headers=auth_headers).get_json()['decks']
    slugs = {d['slug'] for d in decks}
    assert {'ielts', 'toeic'} <= slugs
    assert all(d['word_count'] >= 20 for d in decks)

    res = client.post('/api/vocabulary/decks/ielts/import', headers=auth_headers)
    assert res.status_code == 201
    created = res.get_json()['list']
    assert created['word_count'] >= 20
    assert client.post('/api/vocabulary/decks/nope/import', headers=auth_headers).status_code == 404
