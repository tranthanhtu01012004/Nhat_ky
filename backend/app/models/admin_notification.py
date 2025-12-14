# app/models/admin_notification.py
from datetime import datetime
from bson import ObjectId

def new_admin_notification(*, type: str, title: str, message: str, meta: dict = None):
    return {
        "_id": ObjectId(),
        "type": type,                 # "blocked_login"
        "title": title,
        "message": message,
        "meta": meta or {},           # { email, user_id, ip, ua }
        "is_read": False,
        "created_at": datetime.utcnow(),
    }
