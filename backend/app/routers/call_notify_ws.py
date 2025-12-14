# backend/app/routers/call_notify_ws.py
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import Dict, List, Optional
import json

import jwt  # pip install PyJWT
from jwt import ExpiredSignatureError, InvalidTokenError

from ..config import settings  # settings.JWT_SECRET, settings.JWT_ALGORITHM

router = APIRouter()

# =====================================================
# 1) CALL NOTIFY (room)
# =====================================================
# room_id -> list WebSocket
call_rooms: Dict[str, List[WebSocket]] = {}


async def broadcast(room_id: str, message: dict, sender: Optional[WebSocket] = None):
    """Gửi message tới tất cả client trong phòng (trừ sender nếu có)."""
    conns = call_rooms.get(room_id, [])
    for ws in list(conns):
        if sender is not None and ws is sender:
            continue
        try:
            await ws.send_text(json.dumps(message, ensure_ascii=False))
        except Exception:
            try:
                conns.remove(ws)
            except ValueError:
                pass


@router.websocket("/ws/call-notify/{room_id}")
async def call_notify_ws(websocket: WebSocket, room_id: str):
    await websocket.accept()

    conns = call_rooms.setdefault(room_id, [])
    conns.append(websocket)

    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
            except Exception:
                continue

            await broadcast(room_id, msg, sender=websocket)

    except WebSocketDisconnect:
        try:
            call_rooms.get(room_id, []).remove(websocket)
        except ValueError:
            pass


# =====================================================
# 2) ADMIN NOTIFY (global)
# =====================================================
admin_connections: List[WebSocket] = []


def _verify_admin_token(token: str) -> bool:
    """
    Token hợp lệ + payload.type == 'admin'
    (Bạn đang login admin ở /admin/login tạo token có type=admin)
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
        )
        # tùy bạn set claim 'type' ở admin token
        return payload.get("type") == "admin"
    except ExpiredSignatureError:
        return False
    except InvalidTokenError:
        return False
    except Exception:
        return False


async def _accept_if_admin(websocket: WebSocket) -> bool:
    """
    Lấy token từ query: /ws/admin/notify?token=...
    Nếu sai -> close 1008 (policy violation)
    """
    token = websocket.query_params.get("token")
    if not token or not _verify_admin_token(token):
        await websocket.close(code=1008)
        return False

    await websocket.accept()
    return True


class AdminNotifyManager:
    async def broadcast(self, message: dict):
        # broadcast tới tất cả admin websocket đang online
        dead: List[WebSocket] = []
        for ws in list(admin_connections):
            try:
                await ws.send_text(json.dumps(message, ensure_ascii=False))
            except Exception:
                dead.append(ws)

        for ws in dead:
            try:
                admin_connections.remove(ws)
            except ValueError:
                pass


admin_notify_manager = AdminNotifyManager()


@router.websocket("/ws/admin/notify")
async def admin_notify_ws(websocket: WebSocket):
    ok = await _accept_if_admin(websocket)
    if not ok:
        return

    admin_connections.append(websocket)

    try:
        # giữ connection sống: nhận ping/pong tùy frontend
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        try:
            admin_connections.remove(websocket)
        except ValueError:
            pass
    except Exception:
        try:
            admin_connections.remove(websocket)
        except ValueError:
            pass


# (OPTIONAL) alias nếu frontend đang gọi nhầm /ws/admin/notify/...
@router.websocket("/ws/admin/notify/")
async def admin_notify_ws_alias(websocket: WebSocket):
    await admin_notify_ws(websocket)
