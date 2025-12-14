# backend/app/main.py
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import json

from app.routers.auth_router import router as auth_router
from app.routers.journal_router import router as journal_router
from app.routers.ai_router import router as ai_router
from app.routers.upload_router import router as upload_router
from app.routers.chat_router import router as chat_router

from app.routers.call_notify_ws import router as call_notify_ws_router
from app.routers.call_ws import router as call_ws_router

from app.routers.admin_router import router as admin_router
from app.routers.admin_auth_router import router as admin_auth_router

# ✅ IMPORT ĐÚNG ROUTER NOTIFICATIONS (file mới tạo ở bước 3)
from app.routers.admin_notifications_router import router as admin_notifications_router

# DB + security để auto-create admin
from app.database import admins_collection
from app.core.security import get_password_hash

app = FastAPI(title="Daily Journal Premium API")

# =========================
# STATIC FILES
# =========================
BASE_DIR = Path(__file__).resolve().parents[1]   # backend
STATIC_DIR = BASE_DIR / "static"
STATIC_DIR.mkdir(exist_ok=True)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# =========================
# CORS
# =========================
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =========================
# ROUTERS
# =========================
app.include_router(auth_router)
app.include_router(journal_router)
app.include_router(ai_router)
app.include_router(upload_router)
app.include_router(chat_router)

# WS Routers
app.include_router(call_notify_ws_router)  # /ws/admin/notify + /ws/call-notify/...
app.include_router(call_ws_router)

# ADMIN
app.include_router(admin_auth_router)          # /admin/login, /admin/me
app.include_router(admin_router)               # /admin/overview, /admin/users, /admin/journals...
app.include_router(admin_notifications_router) # /admin/notifications/...

@app.get("/")
def root():
    return {"message": "Daily Journal Premium API is running"}

# =========================
# AUTO-CREATE DEFAULT ADMIN
# =========================
@app.on_event("startup")
async def create_default_admin():
    """
    Nếu chưa có admin nào, tự động tạo admin mặc định:
    email: admin@gmail.com
    password: admin123
    """
    existing = await admins_collection.find_one({"email": "admin@gmail.com"})
    if not existing:
        hashed = get_password_hash("admin123")
        await admins_collection.insert_one({
            "email": "admin@gmail.com",
            "password_hash": hashed,
            "full_name": "Administrator",
        })
        print(">>> Default ADMIN created: admin@gmail.com / admin123")
    else:
        print(">>> Admin account already exists")

# =========================
# VIDEO CALL WEBSOCKET (SIGNALING)
# =========================
class VideoConnectionManager:
    def __init__(self):
        self.active_connections: dict[str, list[WebSocket]] = {}

    async def connect(self, room_id: str, websocket: WebSocket):
        await websocket.accept()
        conns = self.active_connections.setdefault(room_id, [])
        conns.append(websocket)

        info = {"type": "info", "count": len(conns)}
        await websocket.send_text(json.dumps(info))

    def disconnect(self, room_id: str, websocket: WebSocket):
        conns = self.active_connections.get(room_id, [])
        if websocket in conns:
            conns.remove(websocket)
        if not conns and room_id in self.active_connections:
            self.active_connections.pop(room_id, None)

    async def broadcast(self, room_id: str, message: str, sender: WebSocket):
        for ws in self.active_connections.get(room_id, []):
            if ws is sender:
                continue
            await ws.send_text(message)

video_manager = VideoConnectionManager()

@app.websocket("/ws/video/{room_id}")
async def video_call_ws(websocket: WebSocket, room_id: str):
    await video_manager.connect(room_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            await video_manager.broadcast(room_id, data, sender=websocket)
    except WebSocketDisconnect:
        video_manager.disconnect(room_id, websocket)
    except Exception:
        video_manager.disconnect(room_id, websocket)
