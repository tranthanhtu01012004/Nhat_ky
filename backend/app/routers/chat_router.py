from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any

from fastapi import APIRouter, Depends, HTTPException, status, Query, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, EmailStr
from motor.motor_asyncio import AsyncIOMotorDatabase
from bson import ObjectId
import secrets
import string

from ..database import get_mongo_db
from ..core.deps import get_current_user

router = APIRouter(prefix="/chat", tags=["Chat"])

# =========================
#  COLLECTION NAMES
# =========================
MSG_COL = "chat_messages"
ONLINE_COL = "chat_online"
ROOM_COL = "chat_rooms"

# =========================
#  TIMEZONE (VN) - Windows safe
# =========================
try:
    from zoneinfo import ZoneInfo
    VN_TZ = ZoneInfo("Asia/Ho_Chi_Minh")
except Exception:
    VN_TZ = timezone(timedelta(hours=7))


def vn_now() -> datetime:
    return datetime.now(VN_TZ)


def to_iso(dt: Optional[datetime]):
    if not dt:
        return None
    # Nếu dt không có tzinfo (lỡ lưu cũ), ép về UTC để không lỗi
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


# =========================
#  WS MANAGER (realtime messages)
# =========================
class WSManager:
    def __init__(self):
        self.rooms: Dict[str, List[WebSocket]] = {}

    async def connect(self, room_id: str, ws: WebSocket):
        await ws.accept()
        self.rooms.setdefault(room_id, []).append(ws)

    def disconnect(self, room_id: str, ws: WebSocket):
        if room_id in self.rooms and ws in self.rooms[room_id]:
            self.rooms[room_id].remove(ws)
            if not self.rooms[room_id]:
                self.rooms.pop(room_id, None)

    async def broadcast(self, room_id: str, data: dict):
        for ws in list(self.rooms.get(room_id, [])):
            try:
                await ws.send_json(data)
            except Exception:
                self.disconnect(room_id, ws)


ws_manager = WSManager()


# =========================
#  Helper serialize
# =========================
def serialize_msg(doc: Dict[str, Any]) -> Dict[str, Any]:
    if not doc:
        return {}
    return {
        "id": str(doc.get("_id")),
        "text": doc.get("text"),
        "image_url": doc.get("image_url"),
        "room_id": doc.get("room_id", "public"),
        "author_email": doc.get("author_email"),
        "created_at": to_iso(doc.get("created_at")),
        "updated_at": to_iso(doc.get("updated_at")),
        "is_deleted": doc.get("is_deleted", False),
        "is_pinned": doc.get("is_pinned", False),
        "reactions": doc.get("reactions", {}),
        "read_by": doc.get("read_by", []),
        "reply_to": doc.get("reply_to"),
    }


def serialize_online(doc: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "email": doc.get("email"),
        "room_id": doc.get("room_id", "public"),
        "last_heartbeat": to_iso(doc.get("last_heartbeat")),
        "is_typing": doc.get("is_typing", False),
    }


def serialize_room(doc: Dict[str, Any]) -> Dict[str, Any]:
    member_emails = doc.get("member_emails", [])
    return {
        "id": str(doc.get("_id")),
        "name": doc.get("name"),
        "is_private": doc.get("is_private", True),
        "member_emails": member_emails,
        "owner": doc.get("owner"),
        "created_at": to_iso(doc.get("created_at")),
        "join_code": doc.get("join_code"),
        "member_count": len(member_emails),
    }


def generate_join_code(length: int = 6) -> str:
    chars = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(chars) for _ in range(length))


