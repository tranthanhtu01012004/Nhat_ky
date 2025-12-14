# backend/app/routers/auth_router.py
from datetime import timedelta, datetime
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel

from ..database import users_collection, db
from ..schemas.user_schema import UserCreate, UserPublic, Token
from ..core.security import get_password_hash, verify_password, create_access_token
from ..config import settings
from ..core.deps import get_current_user

# File bạn đang có: backend/app/routers/call_notify_ws.py
from .call_notify_ws import admin_notify_manager

router = APIRouter(prefix="/auth", tags=["Auth"])

# =====================================================
# REGISTER
# =====================================================
@router.post("/register", response_model=UserPublic)
async def register(user_in: UserCreate):
    existing = await users_collection.find_one({"email": user_in.email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email đã được sử dụng",
        )

    hashed_pw = get_password_hash(user_in.password)

    user_doc = {
        "email": user_in.email,
        "password_hash": hashed_pw,
        "full_name": user_in.full_name,
        "bio": "",
        "avatar_url": "",
        "created_at": datetime.utcnow().isoformat(),
        "is_blocked": False,
    }

    result = await users_collection.insert_one(user_doc)

    return UserPublic(
        id=str(result.inserted_id),
        email=user_in.email,
        full_name=user_in.full_name,
        bio="",
        avatar_url="",
    )

# =====================================================
# LOGIN
# =====================================================
@router.post("/login", response_model=Token)
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    user = await users_collection.find_one({"email": form_data.username})

    # ❌ Sai email / mật khẩu
    if not user or not verify_password(form_data.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sai email hoặc mật khẩu",
        )

    # 🚫 Bị admin khóa
    if user.get("is_blocked") is True:
        notify_doc = {
            "type": "blocked_login",
            "title": "User bị khóa đăng nhập",
            "message": f"Tài khoản {user.get('email', '')} vừa thử đăng nhập nhưng đang bị khóa.",
            "meta": {
                "user_id": str(user["_id"]),
                "email": user.get("email", ""),
            },
            "created_at": datetime.utcnow().isoformat(),
            "is_read": False,
        }

        # ✅ LƯU DB + LẤY ID (để frontend list/badge dùng)
        try:
            result = await db.admin_notifications.insert_one(notify_doc)
            notify_doc["id"] = str(result.inserted_id)
        except Exception:
            notify_doc["id"] = None

        # ✅ REALTIME WS CHO ADMIN (nếu admin đang online)
        try:
            await admin_notify_manager.broadcast(notify_doc)
        except Exception:
            pass

        # ✅ TRẢ VỀ LỖI CHO USER
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.",
        )

    # ✅ tạo token user
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    token = create_access_token(
        data={"sub": str(user["_id"])},
        expires_delta=access_token_expires,
    )

    return Token(access_token=token)

# =====================================================
# GET MY PROFILE
# =====================================================
@router.get("/me", response_model=UserPublic)
async def get_me(current_user=Depends(get_current_user)):
    return UserPublic(
        id=current_user["id"],
        email=current_user["email"],
        full_name=current_user.get("full_name", ""),
        bio=current_user.get("bio", ""),
        avatar_url=current_user.get("avatar_url", ""),
    )

# =====================================================
# UPDATE PROFILE
# =====================================================
class MeUpdate(BaseModel):
    full_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None

@router.put("/me", response_model=UserPublic)
async def update_me(payload: MeUpdate, current_user=Depends(get_current_user)):
    user_id = current_user["id"]

    update_data = {}
    if payload.full_name is not None:
        update_data["full_name"] = payload.full_name
    if payload.bio is not None:
        update_data["bio"] = payload.bio
    if payload.avatar_url is not None:
        update_data["avatar_url"] = payload.avatar_url

    if not update_data:
        return await get_me(current_user=current_user)

    await users_collection.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": update_data},
    )

    user = await users_collection.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return UserPublic(
        id=str(user["_id"]),
        email=user["email"],
        full_name=user.get("full_name", ""),
        bio=user.get("bio", ""),
        avatar_url=user.get("avatar_url", ""),
    )
