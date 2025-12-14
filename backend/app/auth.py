from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User  # sửa theo đường dẫn model của bạn


router = APIRouter(prefix="/auth", tags=["Auth"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ========= Helper lấy current user từ JWT =========
class CurrentUser(BaseModel):
    email: str


async def get_current_user(token: str = Depends(oauth2_scheme)) -> CurrentUser:
    """Lấy user từ JWT (không verify signature cho dev local)."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Không thể xác thực người dùng",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.get_unverified_claims(token)
        email = payload.get("sub") or payload.get("email")

        if not email:
            raise credentials_exception

        return CurrentUser(email=email)

    except Exception:
        raise credentials_exception


# ========= Schema cập nhật thông tin =========
class MeUpdate(BaseModel):
    full_name: str | None = None
    bio: str | None = None
    avatar_url: str | None = None


# ========= API Update Profile =========
@router.put("/me")
def update_me(
    payload: MeUpdate,
    db: Session = Depends(get_db),
    current: CurrentUser = Depends(get_current_user),
):
    """Cập nhật thông tin cá nhân."""
    user = db.query(User).filter(User.email == current.email).first()

    if not user:
        raise HTTPException(404, "Không tìm thấy người dùng")

    # cập nhật nếu field được gửi lên
    if payload.full_name is not None:
        user.full_name = payload.full_name

    if payload.bio is not None:
        user.bio = payload.bio

    if payload.avatar_url is not None:
        user.avatar_url = payload.avatar_url

    db.commit()
    db.refresh(user)
    return user