async def ensure_member(db: AsyncIOMotorDatabase, room_id: str, email: str) -> None:
    """
    Chỉ kiểm tra với phòng riêng. Phòng 'public' ai cũng vào được.
    """
    if room_id == "public":
        return

    try:
        _id = ObjectId(room_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID phòng không hợp lệ")

    room = await db[ROOM_COL].find_one({"_id": _id})
    if not room:
        raise HTTPException(status_code=404, detail="Không tìm thấy phòng chat")

    members = [m.lower() for m in room.get("member_emails", [])]
    if email.lower() not in members:
        raise HTTPException(
            status_code=403,
            detail="Bạn không có quyền trò chuyện trong phòng này",
        )


def get_user_email(current_user) -> str:
    if isinstance(current_user, dict):
        return current_user.get("email")
    return getattr(current_user, "email", None)


def require_email(current_user) -> str:
    email = get_user_email(current_user)
    if not email:
        raise HTTPException(status_code=401, detail="Không xác định được email người dùng")
    return email


# =========================
#  Schemas
# =========================
class ChatMessageCreate(BaseModel):
    text: Optional[str] = None
    image_url: Optional[str] = None
    room_id: str = "public"
    reply_to_id: Optional[str] = None


class ChatMessageEdit(BaseModel):
    text: str


class ReactionPayload(BaseModel):
    emoji: str


class HeartbeatPayload(BaseModel):
    room_id: Optional[str] = "public"


class TypingPayload(BaseModel):
    is_typing: bool
    room_id: Optional[str] = "public"


class MarkReadPayload(BaseModel):
    room_id: Optional[str] = "public"


class ChatRoomCreate(BaseModel):
    name: str
    is_private: bool = True
    member_emails: List[EmailStr] = []


class JoinRoomPayload(BaseModel):
    code: str


# =========================
#  WS: Realtime messages
#  ws://127.0.0.1:8000/chat/ws/messages/{room_id}
# =========================
@router.websocket("/ws/messages/{room_id}")
async def ws_messages(ws: WebSocket, room_id: str):
    await ws_manager.connect(room_id, ws)
    try:
        while True:
            # client gửi ping để giữ kết nối (hoặc bỏ qua)
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(room_id, ws)
    except Exception:
        ws_manager.disconnect(room_id, ws)


# =========================
#  API: ROOM
# =========================
@router.get("/rooms")
async def list_rooms(
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user).lower()

    cursor = (
        db[ROOM_COL]
        .find({"member_emails": email})
        .sort("created_at", 1)
    )
    rooms_docs = await cursor.to_list(length=200)
    return [serialize_room(d) for d in rooms_docs]


@router.post("/rooms", status_code=status.HTTP_201_CREATED)
async def create_room(
    payload: ChatRoomCreate,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user).lower()

    members = {m.lower() for m in payload.member_emails}
    members.add(email)

    while True:
        code = generate_join_code()
        existed = await db[ROOM_COL].find_one({"join_code": code})
        if not existed:
            break

    doc = {
        "name": payload.name,
        "is_private": payload.is_private,
        "member_emails": list(members),
        "owner": email,
        "created_at": vn_now(),
        "join_code": code,
    }

    res = await db[ROOM_COL].insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_room(doc)


@router.post("/rooms/join")
async def join_room_by_code(
    payload: JoinRoomPayload,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user).lower()
    code = payload.code.strip().upper()

    room = await db[ROOM_COL].find_one({"join_code": code})
    if not room:
        raise HTTPException(status_code=404, detail="Mã phòng không tồn tại")

    await db[ROOM_COL].update_one(
        {"_id": room["_id"]},
        {"$addToSet": {"member_emails": email}},
    )

    updated = await db[ROOM_COL].find_one({"_id": room["_id"]})
    return serialize_room(updated)


@router.delete("/rooms/{room_id}")
async def delete_room(
    room_id: str,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user).lower()

    try:
        _id = ObjectId(room_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID phòng không hợp lệ")

    room = await db[ROOM_COL].find_one({"_id": _id})
    if not room:
        raise HTTPException(status_code=404, detail="Không tìm thấy phòng chat")

    owner = (room.get("owner") or "").lower()
    if owner != email:
        raise HTTPException(status_code=403, detail="Chỉ chủ phòng mới được xóa phòng")

    await db[MSG_COL].delete_many({"room_id": room_id})
    await db[ONLINE_COL].delete_many({"room_id": room_id})
    await db[ROOM_COL].delete_one({"_id": _id})

    return {"status": "deleted"}


# =========================
#  API: MESSAGES
# =========================
@router.get("/messages")
async def get_messages(
    limit: int = 80,
    q: Optional[str] = None,
    room_id: str = "public",
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    if limit <= 0 or limit > 200:
        limit = 80

    email = require_email(current_user)
    room_id = room_id or "public"

    await ensure_member(db, room_id, email)

    query: Dict[str, Any] = {"room_id": room_id}
    if q:
        query["$or"] = [
            {"text": {"$regex": q, "$options": "i"}},
            {"author_email": {"$regex": q, "$options": "i"}},
        ]

    cursor = (
        db[MSG_COL]
        .find(query)
        .sort("created_at", 1)
        .limit(limit)
    )
    docs = await cursor.to_list(length=limit)
    return [serialize_msg(d) for d in docs]


@router.delete("/messages")
async def clear_messages(
    room_id: str = Query("public"),
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)
    room_id = room_id or "public"
    await ensure_member(db, room_id, email)

    result = await db[MSG_COL].delete_many({"room_id": room_id})
    return {"status": "ok", "deleted_count": result.deleted_count}


@router.post("/messages", status_code=status.HTTP_201_CREATED)
async def create_message(
    payload: ChatMessageCreate,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)
    room_id = payload.room_id or "public"

    await ensure_member(db, room_id, email)

    if not (payload.text and payload.text.strip()) and not payload.image_url:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nội dung tin nhắn trống",
        )

    # reply_to
    reply_to_data = None
    if payload.reply_to_id:
        try:
            reply_obj_id = ObjectId(payload.reply_to_id)
            original = await db[MSG_COL].find_one({"_id": reply_obj_id})
            if original:
                reply_to_data = {
                    "id": str(original["_id"]),
                    "author_email": original.get("author_email"),
                    "text": (original.get("text") or "")[:120],
                }
        except Exception:
            pass

    now = vn_now()
    doc = {
        "text": (payload.text or "").strip(),
        "image_url": payload.image_url,
        "room_id": room_id,
        "author_email": email,
        "created_at": now,
        "updated_at": now,
        "is_deleted": False,
        "is_pinned": False,
        "reactions": {},
        "read_by": [email],
        "reply_to": reply_to_data,
    }

    res = await db[MSG_COL].insert_one(doc)
    doc["_id"] = res.inserted_id

    msg_out = serialize_msg(doc)

    # ✅ REALTIME PUSH
    await ws_manager.broadcast(room_id, {"type": "new_message", "message": msg_out})

    return msg_out


@router.put("/messages/{msg_id}")
async def edit_message(
    msg_id: str,
    payload: ChatMessageEdit,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)

    try:
        _id = ObjectId(msg_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID tin nhắn không hợp lệ")

    msg = await db[MSG_COL].find_one({"_id": _id})
    if not msg:
        raise HTTPException(status_code=404, detail="Không tìm thấy tin nhắn")

    if msg.get("author_email") != email:
        raise HTTPException(status_code=403, detail="Bạn không thể sửa tin của người khác")

    new_text = payload.text.strip()
    if not new_text:
        raise HTTPException(status_code=400, detail="Nội dung không được trống")

    await db[MSG_COL].update_one(
        {"_id": _id},
        {"$set": {"text": new_text, "updated_at": vn_now()}},
    )

    updated = await db[MSG_COL].find_one({"_id": _id})
    updated_out = serialize_msg(updated)

    await ws_manager.broadcast(updated.get("room_id", "public"), {"type": "edit_message", "message": updated_out})
    return updated_out


@router.delete("/messages/{msg_id}")
async def delete_message(
    msg_id: str,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)

    try:
        _id = ObjectId(msg_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID tin nhắn không hợp lệ")

    msg = await db[MSG_COL].find_one({"_id": _id})
    if not msg:
        raise HTTPException(status_code=404, detail="Không tìm thấy tin nhắn")

    if msg.get("author_email") != email:
        raise HTTPException(status_code=403, detail="Bạn không thể thu hồi tin của người khác")

    await db[MSG_COL].update_one(
        {"_id": _id},
        {"$set": {"is_deleted": True, "text": "Tin nhắn đã được thu hồi", "updated_at": vn_now()}},
    )

    updated = await db[MSG_COL].find_one({"_id": _id})
    updated_out = serialize_msg(updated)

    await ws_manager.broadcast(updated.get("room_id", "public"), {"type": "delete_message", "message": updated_out})
    return updated_out


@router.post("/messages/{msg_id}/react")
async def react_message(
    msg_id: str,
    payload: ReactionPayload,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)
    emoji = payload.emoji

    try:
        _id = ObjectId(msg_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID tin nhắn không hợp lệ")

    msg = await db[MSG_COL].find_one({"_id": _id})
    if not msg:
        raise HTTPException(status_code=404, detail="Không tìm thấy tin nhắn")

    reactions: Dict[str, List[str]] = msg.get("reactions", {})
    user_list = reactions.get(emoji, [])

    if email in user_list:
        user_list = [u for u in user_list if u != email]
    else:
        user_list.append(email)

    if user_list:
        reactions[emoji] = user_list
    else:
        reactions.pop(emoji, None)

    await db[MSG_COL].update_one({"_id": _id}, {"$set": {"reactions": reactions}})
    updated = await db[MSG_COL].find_one({"_id": _id})
    updated_out = serialize_msg(updated)

    await ws_manager.broadcast(updated.get("room_id", "public"), {"type": "react_message", "message": updated_out})
    return updated_out


@router.post("/messages/{msg_id}/pin")
async def pin_message(
    msg_id: str,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)

    try:
        _id = ObjectId(msg_id)
    except Exception:
        raise HTTPException(status_code=400, detail="ID tin nhắn không hợp lệ")

    msg = await db[MSG_COL].find_one({"_id": _id})
    if not msg:
        raise HTTPException(status_code=404, detail="Không tìm thấy tin nhắn")

    if msg.get("author_email") != email:
        raise HTTPException(status_code=403, detail="Bạn không thể ghim tin của người khác")

    new_value = not msg.get("is_pinned", False)

    await db[MSG_COL].update_one({"_id": _id}, {"$set": {"is_pinned": new_value}})
    updated = await db[MSG_COL].find_one({"_id": _id})
    updated_out = serialize_msg(updated)

    await ws_manager.broadcast(updated.get("room_id", "public"), {"type": "pin_message", "message": updated_out})
    return updated_out


# =========================
#  API: ONLINE / TYPING / MARK-READ
# =========================
@router.post("/online")
async def heartbeat_online(
    payload: HeartbeatPayload,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)
    room_id = payload.room_id or "public"
    now = vn_now()

    await ensure_member(db, room_id, email)

    await db[ONLINE_COL].update_one(
        {"email": email, "room_id": room_id},
        {"$set": {"email": email, "room_id": room_id, "last_heartbeat": now}},
        upsert=True,
    )
    return {"status": "ok"}


@router.get("/online")
async def get_online_users(
    room_id: str = "public",
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)
    room_id = room_id or "public"

    await ensure_member(db, room_id, email)

    now = vn_now()
    alive_after = now - timedelta(seconds=40)

    cursor = db[ONLINE_COL].find(
        {"room_id": room_id, "last_heartbeat": {"$gte": alive_after}}
    ).sort("email", 1)

    docs = await cursor.to_list(length=200)
    return [serialize_online(d) for d in docs]


@router.post("/typing")
async def update_typing(
    payload: TypingPayload,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)
    room_id = payload.room_id or "public"

    await ensure_member(db, room_id, email)

    now = vn_now()

    await db[ONLINE_COL].update_one(
        {"email": email, "room_id": room_id},
        {"$set": {"email": email, "room_id": room_id, "is_typing": payload.is_typing, "last_heartbeat": now}},
        upsert=True,
    )
    return {"status": "ok"}


@router.post("/mark-read")
async def mark_read(
    payload: MarkReadPayload,
    db: AsyncIOMotorDatabase = Depends(get_mongo_db),
    current_user=Depends(get_current_user),
):
    email = require_email(current_user)
    room_id = payload.room_id or "public"

    await ensure_member(db, room_id, email)

    await db[MSG_COL].update_many(
        {"room_id": room_id, "author_email": {"$ne": email}},
        {"$addToSet": {"read_by": email}},
    )
    return {"status": "ok"}
