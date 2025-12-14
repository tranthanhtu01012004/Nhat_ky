# backend/app/routers/upload_router.py
from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from datetime import datetime
from pathlib import Path
import os

from ..core.deps import get_current_user

router = APIRouter(prefix="/upload", tags=["Upload"])

# ====================================================================
#  XÁC ĐỊNH ĐÚNG ĐƯỜNG DẪN STATIC (backend/static/chat_images)
# ====================================================================
# File này nằm ở: backend/app/routers/upload_router.py
# parents[2] -> backend/
BASE_DIR = Path(__file__).resolve().parents[2]      # -> backend
STATIC_DIR = BASE_DIR / "static"                    # -> backend/static
UPLOAD_DIR = STATIC_DIR / "chat_images"             # -> backend/static/chat_images
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

print(">>> STATIC_DIR =", STATIC_DIR)
print(">>> UPLOAD_DIR =", UPLOAD_DIR)


# ====================================================================
#  API UPLOAD ẢNH CHAT
# ====================================================================
@router.post("/chat-image")
async def upload_chat_image(
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
):
    """
    Upload ảnh gửi trong tin nhắn chat.
    Trả về URL để hiển thị ảnh.
    """

    # kiểm tra phần mở rộng
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".jpg", ".jpeg", ".png", ".gif", ".webp"]:
        raise HTTPException(status_code=400, detail="Chỉ hỗ trợ ảnh jpg, png, gif, webp")

    # tạo tên file duy nhất
    user_id = current_user["id"]
    filename = f"{user_id}_{int(datetime.utcnow().timestamp())}{ext}"
    filepath = UPLOAD_DIR / filename

    # lưu file
    content = await file.read()
    with open(filepath, "wb") as f:
        f.write(content)

    print(">>> SAVED CHAT IMAGE:", filepath)

    # URL public cho frontend
    return {"url": f"/static/chat_images/{filename}"}
