# LexiGenius

Ứng dụng học từ vựng tiếng Anh với lặp lại ngắt quãng (FSRS) và tạo bộ học tập bằng AI.

- **Backend**: Flask, Flask-SQLAlchemy, Flask-Migrate, Flask-JWT-Extended, PostgreSQL (hoặc SQLite cho local/test)
- **Frontend**: React 19, Vite 7, Tailwind CSS v4

---

## Chạy nhanh (SQLite + tài khoản demo)

Không cần PostgreSQL hay Docker. Terminal 1 (backend, Windows PowerShell):

```powershell
python -m venv venv; .\venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
$env:DATABASE_URL = "sqlite:///$($PWD -replace '\\', '/')/backend/dev.sqlite3"
flask --app backend/wsgi.py db upgrade
flask --app backend/wsgi.py demo seed   # tạo tài khoản demo kèm bộ từ IELTS và TOEIC
python run.py
```

Terminal 2 (frontend):

```powershell
cd frontend; npm ci; npm run dev
```

Mở http://localhost:5173 và bấm **Dùng thử demo**, hoặc đăng nhập bằng `demo@lexigenius.local` / `demo12345`.
Tài khoản demo chỉ bật ngoài production (`DEMO_MODE`).

---

## 1. Chạy bằng Docker

Yêu cầu: Docker & Docker Compose.

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5002
- PostgreSQL: `localhost:5432`

### Chế độ debug (với `debugpy`)

```bash
docker compose --profile debug up --build
```

Service `backend-debug` chạy Flask kèm `debugpy` trên cổng `5678` (API trên `5003`).

---

## 2. Chạy Local (không dùng Docker)

### Backend

Yêu cầu: Python 3.12+ (khuyến nghị tạo virtual environment).

```bash
python -m venv venv
# Windows (PowerShell):
.\venv\Scripts\Activate.ps1
# macOS/Linux:
# source venv/bin/activate

pip install -r backend/requirements.txt -r backend/requirements-dev.txt
cp .env.example .env
flask --app backend/wsgi.py db upgrade
python run.py
```

Backend chạy tại `http://127.0.0.1:5002`.

> Lưu ý: Mặc định `DATABASE_URL` trong `.env.example` trỏ tới PostgreSQL local (`postgresql://postgres:postgres@localhost:5432/lexigenius_db`). Bạn có thể dùng PostgreSQL hoặc đổi sang SQLite (ví dụ `sqlite:///backend/db.sqlite3`).

### Frontend

Yêu cầu: Node.js 22+.

```bash
cd frontend
npm ci
npm run dev
```

Frontend chạy tại `http://localhost:5173` và tự proxy `/api/*` sang `http://127.0.0.1:5002`.

Cấu trúc frontend:

- `src/pages/` — các trang (lazy-load theo route): Ôn tập (FSRS), Từ vựng, Luyện tập (trắc nghiệm / gõ từ / nghe-viết), Tiến độ (heatmap, tỉ lệ nhớ, dự báo), Cài đặt, và các trang tài khoản (quên/đặt lại mật khẩu, xác minh email).
- `src/components/vocabulary/` — `ListSidebar`, `WordTable`, `WordForm`, `AiPanel`, `TopicGenerator`.
- `src/hooks/queries.js` — truy vấn/mutation dùng TanStack Query.
- `src/i18n/` — giao diện tiếng Anh và tiếng Việt (`en.js`, `vi.js`; test đảm bảo hai bản đủ khóa như nhau).
- PWA (`vite-plugin-pwa`): cache app shell; dữ liệu đã tải gần nhất (danh sách từ, thẻ đến hạn) vẫn **xem được khi offline** (chỉ đọc — chấm điểm/thêm từ cần mạng). Cache API bị xóa khi đăng xuất. Service worker chỉ bật trong bản build (`npm run build && npm run preview`).

---

## 3. Biến môi trường

