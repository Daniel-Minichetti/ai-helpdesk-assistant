import json
import os
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from app.models.schemas import Template

TEMPLATES_DIR = "data/templates"


def _load_file(filepath: str) -> List[Template]:
    with open(filepath) as f:
        data = json.load(f)
    if isinstance(data, list):
        return [Template(**item) for item in data]
    return [Template(**data)]


def get_all_templates() -> List[Template]:
    templates: List[Template] = []
    for filename in os.listdir(TEMPLATES_DIR):
        if filename.endswith(".json"):
            try:
                templates.extend(_load_file(os.path.join(TEMPLATES_DIR, filename)))
            except Exception:
                pass
    return templates


def get_template_by_id(template_id: str) -> Optional[Template]:
    for t in get_all_templates():
        if t.id == template_id:
            return t
    return None


def get_templates_by_category(category: str) -> List[Template]:
    return [t for t in get_all_templates() if t.category.lower() == category.lower()]


def create_template(template: Template) -> Template:
    template.id = str(uuid.uuid4())
    template.created_at = datetime.now(timezone.utc).isoformat()
    filepath = os.path.join(TEMPLATES_DIR, f"{template.id}.json")
    with open(filepath, "w") as f:
        json.dump(template.model_dump(), f, indent=2)
    return template


def delete_template(template_id: str) -> bool:
    for filename in os.listdir(TEMPLATES_DIR):
        if not filename.endswith(".json"):
            continue
        filepath = os.path.join(TEMPLATES_DIR, filename)
        try:
            with open(filepath) as f:
                data = json.load(f)
            entries = data if isinstance(data, list) else [data]
            if any(e.get("id") == template_id for e in entries):
                # Only delete if the file is a single-entry user-created file
                if isinstance(data, dict) and data.get("id") == template_id:
                    os.remove(filepath)
                    return True
        except Exception:
            pass
    return False
