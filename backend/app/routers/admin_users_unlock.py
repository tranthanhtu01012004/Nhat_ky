# app/routes/admin_users_unlock.py
from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from ..db import db
from ..admin_auth import get_current_admin

router = APIRouter(prefix="/admin/users", tags=["admin-users"])

@router.post("/{user_id}/unblock")
async def unblock_user(user_id: str, admin=Depends(get_current_admin)):
    try:
        oid = ObjectId(user_id)
    except:
        raise HTTPException(status_code=400, detail="Invalid user id")

    res = await db.users.update_one({"_id": oid}, {"$set": {"is_blocked": False}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"ok": True}