| Biến | Mặc định | Mô tả |
| --- | --- | --- |
| `APP_ENV` | `development` | Môi trường chạy (`development` hoặc `production`). Khi là `production`, `SECRET_KEY` và `JWT_SECRET_KEY` không được để giá trị dev mặc định. |
| `SECRET_KEY` | `dev-only-not-for-production-use-key` | Secret key của Flask. |
| `JWT_SECRET_KEY` | Giá trị `SECRET_KEY` | Secret key dùng ký JWT access token. |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/lexigenius_db` | Chuỗi kết nối database (PostgreSQL hoặc SQLite). |
| `OPENAI_API_KEY` | *(trống)* | API key cho tính năng tạo bộ học tập AI (`/api/ai/generate`). |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Base URL tương thích OpenAI API. |
| `OPENAI_MODEL` | `gpt-4o-mini` | Tên model LLM sử dụng. |
| `GUARDIAN_API_KEY` | `test` | Key The Guardian cho mục "bài báo dùng từ của bạn" (`test` chỉ dùng khi phát triển; để trống thì chỉ dùng Wikipedia). |
| `DEMO_MODE` | `true` ngoài production | Bật nút "Dùng thử demo" và `POST /api/auth/demo`. |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | `demo@lexigenius.local` / `demo12345` | Tài khoản demo (tạo bằng `flask --app backend/wsgi.py demo seed` hoặc lần bấm demo đầu tiên). |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Danh sách origin được phép gọi `/api/*`, phân tách bởi dấu phẩy. |
| `VITE_API_TARGET` | `http://127.0.0.1:5002` | URL backend mà Vite dev server proxy `/api` tới (trong Docker là `http://backend:5002`). |
| `VITE_OPEN` | `true` | Đặt `false` để tắt tự động mở trình duyệt khi chạy `vite`. |

---

## 4. Sơ đồ API

```text
/api
├── GET    /health                      Kiểm tra trạng thái server
│
├── /auth
│   ├── POST   /register                Đăng ký tài khoản (đặt cookie JWT + trả user)
│   ├── POST   /login                   Đăng nhập (đặt cookie JWT + trả user)
│   ├── POST   /refresh                 Cấp lại access token từ refresh cookie
│   ├── POST   /logout                  Đăng xuất, thu hồi token
│   ├── GET    /me                      Lấy thông tin user hiện tại [JWT]
│   ├── PATCH  /me                      Cập nhật timezone / daily_new_limit (PUT cũng được) [JWT]
│   ├── POST   /change-password         Đổi mật khẩu [JWT]
│   ├── POST   /verify-email            Xác minh email bằng token
│   ├── POST   /resend-verification     Gửi lại email xác minh [JWT]
│   ├── POST   /forgot-password         Gửi email đặt lại mật khẩu
│   └── POST   /reset-password          Đặt lại mật khẩu bằng token
│
├── /vocabulary
│   ├── GET    /lists                   Danh sách bộ từ vựng của user [JWT]
│   ├── POST   /lists                   Tạo bộ từ vựng mới [JWT]
│   ├── GET    /lists/<id>              Chi tiết một bộ từ vựng [JWT]
│   ├── PUT    /lists/<id>              Cập nhật bộ từ vựng [JWT]
│   ├── DELETE /lists/<id>              Xóa bộ từ vựng [JWT]
│   ├── GET    /lists/<id>/words        Danh sách từ trong bộ [JWT]
│   ├── POST   /lists/<id>/words        Thêm từ mới vào bộ [JWT]
│   ├── GET    /words                   Tất cả từ vựng của user [JWT]
│   ├── GET    /words/<id>              Chi tiết một từ [JWT]
│   ├── PUT    /words/<id>              Cập nhật từ (word, definition, example, is_favorite, is_learned) [JWT]
│   ├── DELETE /words/<id>              Xóa từ [JWT]
│   ├── POST   /lists/<id>/words/bulk   Thêm nhiều từ (bỏ qua từ trùng) [JWT]
│   ├── GET    /lists/<id>/export       Xuất bộ từ (?format=csv|apkg|json) [JWT]
│   ├── POST   /lists/<id>/import       Nhập từ file .csv / .apkg (multipart "file") [JWT]
│   ├── GET    /decks                   Bộ từ mẫu (IELTS, TOEIC) [JWT]
│   ├── POST   /decks/<slug>/import     Tạo bộ từ từ bộ mẫu [JWT]
│   ├── GET    /quiz                    Câu hỏi trắc nghiệm (?list_id&limit) [JWT]
│   └── GET    /stats                   Thống kê học tập & streak [JWT]
│
├── /review
│   ├── GET    /due                     Thẻ đến hạn + thẻ mới theo giới hạn/ngày (?list_id) [JWT]
│   ├── POST   /<review_id>             Chấm điểm FSRS (rating: 1 Again..4 Easy) [JWT]
│   └── GET    /stats                   Heatmap, tỉ lệ nhớ, dự báo khối lượng ôn [JWT]
│
└── /ai
    ├── POST   /generate                Bộ học tập AI: IPA, nghĩa Việt, từ đồng/trái nghĩa, câu hỏi (có cache) [JWT]
    └── POST   /topic-list              Sinh danh sách từ theo chủ đề [JWT]
```

Các endpoint đánh dấu `[JWT]` yêu cầu header `Authorization: Bearer <access_token>`.

---

## 5. Kiểm thử & Lint

```bash
# Backend
ruff check backend
pytest backend/tests

# Frontend
cd frontend
npm run format:check   # Prettier (npm run format để tự sửa)
npm run lint           # ESLint
npm test               # Vitest + Testing Library
npm run build

# E2E (Playwright): tự chạy backend Flask với SQLite tạm + Vite dev server
npx playwright install chromium   # lần đầu
npm run e2e                       # đặt PYTHON=<đường dẫn python của venv> nếu cần
```

> Windows: nếu Vitest báo `failed to find the current suite`, hãy chạy từ đường dẫn có ký tự ổ đĩa viết hoa (ví dụ `D:\...` thay vì `d:\...`) — đây là lỗi đã biết của Vitest khi ký tự ổ đĩa khác hoa/thường.

### Cập nhật lockfile Python (khi thay đổi `requirements.in` / `requirements-dev.in`)

```bash
cd backend
uv pip compile requirements.in --python-version 3.12 -o requirements.txt
uv pip compile requirements-dev.in --python-version 3.12 -o requirements-dev.txt
```
