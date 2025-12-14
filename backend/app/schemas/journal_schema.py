from pydantic import BaseModel
from typing import List, Optional
from datetime import date, datetime

class JournalBase(BaseModel):
    title: str
    content: str
    mood: Optional[str] = None
    category: Optional[str] = None          # 👈 thêm
    is_private: bool = True
    is_pinned: bool = False                 # 👈 thêm
    entry_date: Optional[date] = None
    tags: List[str] = []

class JournalCreate(JournalBase):
    pass

class JournalUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    mood: Optional[str] = None
    category: Optional[str] = None          # 👈 thêm
    is_private: Optional[bool] = None
    is_pinned: Optional[bool] = None        # 👈 thêm
    entry_date: Optional[date] = None
    tags: Optional[List[str]] = None

class JournalOut(JournalBase):
    id: str
    created_at: datetime
    updated_at: datetime

class MoodStat(BaseModel):
    mood: str
    count: int

class MoodStatsResponse(BaseModel):
    total: int
    stats: list[MoodStat]
