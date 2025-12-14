# backend/app/routers/admin_auth_router.py
from datetime import timedelta

from fastapi import APIRouter, HTTPException, status, Depends
from pydantic import BaseModel, EmailStr

from ..database import admins_collection
from ..core.security import verify_password, create_access_token
from ..config import settings
from ..core.deps import get_current_admin

router = APIRouter(prefix="/admin", tags=["Admin Auth"])


# --------- SCHEMA ---------
class AdminLogin(BaseModel):
    email: EmailStr
    password: str


class AdminToken(BaseModel):
    access_token: str
    token_type: str = "bearer"


# --------- LOGIN ADMIN (JSON body) ---------
@router.post("/login", response_model=AdminToken)
async def admin_login(payload: AdminLogin):
    """
    Nhận JSON:
    {
      "email": "admin@gmail.com",
      "password": "admin123"
    }
    """
    admin = await admins_collection.find_one({"email": payload.email})
    if not admin or not verify_password(payload.password, admin["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sai email hoặc mật khẩu admin",
        )

    access_token_expires = timedelta(
        minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES
    )
    token = create_access_token(
        data={
            "sub": str(admin["_id"]),  # id admin
            "type": "admin",           # rất quan trọng để phân biệt với user thường
        },
        expires_delta=access_token_expires,
    )
    return AdminToken(access_token=token)


# --------- LẤY THÔNG TIN ADMIN HIỆN TẠI ---------
@router.get("/me")
async def admin_me(current_admin=Depends(get_current_admin)):
    return {
        "id": current_admin["id"],
        "email": current_admin["email"],
        "full_name": current_admin.get("full_name", "Administrator"),
    }
