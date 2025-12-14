# backend/app/database.py
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from .config import settings

print(">>> Connecting to MongoDB at:", settings.MONGODB_URI)
print(">>> Database name:", settings.DB_NAME)

client = AsyncIOMotorClient(settings.MONGODB_URI)
db = client[settings.DB_NAME]

users_collection = db["users"]
journals_collection = db["journal_entries"]
conversations_collection = db["conversations"]
messages_collection = db["messages"]
chat_messages_collection = db["chat_messages"]
admins_collection = db["admins"]
chat_rooms_collection = db["chat_rooms"]

# ✅ collection thông báo admin
admin_notifications_collection = db["admin_notifications"]

# ✅ alias để dùng đúng như auth_router đang gọi: db.admin_notifications....
# Motor hỗ trợ attribute-style, nhưng mình để rõ ràng cho chắc.
admin_notifications = db["admin_notifications"]

async def get_db() -> AsyncIOMotorDatabase:
    return db

async def get_mongo_db() -> AsyncIOMotorDatabase:
    return db
