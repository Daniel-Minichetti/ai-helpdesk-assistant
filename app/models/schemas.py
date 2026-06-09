from pydantic import BaseModel
from typing import Optional, List, Dict, Any


class IssueAnalysisRequest(BaseModel):
    description: str
    user_name: Optional[str] = None
    device_type: Optional[str] = None
    operating_system: Optional[str] = None


class WorkflowStepRequest(BaseModel):
    workflow_type: str
    current_step: int
    user_responses: List[str] = []
    issue_context: Optional[str] = None


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str
    conversation_history: List[ChatMessage] = []
    workflow_context: Optional[str] = None


class Template(BaseModel):
    id: Optional[str] = None
    name: str
    category: str
    description: str
    steps: List[Dict[str, Any]]
    tags: List[str] = []
    created_at: Optional[str] = None


class KBArticleRequest(BaseModel):
    issue_description: str
    resolution_steps: List[str]
    category: str
    tags: List[str] = []


class KBArticle(BaseModel):
    id: Optional[str] = None
    title: str
    category: str
    content: str
    tags: List[str] = []
    created_at: Optional[str] = None
