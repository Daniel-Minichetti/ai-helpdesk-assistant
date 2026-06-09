import json
import os
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from app.models.schemas import KBArticle

KB_DIR = "data/knowledge_base"


def _ensure_dir() -> None:
    os.makedirs(KB_DIR, exist_ok=True)


def get_all_articles() -> List[KBArticle]:
    _ensure_dir()
    articles: List[KBArticle] = []
    for filename in os.listdir(KB_DIR):
        if filename.endswith(".json"):
            try:
                with open(os.path.join(KB_DIR, filename)) as f:
                    articles.append(KBArticle(**json.load(f)))
            except Exception:
                pass
    return sorted(articles, key=lambda a: a.created_at or "", reverse=True)


def get_article_by_id(article_id: str) -> Optional[KBArticle]:
    _ensure_dir()
    filepath = os.path.join(KB_DIR, f"{article_id}.json")
    if os.path.exists(filepath):
        with open(filepath) as f:
            return KBArticle(**json.load(f))
    return None


def save_article(article_data: dict, category: str, tags: Optional[List[str]] = None) -> KBArticle:
    _ensure_dir()
    if tags is None:
        tags = []

    article = KBArticle(
        id=str(uuid.uuid4()),
        title=article_data.get("title", "Untitled Article"),
        category=category,
        content=json.dumps(article_data),
        tags=article_data.get("tags", tags),
        created_at=datetime.now(timezone.utc).isoformat(),
    )

    with open(os.path.join(KB_DIR, f"{article.id}.json"), "w") as f:
        json.dump(article.model_dump(), f, indent=2)

    return article


def search_articles(query: str) -> List[KBArticle]:
    q = query.lower()
    return [
        a for a in get_all_articles()
        if q in a.title.lower()
        or q in a.category.lower()
        or any(q in tag.lower() for tag in a.tags)
    ]


def delete_article(article_id: str) -> bool:
    filepath = os.path.join(KB_DIR, f"{article_id}.json")
    if os.path.exists(filepath):
        os.remove(filepath)
        return True
    return False
