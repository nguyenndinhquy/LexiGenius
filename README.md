# LexiGenius

A vocabulary learning app: build word lists, review them with spaced repetition (an Anki-style SM-2 schedule),
and let an LLM generate definitions and example sentences for new words.

> **Status: work in progress.** The React frontend is complete and builds. The Flask backend is still a skeleton:
> the API below is the contract the frontend already calls, and it is being implemented.

**Stack:** React 19 · Vite 7 · Tailwind CSS 4 · React Router · Flask · SQLAlchemy · PostgreSQL · Docker

## Run the frontend

Requirements: Node.js 20+.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173, proxies /api to http://127.0.0.1:5002
```

## Run the backend

Requirements: Python 3.11+ (or Docker).

```bash
cp .env.example .env
python -m venv venv && venv/Scripts/activate   # macOS/Linux: source venv/bin/activate
pip install -r backend/requirements.txt
flask --app run run --port 5002
```

With Docker, `docker compose -f docker/docker-compose.yml up` starts the API and PostgreSQL together.

## API contract

All routes are under `/api` and use a `Bearer` token after login.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Lists | `GET/POST /vocabulary/lists`, `DELETE /vocabulary/lists/:id` |
| Words | `GET /vocabulary/words`, `GET/POST /vocabulary/lists/:id/words`, `PUT/DELETE /vocabulary/words/:id` |
| Stats | `GET /vocabulary/stats` |
| Review | `GET /review/due`, `POST /review/:id` with `{ "quality": 0-5 }` |
| AI | `POST /ai/generate` with `{ "word": "..." }` |

## Project structure

```
frontend/   React app: pages for home, vocabulary lists, flashcards, login and sign-up
backend/    Flask app factory, models, routes (auth, vocabulary, ai_tools) and services
            (anki_algorithm, llm_service)
docker/     Dockerfile and Compose files for the API and PostgreSQL
```
