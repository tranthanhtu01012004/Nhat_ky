# backend/app/routers/admin_notifications_router.py
from typing import List
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from ..core.deps import get_current_admin
from ..database import db

router = APIRouter(prefix="/admin/notifications", tags=["Admin Notifications"])


def _to_out(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "type": doc.get("type"),
        "title": doc.get("title"),
        "message": doc.get("message"),
        "meta": doc.get("meta") or {},
        "created_at": doc.get("created_at"),
        "is_read": bool(doc.get("is_read", False)),
    }


# ===============================
# GET LIST
# ===============================
@router.get("")
async def list_notifications(
    limit: int = 30,
    unread_only: bool = False,
    current_admin=Depends(get_current_admin),
):
    query = {"is_read": False} if unread_only else {}
    cursor = (
        db.admin_notifications.find(query)
        .sort("created_at", -1)
        .limit(limit)
    )

    items = []
    async for doc in cursor:
        items.append(_to_out(doc))
    return items


# ===============================
# UNREAD COUNT
# ===============================
@router.get("/unread-count")
async def unread_count(current_admin=Depends(get_current_admin)):
    count = await db.admin_notifications.count_documents({"is_read": False})
    return {"unread": count}


# ===============================
# MARK ONE READ
# ===============================
@router.put("/{notification_id}/read")
async def mark_read(
    notification_id: str,
    current_admin=Depends(get_current_admin),
):
    try:
        oid = ObjectId(notification_id)
    except Exception:
        raise HTTPException(status_code=400, detail="notification_id không hợp lệ")

    result = await db.admin_notifications.update_one(
        {"_id": oid},
        {"$set": {"is_read": True, "read_at": datetime.utcnow().isoformat()}},
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Thông báo không tồn tại")

    return {"success": True}


# ===============================
# MARK ALL READ
# ===============================
@router.put("/read-all")
async def mark_all_read(current_admin=Depends(get_current_admin)):
    await db.admin_notifications.update_many(
        {"is_read": False},
        {"$set": {"is_read": True, "read_at": datetime.utcnow().isoformat()}},
    )
    return {"success": True}


# ===============================
# DELETE ONE  ✅ (THIẾU CỦA BẠN)
# ===============================
@router.delete("/{notification_id}")
async def delete_notification(
    notification_id: str,
    current_admin=Depends(get_current_admin),
):
    try:
        oid = ObjectId(notification_id)
    except Exception:
        raise HTTPException(status_code=400, detail="notification_id không hợp lệ")

    result = await db.admin_notifications.delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Thông báo không tồn tại")

    return {"success": True}
