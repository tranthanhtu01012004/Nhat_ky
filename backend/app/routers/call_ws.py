# backend/app/routers/call_ws.py
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import Dict, List
import json

router = APIRouter()

# Lưu room cho VIDEO và AUDIO riêng
video_rooms: Dict[str, List[WebSocket]] = {}
audio_rooms: Dict[str, List[WebSocket]] = {}


async def _broadcast(
    rooms_dict: Dict[str, List[WebSocket]],
    room_id: str,
    message: dict,
    sender: WebSocket | None = None,
):
    """
    Gửi message tới tất cả client trong phòng đó (trừ sender nếu có).
    Dùng chung cho cả video / audio.
    """
    conns = rooms_dict.get(room_id, [])
    dead_conns: List[WebSocket] = []

    for ws in conns:
        if sender is not None and ws is sender:
            continue
        try:
            await ws.send_text(json.dumps(message))
        except Exception:
            # Nếu send lỗi thì cho vào list xoá
            dead_conns.append(ws)

    for ws in dead_conns:
        try:
            conns.remove(ws)
        except ValueError:
            pass


# ======================
#   VIDEO WS
# ======================
@router.websocket("/ws/video/{room_id}")
async def video_ws(websocket: WebSocket, room_id: str):
    await websocket.accept()

    conns = video_rooms.setdefault(room_id, [])
    conns.append(websocket)

    # Gửi thông tin số lượng client trong room cho client mới
    await websocket.send_text(
        json.dumps(
            {
                "type": "info",
                "count": len(conns),
            }
        )
    )

    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
            except Exception:
                # Bỏ qua data không phải JSON
                continue

            # broadcast cho những client khác trong cùng room
            await _broadcast(video_rooms, room_id, msg, sender=websocket)

    except WebSocketDisconnect:
        # client disconnect
        try:
            video_rooms.get(room_id, []).remove(websocket)
        except ValueError:
            pass


# ======================
#   AUDIO WS
# ======================
@router.websocket("/ws/audio/{room_id}")
async def audio_ws(websocket: WebSocket, room_id: str):
    await websocket.accept()

    conns = audio_rooms.setdefault(room_id, [])
    conns.append(websocket)

    # Gửi thông tin số lượng client trong room cho client mới
    await websocket.send_text(
        json.dumps(
            {
                "type": "info",
                "count": len(conns),
            }
        )
    )

    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
            except Exception:
                continue

            # broadcast cho những client khác trong cùng room
            await _broadcast(audio_rooms, room_id, msg, sender=websocket)

    except WebSocketDisconnect:
        try:
          audio_rooms.get(room_id, []).remove(websocket)
        except ValueError:
          pass
