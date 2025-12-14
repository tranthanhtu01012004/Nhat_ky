# 📝 Daily Journal Premium (Python + FastAPI + MongoDB + React + Charts)

Ứng dụng ghi nhật ký mỗi ngày với:

- Đăng ký / Đăng nhập (JWT)
- CRUD nhật ký (tiêu đề, nội dung, mood, tag, private)
- Lọc theo ngày, cảm xúc
- Dashboard thống kê cảm xúc (Bar chart + Doughnut chart)

## Chạy Backend

```bash
cd backend
python -m venv .venv  # hoặc py -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/Mac:
source .venv/bin/activate

pip install -r requirements.txt
```

Tạo file `.env` trong thư mục backend:

```env
MONGODB_URI=mongodb://localhost:27017
DB_NAME=daily_journal_db
JWT_SECRET=change_me
```

Chạy:

```bash
uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs

## Chạy Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

Đăng ký tài khoản mới → đăng nhập → viết nhật ký → xem thống kê tại trang **Thống kê**.
