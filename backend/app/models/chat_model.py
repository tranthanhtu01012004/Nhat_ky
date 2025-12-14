from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class ChatMessageIn(BaseModel):
    content: str

class ChatMessageOut(BaseModel):
    id: str
    sender_id: str
    sender_name: str
    content: str
    created_at: datetime
