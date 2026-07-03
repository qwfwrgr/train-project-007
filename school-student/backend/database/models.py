from datetime import datetime
from typing import Optional
from pydantic import BaseModel

class OperationLogCreate(BaseModel):
    action_type: str
    content: str
    result: Optional[str] = None

class OperationLog(OperationLogCreate):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

class MemoCreate(BaseModel):
    title: str
    content: str
    is_important: bool = False

class MemoUpdate(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    is_important: Optional[bool] = None

class Memo(BaseModel):
    id: int
    title: Optional[str] = None
    content: Optional[str] = None
    is_important: bool = False
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

class NotifHistoryCreate(BaseModel):
    campus_notif_id: int
    title: str
    content: str
    notif_type: str

class NotifHistory(BaseModel):
    id: int
    campus_notif_id: Optional[int] = None
    title: Optional[str] = None
    content: Optional[str] = None
    notif_type: Optional[str] = None
    is_read: bool = False
    received_at: datetime
    class Config:
        from_attributes = True
