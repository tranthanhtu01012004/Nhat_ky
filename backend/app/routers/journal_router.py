from datetime import datetime, date
from typing import List, Optional, Dict, Any

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, status

from ..database import journals_collection
from ..core.deps import get_current_user
from ..schemas.journal_schema import (
    JournalCreate,
    JournalUpdate,
    JournalOut,
    MoodStat,
    MoodStatsResponse,
)

router = APIRouter(prefix="/journals", tags=["Journals"])


def _doc_to_journal_out(doc) -> JournalOut:
    entry_date_value = doc.get("entry_date")
    if isinstance(entry_date_value, datetime):
        entry_date_value = entry_date_value.date()

    return JournalOut(
        id=str(doc["_id"]),
        title=doc["title"],
        content=doc["content"],
        mood=doc.get("mood"),
        category=doc.get("category"),              # 👈 thêm
        is_private=doc.get("is_private", True),
        is_pinned=doc.get("is_pinned", False),     # 👈 thêm
        entry_date=entry_date_value,
        tags=doc.get("tags", []),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


@router.post("/", response_model=JournalOut, status_code=status.HTTP_201_CREATED)
async def create_journal(journal_in: JournalCreate, current_user=Depends(get_current_user)):
    now = datetime.utcnow()
    entry_date = journal_in.entry_date or date.today()
    entry_date_dt = datetime.combine(entry_date, datetime.min.time())

    doc = {
        "user_id": ObjectId(current_user["id"]),
        "title": journal_in.title,
        "content": journal_in.content,
        "mood": journal_in.mood,
        "category": journal_in.category,           # 👈 thêm
        "is_private": journal_in.is_private,
        "is_pinned": journal_in.is_pinned,         # 👈 thêm
        "entry_date": entry_date_dt,
        "tags": journal_in.tags,
        "created_at": now,
        "updated_at": now,
    }
    result = await journals_collection.insert_one(doc)
    doc["_id"] = result.inserted_id
    return _doc_to_journal_out(doc)


@router.get("/", response_model=List[JournalOut])
async def list_journals(
    current_user=Depends(get_current_user),
    entry_date: Optional[date] = Query(None),
    mood: Optional[str] = Query(None),
    tag: Optional[str] = Query(None),
    category: Optional[str] = Query(None),          # 👈 filter mới
    q: Optional[str] = Query(None),                 # 👈 search keyword
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    skip: int = 0,
    limit: int = 50,
):
    query: Dict[str, Any] = {"user_id": ObjectId(current_user["id"])}

    # lọc theo 1 ngày cụ thể
    if entry_date:
        query["entry_date"] = datetime.combine(entry_date, datetime.min.time())

    # lọc theo khoảng ngày
    if not entry_date and (from_date or to_date):
        range_q: Dict[str, Any] = {}
        if from_date:
            range_q["$gte"] = datetime.combine(from_date, datetime.min.time())
        if to_date:
            range_q["$lte"] = datetime.combine(to_date, datetime.min.time())
        query["entry_date"] = range_q

    if mood:
        query["mood"] = mood
    if tag:
        query["tags"] = tag
    if category:
        query["category"] = category

    # search theo từ khóa trong title / content
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"content": {"$regex": q, "$options": "i"}},
        ]

    cursor = (
        journals_collection.find(query)
        .sort([("is_pinned", -1), ("entry_date", -1), ("created_at", -1)])  # 👈 ghim lên đầu
        .skip(skip)
        .limit(limit)
    )
    docs = await cursor.to_list(length=limit)
    return [_doc_to_journal_out(d) for d in docs]


@router.get("/{journal_id}", response_model=JournalOut)
async def get_journal(journal_id: str, current_user=Depends(get_current_user)):
    doc = await journals_collection.find_one(
        {"_id": ObjectId(journal_id), "user_id": ObjectId(current_user["id"])}
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy nhật ký"
        )
    return _doc_to_journal_out(doc)


@router.put("/{journal_id}", response_model=JournalOut)
async def update_journal(
    journal_id: str, journal_in: JournalUpdate, current_user=Depends(get_current_user)
):
    update_data = {
        k: v for k, v in journal_in.dict(exclude_unset=True).items()
    }

    if "entry_date" in update_data and update_data["entry_date"] is not None:
        update_data["entry_date"] = datetime.combine(
            update_data["entry_date"], datetime.min.time()
        )

    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không có dữ liệu để cập nhật",
        )

    update_data["updated_at"] = datetime.utcnow()
    updated = await journals_collection.find_one_and_update(
        {"_id": ObjectId(journal_id), "user_id": ObjectId(current_user["id"])},
        {"$set": update_data},
        return_document=True,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy nhật ký"
        )
    return _doc_to_journal_out(updated)


@router.delete("/{journal_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_journal(journal_id: str, current_user=Depends(get_current_user)):
    result = await journals_collection.delete_one(
        {"_id": ObjectId(journal_id), "user_id": ObjectId(current_user["id"])}
    )
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy nhật ký"
        )
    return


@router.get("/stats/mood", response_model=MoodStatsResponse)
async def mood_stats(current_user=Depends(get_current_user)):
    pipeline = [
        {
            "$match": {
                "user_id": ObjectId(current_user["id"]),
                "mood": {"$ne": None},
            }
        },
        {"$group": {"_id": "$mood", "count": {"$sum": 1}}},
    ]
    cursor = journals_collection.aggregate(pipeline)
    docs = await cursor.to_list(length=100)
    total = sum(d["count"] for d in docs)
    stats = [MoodStat(mood=d["_id"], count=d["count"]) for d in docs]
    return MoodStatsResponse(total=total, stats=stats)
