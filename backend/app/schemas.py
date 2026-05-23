from pydantic import BaseModel, Field

MIN_COLUMNS = 1
MAX_COLUMNS = 20
MAX_CARDS = 500
MAX_BOARD_NAME_LEN = 200
MAX_BOARDS_PER_USER = 20

PRIORITY_VALUES = {"none", "low", "medium", "high"}


VALID_LABELS = {"bug", "feature", "design", "docs", "backend", "frontend", "urgent"}


class Card(BaseModel):
    id: str = Field(max_length=100)
    title: str = Field(max_length=500)
    details: str = Field(max_length=5000)
    priority: str = "none"
    due_date: str | None = None
    assignee: str | None = None
    labels: list[str] = Field(default_factory=list)


class Column(BaseModel):
    id: str = Field(max_length=100)
    title: str = Field(max_length=200)
    cardIds: list[str] = Field(default_factory=list)


class BoardData(BaseModel):
    columns: list[Column]
    cards: dict[str, Card]


class BoardMeta(BaseModel):
    id: int
    name: str
    created_at: str
    card_count: int = 0
    role: str = "owner"


class BoardMember(BaseModel):
    username: str
    role: str


class AddMemberRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)


class CreateBoardRequest(BaseModel):
    name: str = Field(min_length=1, max_length=MAX_BOARD_NAME_LEN)


class RenameBoardRequest(BaseModel):
    name: str = Field(min_length=1, max_length=MAX_BOARD_NAME_LEN)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100, pattern=r"^[a-zA-Z0-9_\-\.]+$")
    password: str = Field(min_length=8, max_length=200)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=200)


class CreateColumnRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class RenameColumnRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class Comment(BaseModel):
    id: int
    card_id: str
    board_id: int
    username: str
    content: str
    created_at: str


class CreateCommentRequest(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class ActivityEntry(BaseModel):
    id: int
    board_id: int
    username: str
    action: str
    target_type: str | None = None
    target_id: str | None = None
    target_name: str | None = None
    extra: dict | None = None
    created_at: str
