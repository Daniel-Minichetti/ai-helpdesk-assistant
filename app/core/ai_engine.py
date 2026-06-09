import json
import os
from typing import List, Dict, Any, Optional

import anthropic
from dotenv import load_dotenv

load_dotenv()

client = anthropic.Anthropic(api_key=os.environ.get("ANTHROPIC_API_KEY"))
MODEL = "claude-sonnet-4-6"

SYSTEM_PROMPT = """You are an expert IT help desk assistant. Your role is to:
1. Analyze technical issues reported by users and categorize them accurately
2. Provide clear, numbered, step-by-step troubleshooting guidance
3. Generate comprehensive knowledge base documentation from resolved tickets
4. Always communicate in plain language that non-technical users can follow

Be concise, professional, and empathetic. When you cannot resolve an issue, recommend escalation clearly."""


def analyze_issue(
    description: str,
    device_type: Optional[str] = None,
    os_type: Optional[str] = None,
) -> Dict[str, Any]:
    context = f"Issue: {description}"
    if device_type:
        context += f"\nDevice type: {device_type}"
    if os_type:
        context += f"\nOperating system: {os_type}"

    prompt = f"""Analyze this IT support issue and respond with ONLY a valid JSON object (no markdown fences).

{context}

Required JSON fields:
- category: one of ["password_reset", "software_installation", "network_connectivity", "device_troubleshooting", "other"]
- severity: one of ["low", "medium", "high", "critical"]
- summary: one-sentence description of the issue
- recommended_workflow: same value as category
- initial_steps: array of 3-5 immediate troubleshooting steps the user should try
- estimated_resolution_time: integer, estimated minutes to resolve"""

    message = client.messages.create(
        model=MODEL,
        max_tokens=1024,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": prompt}],
    )

    raw = message.content[0].text.strip()
    # Strip accidental markdown fences
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {
            "category": "other",
            "severity": "medium",
            "summary": description[:120],
            "recommended_workflow": "device_troubleshooting",
            "initial_steps": [
                "Restart the affected device or application",
                "Check for pending system updates",
                "Verify you have the required permissions",
                "Contact IT support if the issue persists",
            ],
            "estimated_resolution_time": 30,
        }


def get_workflow_step(
    workflow_type: str,
    step_number: int,
    user_responses: List[str],
    issue_context: Optional[str] = None,
) -> Dict[str, Any]:
    workflow_labels = {
        "password_reset": "password reset",
        "software_installation": "software installation troubleshooting",
        "network_connectivity": "network connectivity troubleshooting",
        "device_troubleshooting": "device hardware/software troubleshooting",
    }
    label = workflow_labels.get(workflow_type, "general IT troubleshooting")

    responses_block = ""
    if user_responses:
        lines = [f"  Step {i + 1}: {r}" for i, r in enumerate(user_responses)]
        responses_block = "User responses so far:\n" + "\n".join(lines)

    prompt = f"""You are guiding a user through a {label} workflow.
Step number: {step_number}
{f"Original issue: {issue_context}" if issue_context else ""}
{responses_block}

Generate the next workflow step as ONLY a valid JSON object (no markdown fences) with these fields:
- step_number: integer matching {step_number}
- instruction: clear, actionable instruction for the user (2-4 sentences max)
- question: a short follow-up question to check progress
- options: array of 2-4 response strings the user can choose from
- is_final: boolean — true only if this step could fully resolve the issue
- success_message: message to display on resolution (only when is_final is true, else empty string)
- escalation_needed: boolean — true if the issue requires human support agent involvement"""

    message = client.messages.create(
        model=MODEL,
        max_tokens=768,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": prompt}],
    )

    raw = message.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {
            "step_number": step_number,
            "instruction": "Please contact your IT support team for further assistance with this issue.",
            "question": "Would you like to escalate this to a live support agent?",
            "options": ["Yes, escalate now", "No, let me try something else"],
            "is_final": True,
            "success_message": "",
            "escalation_needed": True,
        }


def chat(
    message: str,
    history: List[Dict[str, str]],
    workflow_context: Optional[str] = None,
) -> str:
    messages = [{"role": h["role"], "content": h["content"]} for h in history]
    messages.append({"role": "user", "content": message})

    system = SYSTEM_PROMPT
    if workflow_context:
        system += f"\n\nActive workflow context: {workflow_context}"

    response = client.messages.create(
        model=MODEL,
        max_tokens=1024,
        system=system,
        messages=messages,
    )
    return response.content[0].text


def generate_kb_article(
    issue_description: str,
    resolution_steps: List[str],
    category: str,
    tags: Optional[List[str]] = None,
) -> Dict[str, Any]:
    if tags is None:
        tags = []

    steps_text = "\n".join(f"{i + 1}. {s}" for i, s in enumerate(resolution_steps))

    prompt = f"""Generate a knowledge base article for this resolved IT issue. Respond with ONLY a valid JSON object (no markdown fences).

Issue: {issue_description}
Category: {category}
Resolution steps applied:
{steps_text}
Tags provided: {tags}

Required JSON fields:
- title: clear, searchable article title (under 80 chars)
- summary: 2-3 sentence overview of the issue and resolution
- symptoms: array of observable symptoms/indicators
- prerequisites: array of prerequisites before attempting resolution
- steps: array of detailed resolution step strings
- verification: string — how to confirm the issue is resolved
- prevention: string — tips to prevent recurrence
- related_issues: array of related issue type strings
- tags: array of relevant tags (must include the provided tags)"""

    message = client.messages.create(
        model=MODEL,
        max_tokens=2048,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": prompt}],
    )

    raw = message.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {
            "title": f"Resolving: {issue_description[:60]}",
            "summary": issue_description,
            "symptoms": [],
            "prerequisites": [],
            "steps": resolution_steps,
            "verification": "Confirm the issue no longer occurs after following the steps.",
            "prevention": "Keep systems and software up to date.",
            "related_issues": [],
            "tags": tags,
        }
