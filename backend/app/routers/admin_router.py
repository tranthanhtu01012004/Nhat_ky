# backend/app/routers/admin_router.py
from datetime import datetime, timedelta
from typing import Optional, List

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..core.deps import get_current_admin
from ..database import users_collection, journals_collection

router = APIRouter(prefix="/admin", tags=["Admin"])

# =========================
#  DTO CHO USER
# =========================
class AdminUserOut(BaseModel):
    id: str
    email: str
    full_name: str
    avatar_url: str | None = None
    bio: str | None = None
    created_at: str | None = None
    is_blocked: bool = False


class AdminUpdateUser(BaseModel):
    full_name: Optional[str] = None
    avatar_url: Optional[str] = None
    is_blocked: Optional[bool] = None


# =========================
#  DTO CHO JOURNAL
# =========================
class AdminJournalOut(BaseModel):
    id: str
    user_id: str | None = None
    title: str
    mood: str | None = None
    category: str | None = None
    entry_date: str | None = None   # 👈 cho phép string / None
    created_at: str | None = None


# =========================
#  OVERVIEW
# =========================
@router.get("/overview")
async def admin_overview(current_admin=Depends(get_current_admin)):
    total_users = await users_collection.count_documents({})
    total_journals = await journals_collection.count_documents({})

    today = datetime.utcnow().date()
    seven_days_ago = today - timedelta(days=6)

    last_7_days_count = await journals_collection.count_documents(
        {
            "entry_date": {
                "$gte": seven_days_ago.isoformat(),
                "$lte": today.isoformat(),
            }
        }
    )

    pipeline_mood = [
        {"$match": {"mood": {"$ne": None}}},
        {"$group": {"_id": "$mood", "count": {"$sum": 1}}},
        {"$project": {"mood": "$_id", "count": 1, "_id": 0}},
    ]
    mood_stats_cursor = journals_collection.aggregate(pipeline_mood)
    mood_stats = [doc async for doc in mood_stats_cursor]

    return {
        "admin_email": current_admin["email"],
        "total_users": total_users,
        "total_journals": total_journals,
        "last_7_days_journals": last_7_days_count,
        "mood_stats": mood_stats,
    }


# =========================
#  QUẢN LÝ USER
# =========================
@router.get("/users", response_model=List[AdminUserOut])
async def admin_list_users(current_admin=Depends(get_current_admin)):
    cursor = users_collection.find({}, {"password_hash": 0})
    users: list[AdminUserOut] = []

    async for u in cursor:
        users.append(
            AdminUserOut(
                id=str(u["_id"]),
                email=u["email"],
                full_name=u.get("full_name", ""),
                avatar_url=u.get("avatar_url", ""),
                bio=u.get("bio", ""),
                created_at=u.get("created_at"),
                is_blocked=u.get("is_blocked", False),
            )
        )
    return users


@router.put("/users/{user_id}", response_model=AdminUserOut)
async def admin_update_user(
    user_id: str,
    payload: AdminUpdateUser,
    current_admin=Depends(get_current_admin),
):
    try:
        oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="user_id không hợp lệ")

    update_data = {k: v for k, v in payload.dict(exclude_unset=True).items()}
    if not update_data:
        raise HTTPException(status_code=400, detail="Không có dữ liệu để cập nhật")

    await users_collection.update_one({"_id": oid}, {"$set": update_data})

    user = await users_collection.find_one({"_id": oid}, {"password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User không tồn tại")

    return AdminUserOut(
        id=str(user["_id"]),
        email=user["email"],
        full_name=user.get("full_name", ""),
        avatar_url=user.get("avatar_url", ""),
        bio=user.get("bio", ""),
        created_at=user.get("created_at"),
        is_blocked=user.get("is_blocked", False),
    )


@router.delete("/users/{user_id}")
async def admin_delete_user(
    user_id: str,
    current_admin=Depends(get_current_admin),
):
    """
    Xóa hẳn user khỏi hệ thống (hard delete).
    """
    try:
        oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="user_id không hợp lệ")

    result = await users_collection.delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User không tồn tại")

    return {"success": True}


# =========================
#  QUẢN LÝ NHẬT KÝ
# =========================
@router.get("/journals", response_model=List[AdminJournalOut])
async def admin_list_journals(
    limit: int = 20,
    current_admin=Depends(get_current_admin),
):
    """
    Lấy danh sách nhật ký gần đây, sắp xếp theo created_at giảm dần.
    """
    cursor = (
        journals_collection.find({})
        .sort("created_at", -1)
        .limit(limit)
    )

    items: list[AdminJournalOut] = []

    async for j in cursor:
        # entry_date có thể là datetime hoặc string
        entry_date_val = j.get("entry_date")
        if isinstance(entry_date_val, datetime):
            entry_date_str = entry_date_val.date().isoformat()
        elif isinstance(entry_date_val, str):
            entry_date_str = entry_date_val
        else:
            entry_date_str = None

        # created_at cũng tương tự
        created_val = j.get("created_at")
        if isinstance(created_val, datetime):
            created_str = created_val.isoformat()
        elif isinstance(created_val, str):
            created_str = created_val
        else:
            created_str = None

        items.append(
            AdminJournalOut(
                id=str(j["_id"]),
                user_id=str(j.get("user_id")) if j.get("user_id") else None,
                title=j.get("title", "(Không tiêu đề)"),
                mood=j.get("mood"),
                category=j.get("category"),
                entry_date=entry_date_str,
                created_at=created_str,
            )
        )

    return items


@router.delete("/journals/{journal_id}")
async def admin_delete_journal(
    journal_id: str,
    current_admin=Depends(get_current_admin),
):
    """
    Xóa một nhật ký theo id.
    """
    try:
        oid = ObjectId(journal_id)
    except Exception:
        raise HTTPException(status_code=400, detail="journal_id không hợp lệ")

    result = await journals_collection.delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Nhật ký không tồn tại")

    return {"success": True}
