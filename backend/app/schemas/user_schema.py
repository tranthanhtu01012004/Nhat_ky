# backend/app/schemas/user_schema.py
from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    bio: str | None = None
    avatar_url: str | None = None
    role: str = "user"          # 👈 thêm field role để frontend biết


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
