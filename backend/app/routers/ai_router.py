from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Dict
import re

from ..core.deps import get_current_user

router = APIRouter(prefix="/ai", tags=["AI"])

# ======== Schemas =========

class AnalyzeRequest(BaseModel):
    content: str

class AnalyzeResponse(BaseModel):
    mood: str
    sentiment_score: float
    positive_words: List[str]
    negative_words: List[str]
    keywords: List[str]
    summary: str
    advice: str

class PromptRequest(BaseModel):
    mood: Optional[str] = None

class PromptResponse(BaseModel):
    prompts: List[str]

class RewriteRequest(BaseModel):
    content: str
    tone: Optional[str] = "nhẹ nhàng"

class RewriteResponse(BaseModel):
    rewritten_text: str
    note: str

# ====== NLP RULE-BASED =======

VI_POS = {"vui", "hạnh phúc", "hài lòng", "bình yên", "tự tin", "yêu đời"}
VI_NEG = {"buồn", "chán", "mệt", "stress", "lo lắng", "căng thẳng", "áp lực"}

STOPWORDS = {"và", "là", "mà", "nhưng", "các", "đã", "sẽ", "không"}

def tokenize(text: str):
    return re.findall(r"[a-zA-ZÀ-ỹ0-9]+", text.lower())

def sentiment(content: str):
    tokens = tokenize(content)
    pos = [t for t in tokens if t in VI_POS]
    neg = [t for t in tokens if t in VI_NEG]
    score = len(pos) - len(neg)
    mood = "Tích cực" if score > 0 else "Tiêu cực" if score < 0 else "Trung tính"
    return mood, score, pos, neg

def extract_keywords(text: str):
    freq = {}
    for t in tokenize(text):
        if t not in STOPWORDS and len(t) > 2:
            freq[t] = freq.get(t, 0) + 1
    sorted_tokens = sorted(freq.items(), key=lambda x: x[1], reverse=True)
    return [w for w, _ in sorted_tokens[:5]]

def summary(text: str, max_len=200):
    text = text.replace("\n", " ").strip()
    return text if len(text) <= max_len else text[:max_len] + "..."

def advice_for(mood: str):
    if mood == "Tích cực":
        return "Tinh thần bạn hôm nay rất tốt! Hãy giữ năng lượng tích cực nhé ✨"
    if mood == "Tiêu cực":
        return "Bạn có vẻ không vui. Hãy dành thời gian nghỉ ngơi và yêu thương bản thân 💛"
    return "Ngày hôm nay khá cân bằng. Bạn có thể ghi nhận vài điều tích cực nhỏ 🌿"

def rewrite(text: str, tone="nhẹ nhàng"):
    text = text.strip()
    if text and not text[0].isupper():
        text = text.capitalize()
    if text and text[-1] not in ".?!…":
        text += "."
    if "nhẹ" in tone:
        text += " 😊"
    return text

# ========== ROUTES ==========

@router.post("/analyze-journal", response_model=AnalyzeResponse)
async def analyze(req: AnalyzeRequest, current_user=Depends(get_current_user)):
    if not req.content.strip():
        raise HTTPException(400, "Nội dung không được để trống")

    mood, score, pos, neg = sentiment(req.content)

    return AnalyzeResponse(
        mood=mood,
        sentiment_score=float(score),
        positive_words=pos,
        negative_words=neg,
        keywords=extract_keywords(req.content),
        summary=summary(req.content),
        advice=advice_for(mood)
    )

@router.post("/suggest-prompts", response_model=PromptResponse)
async def prompts(req: PromptRequest, current_user=Depends(get_current_user)):
    base = [
        "Hôm nay điều gì làm bạn nhớ nhất?",
        "Bạn biết ơn điều gì hôm nay?",
        "Khoảnh khắc khiến bạn mỉm cười là gì?",
        "Điều gì khiến bạn mệt hoặc áp lực?",
        "Bạn muốn gửi lời nhắn nào cho bản thân ngày mai?"
    ]

    if req.mood:
        m = req.mood.lower()
        if "buồn" in m:
            base += ["Hôm nay điều gì khiến bạn buồn?", "Bạn muốn buông bỏ điều gì?"]
        if "vui" in m:
            base += ["Khoảnh khắc vui nhất hôm nay là gì?", "Bạn muốn ghi nhớ điều gì?"]

    return PromptResponse(prompts=list(dict.fromkeys(base)))

@router.post("/rewrite", response_model=RewriteResponse)
async def rewrite_text(req: RewriteRequest, current_user=Depends(get_current_user)):
    out = rewrite(req.content, req.tone)
    return RewriteResponse(
        rewritten_text=out,
        note="Đây là bản rewrite rule-based, không phải AI thật."
    )
