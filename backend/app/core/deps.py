# backend/app/core/deps.py
from typing import Any, Dict

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from bson import ObjectId

from ..database import users_collection, admins_collection
from .security import decode_token

# tokenUrl chỉ để hiện trong Swagger, không ảnh hưởng chạy thật
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# =========================
#  USER THƯỜNG
# =========================
async def get_current_user(token: str = Depends(oauth2_scheme)) -> Dict[str, Any]:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Không xác thực được người dùng",
        headers={"WWW-Authenticate": "Bearer"},
    )

    # Giải mã JWT
    payload = decode_token(token)
    if payload is None:
        raise credentials_exception

    user_id = payload.get("sub")
    if user_id is None:
        raise credentials_exception

    user = await users_collection.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise credentials_exception

    # Chuẩn hóa field id + role
    user["id"] = str(user["_id"])
    if "role" not in user:
        user["role"] = "user"

    return user


# =========================
#  ADMIN (ĐĂNG NHẬP Ở BẢNG admins)
# =========================
async def get_current_admin(token: str = Depends(oauth2_scheme)) -> Dict[str, Any]:
    """
    Đọc token Bearer, kiểm tra type='admin' và lấy admin từ collection `admins`.
    Dùng cho các API /admin/...
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Không xác thực được admin",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = decode_token(token)
    if payload is None:
        raise credentials_exception

    # 👇 Token admin bắt buộc phải có type = 'admin'
    if payload.get("type") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Token này không phải của admin",
        )

    admin_id = payload.get("sub")
    if admin_id is None:
        raise credentials_exception

    admin = await admins_collection.find_one({"_id": ObjectId(admin_id)})
    if not admin:
        raise credentials_exception

    admin["id"] = str(admin["_id"])
    admin.setdefault("role", "admin")
    return admin
