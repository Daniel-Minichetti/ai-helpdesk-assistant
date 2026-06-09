import json

from fastapi import APIRouter, HTTPException

from app.core import ai_engine, knowledge_base, templates as tmpl_store
from app.models.schemas import (
    ChatRequest,
    IssueAnalysisRequest,
    KBArticleRequest,
    Template,
    WorkflowStepRequest,
)

router = APIRouter()


# ── Issue analysis ────────────────────────────────────────────────────────────

@router.post("/analyze")
async def analyze_issue(request: IssueAnalysisRequest):
    return ai_engine.analyze_issue(
        description=request.description,
        device_type=request.device_type,
        os_type=request.operating_system,
    )


# ── Guided workflows ──────────────────────────────────────────────────────────

@router.post("/workflow/step")
async def get_workflow_step(request: WorkflowStepRequest):
    return ai_engine.get_workflow_step(
        workflow_type=request.workflow_type,
        step_number=request.current_step,
        user_responses=request.user_responses,
        issue_context=request.issue_context,
    )


# ── General chat ──────────────────────────────────────────────────────────────

@router.post("/chat")
async def chat(request: ChatRequest):
    response = ai_engine.chat(
        message=request.message,
        history=[m.model_dump() for m in request.conversation_history],
        workflow_context=request.workflow_context,
    )
    return {"response": response}


# ── Templates ─────────────────────────────────────────────────────────────────

@router.get("/templates")
async def list_templates(category: str = None):
    if category:
        return tmpl_store.get_templates_by_category(category)
    return tmpl_store.get_all_templates()


@router.get("/templates/{template_id}")
async def get_template(template_id: str):
    t = tmpl_store.get_template_by_id(template_id)
    if not t:
        raise HTTPException(status_code=404, detail="Template not found")
    return t


@router.post("/templates", status_code=201)
async def create_template(template: Template):
    return tmpl_store.create_template(template)


@router.delete("/templates/{template_id}")
async def delete_template(template_id: str):
    if not tmpl_store.delete_template(template_id):
        raise HTTPException(status_code=404, detail="Template not found")
    return {"message": "Template deleted"}


# ── Knowledge base ────────────────────────────────────────────────────────────

@router.post("/kb/generate", status_code=201)
async def generate_kb_article(request: KBArticleRequest):
    article_data = ai_engine.generate_kb_article(
        issue_description=request.issue_description,
        resolution_steps=request.resolution_steps,
        category=request.category,
        tags=request.tags,
    )
    article = knowledge_base.save_article(article_data, request.category, request.tags)
    return {"article": article, "content": article_data}


@router.get("/kb")
async def list_kb_articles(search: str = None):
    if search:
        return knowledge_base.search_articles(search)
    return knowledge_base.get_all_articles()


@router.get("/kb/{article_id}")
async def get_kb_article(article_id: str):
    article = knowledge_base.get_article_by_id(article_id)
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    try:
        content = json.loads(article.content)
    except Exception:
        content = {}
    return {"article": article, "content": content}


@router.delete("/kb/{article_id}")
async def delete_kb_article(article_id: str):
    if not knowledge_base.delete_article(article_id):
        raise HTTPException(status_code=404, detail="Article not found")
    return {"message": "Article deleted"}
