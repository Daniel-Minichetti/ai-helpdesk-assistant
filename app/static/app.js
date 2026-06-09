/* ── Navigation ──────────────────────────────────────────────────────────── */
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    const target = item.dataset.section;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    item.classList.add('active');
    document.getElementById(`section-${target}`).classList.add('active');
    if (target === 'templates') loadTemplates();
    if (target === 'kb') loadKBArticles();
  });
});

/* ── Helpers ─────────────────────────────────────────────────────────────── */
async function api(path, opts = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || res.statusText);
  }
  return res.json();
}

function categoryLabel(cat) {
  const map = {
    password_reset: 'Password Reset',
    software_installation: 'Software',
    network_connectivity: 'Network',
    device_troubleshooting: 'Device',
    other: 'Other',
  };
  return map[cat] || cat;
}

/* ══════════════════════════════════════════════════════════════════════════ */
/* CHAT & ISSUE ANALYSIS                                                      */
/* ══════════════════════════════════════════════════════════════════════════ */
const chatMessages = document.getElementById('chat-messages');
const chatInput    = document.getElementById('chat-input');
let chatHistory    = [];

function appendMessage(role, text) {
  const div = document.createElement('div');
  div.className = `message ${role}`;
  div.innerHTML = `<div class="message-bubble">${escapeHtml(text)}</div>`;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function escapeHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

document.getElementById('analyze-btn').addEventListener('click', async () => {
  const desc = document.getElementById('issue-desc').value.trim();
  if (!desc) return;
  const btn = document.getElementById('analyze-btn');
  btn.disabled = true; btn.textContent = 'Analyzing…';

  try {
    const result = await api('/analyze', {
      method: 'POST',
      body: {
        description: desc,
        device_type: document.getElementById('device-type').value || null,
        operating_system: document.getElementById('os-type').value || null,
      },
    });
    renderAnalysisResult(result);
  } catch (e) {
    alert('Analysis failed: ' + e.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Analyze Issue';
  }
});

function renderAnalysisResult(r) {
  const el = document.getElementById('analysis-result');
  const sevClass = `badge badge-${r.severity || 'medium'}`;
  const steps = (r.initial_steps || []).map(s => `<li>${escapeHtml(s)}</li>`).join('');
  el.innerHTML = `
    <div class="analysis-row">
      <span class="${sevClass}">${(r.severity || 'medium').toUpperCase()}</span>
      <span class="badge badge-category">${categoryLabel(r.category)}</span>
      <span style="font-size:12px;color:var(--gray-400)">~${r.estimated_resolution_time || '?'} min</span>
    </div>
    <p style="font-size:13.5px;margin-bottom:12px;color:var(--gray-800)"><strong>Summary:</strong> ${escapeHtml(r.summary || '')}</p>
    <h4>Recommended first steps:</h4>
    <ul class="analysis-steps">${steps}</ul>
    <div class="start-workflow-inline">
      <button class="btn btn-primary" id="jump-to-workflow-btn" data-workflow="${r.recommended_workflow}">
        Start guided workflow →
      </button>
    </div>`;
  el.classList.remove('hidden');

  document.getElementById('jump-to-workflow-btn').addEventListener('click', e => {
    const wf = e.currentTarget.dataset.workflow;
    navigateToWorkflow(wf);
  });
}

function navigateToWorkflow(workflowType) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelector('[data-section="workflows"]').classList.add('active');
  document.getElementById('section-workflows').classList.add('active');
  startWorkflow(workflowType);
}

// Chat
document.getElementById('chat-send-btn').addEventListener('click', sendChat);
chatInput.addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });

async function sendChat() {
  const text = chatInput.value.trim();
  if (!text) return;
  chatInput.value = '';
  appendMessage('user', text);
  chatHistory.push({ role: 'user', content: text });

  const thinkingDiv = document.createElement('div');
  thinkingDiv.className = 'message assistant';
  thinkingDiv.innerHTML = '<div class="message-bubble" style="color:var(--gray-400);font-style:italic">Thinking…</div>';
  chatMessages.appendChild(thinkingDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  try {
    const { response } = await api('/chat', {
      method: 'POST',
      body: { message: text, conversation_history: chatHistory.slice(-10) },
    });
    thinkingDiv.remove();
    appendMessage('assistant', response);
    chatHistory.push({ role: 'assistant', content: response });
  } catch (e) {
    thinkingDiv.remove();
    appendMessage('assistant', 'Sorry, I encountered an error. Please try again.');
  }
}

/* ══════════════════════════════════════════════════════════════════════════ */
/* GUIDED WORKFLOWS                                                           */
/* ══════════════════════════════════════════════════════════════════════════ */
let activeWorkflow = null;
let workflowStep   = 1;
let workflowResponses = [];
let workflowResolutionSteps = [];

const workflowLabels = {
  password_reset:        '🔐 Password Reset',
  software_installation: '💿 Software Installation',
  network_connectivity:  '🌐 Network Connectivity',
  device_troubleshooting:'🖥️ Device Troubleshooting',
};

document.querySelectorAll('.workflow-card').forEach(card => {
  card.querySelector('button').addEventListener('click', () => {
    startWorkflow(card.dataset.workflow);
  });
});

function startWorkflow(type) {
  activeWorkflow    = type;
  workflowStep      = 1;
  workflowResponses = [];
  workflowResolutionSteps = [];

  document.getElementById('workflow-picker').classList.add('hidden');
  document.getElementById('workflow-runner').classList.remove('hidden');
  document.getElementById('workflow-title-label').textContent = workflowLabels[type] || type;
  document.getElementById('workflow-step-counter').textContent = '';
  document.getElementById('workflow-context').value = '';
  document.getElementById('workflow-context-input').classList.remove('hidden');
  document.getElementById('workflow-step-panel').classList.add('hidden');
  document.getElementById('workflow-success').classList.add('hidden');
  document.getElementById('workflow-escalate').classList.add('hidden');
}

document.getElementById('workflow-start-btn').addEventListener('click', async () => {
  document.getElementById('workflow-context-input').classList.add('hidden');
  await fetchWorkflowStep();
});

document.getElementById('workflow-back-btn').addEventListener('click', () => {
  document.getElementById('workflow-runner').classList.add('hidden');
  document.getElementById('workflow-picker').classList.remove('hidden');
});

document.getElementById('workflow-restart-btn').addEventListener('click', () => {
  document.getElementById('workflow-runner').classList.add('hidden');
  document.getElementById('workflow-picker').classList.remove('hidden');
});

document.getElementById('workflow-escalate-restart-btn').addEventListener('click', () => {
  document.getElementById('workflow-runner').classList.add('hidden');
  document.getElementById('workflow-picker').classList.remove('hidden');
});

async function fetchWorkflowStep() {
  const panel   = document.getElementById('workflow-step-panel');
  const loading = document.getElementById('workflow-loading');
  panel.classList.remove('hidden');
  loading.classList.remove('hidden');
  document.getElementById('workflow-instruction').textContent = '';
  document.getElementById('workflow-question').textContent = '';
  document.getElementById('workflow-options').innerHTML = '';

  document.getElementById('workflow-step-counter').textContent = `Step ${workflowStep}`;

  try {
    const step = await api('/workflow/step', {
      method: 'POST',
      body: {
        workflow_type:   activeWorkflow,
        current_step:    workflowStep,
        user_responses:  workflowResponses,
        issue_context:   document.getElementById('workflow-context').value || null,
      },
    });
    loading.classList.add('hidden');
    renderWorkflowStep(step);
  } catch (e) {
    loading.classList.add('hidden');
    document.getElementById('workflow-instruction').textContent = 'Error fetching next step. Please try again.';
  }
}

function renderWorkflowStep(step) {
  document.getElementById('workflow-instruction').textContent = step.instruction || '';
  document.getElementById('workflow-question').textContent    = step.question    || '';

  const optionsEl = document.getElementById('workflow-options');
  optionsEl.innerHTML = '';
  (step.options || []).forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'workflow-option-btn';
    btn.textContent = opt;
    btn.addEventListener('click', () => handleWorkflowResponse(opt, step));
    optionsEl.appendChild(btn);
  });
}

function handleWorkflowResponse(response, step) {
  workflowResponses.push(response);
  workflowResolutionSteps.push(step.instruction);

  const resolved = response.toLowerCase().includes('yes') ||
                   response.toLowerCase().includes('worked') ||
                   response.toLowerCase().includes('resolved') ||
                   response.toLowerCase().includes('fixed');

  if (step.is_final && resolved) {
    showWorkflowSuccess(step.success_message || 'Issue resolved successfully!');
    return;
  }
  if (step.escalation_needed && !resolved) {
    showWorkflowEscalate();
    return;
  }

  workflowStep++;
  fetchWorkflowStep();
}

function showWorkflowSuccess(msg) {
  document.getElementById('workflow-step-panel').classList.add('hidden');
  const el = document.getElementById('workflow-success');
  document.getElementById('workflow-success-msg').textContent = msg;
  el.classList.remove('hidden');
}

function showWorkflowEscalate() {
  document.getElementById('workflow-step-panel').classList.add('hidden');
  document.getElementById('esc-ref').textContent = 'TKT-' + Math.random().toString(36).substr(2, 8).toUpperCase();
  document.getElementById('workflow-escalate').classList.remove('hidden');
}

document.getElementById('workflow-save-kb-btn').addEventListener('click', () => {
  const issueEl = document.getElementById('workflow-context');
  document.getElementById('gen-kb-issue').value   = issueEl.value || 'Issue resolved via guided workflow';
  document.getElementById('gen-kb-steps').value   = workflowResolutionSteps.join('\n');
  document.getElementById('gen-kb-category').value = activeWorkflow || 'other';

  // Navigate to KB section and open the generate modal
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelector('[data-section="kb"]').classList.add('active');
  document.getElementById('section-kb').classList.add('active');
  loadKBArticles();
  openModal('generate-kb-modal');
});

/* ══════════════════════════════════════════════════════════════════════════ */
/* TEMPLATES                                                                  */
/* ══════════════════════════════════════════════════════════════════════════ */
let allTemplates = [];

async function loadTemplates(category = '') {
  const grid = document.getElementById('templates-grid');
  grid.innerHTML = '<div class="loading">Loading templates…</div>';
  try {
    allTemplates = await api(`/templates${category ? `?category=${category}` : ''}`);
    renderTemplates(allTemplates);
  } catch (e) {
    grid.innerHTML = `<div class="empty-state"><p>Failed to load templates: ${e.message}</p></div>`;
  }
}

function renderTemplates(templates) {
  const grid = document.getElementById('templates-grid');
  if (!templates.length) {
    grid.innerHTML = '<div class="empty-state"><div class="empty-icon">📑</div><p>No templates found.</p></div>';
    return;
  }
  grid.innerHTML = templates.map(t => `
    <div class="template-card card" data-id="${t.id}">
      <div class="template-card-header">
        <h3>${escapeHtml(t.name)}</h3>
        <span class="badge badge-category">${categoryLabel(t.category)}</span>
      </div>
      <p>${escapeHtml(t.description)}</p>
      <div class="template-tags">
        ${(t.tags || []).map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}
      </div>
      <span class="template-step-count">${t.steps.length} steps</span>
      <div class="template-actions">
        <button class="btn btn-secondary view-tmpl-btn" data-id="${t.id}">View steps</button>
      </div>
    </div>`).join('');

  document.querySelectorAll('.view-tmpl-btn').forEach(btn => {
    btn.addEventListener('click', () => openTemplateModal(btn.dataset.id));
  });
}

// Filter buttons
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadTemplates(btn.dataset.category || '');
  });
});

function openTemplateModal(id) {
  const t = allTemplates.find(t => t.id === id);
  if (!t) return;
  document.getElementById('modal-template-name').textContent = t.name;
  document.getElementById('modal-template-desc').textContent = t.description;
  const stepsEl = document.getElementById('modal-template-steps');
  stepsEl.innerHTML = t.steps.map((s, i) => `
    <div class="template-step">
      <div class="step-num">${i + 1}</div>
      <div class="step-body">
        <h4>${escapeHtml(s.title || s.action || '')}</h4>
        ${s.action && s.title ? `<p class="step-action">${escapeHtml(s.action)}</p>` : ''}
        ${s.details ? `<p>${escapeHtml(s.details)}</p>` : ''}
      </div>
    </div>`).join('');
  openModal('template-modal');
}

// New template
document.getElementById('new-template-btn').addEventListener('click', () => openModal('new-template-modal'));

document.getElementById('save-template-btn').addEventListener('click', async () => {
  const name  = document.getElementById('new-tmpl-name').value.trim();
  const desc  = document.getElementById('new-tmpl-desc').value.trim();
  const steps = document.getElementById('new-tmpl-steps').value.trim().split('\n').filter(Boolean);
  if (!name || !desc || !steps.length) {
    alert('Please fill in name, description, and at least one step.');
    return;
  }
  const tags = document.getElementById('new-tmpl-tags').value
    .split(',').map(t => t.trim()).filter(Boolean);

  try {
    await api('/templates', {
      method: 'POST',
      body: {
        name,
        category: document.getElementById('new-tmpl-category').value,
        description: desc,
        tags,
        steps: steps.map((s, i) => ({ order: i + 1, title: s, action: s, details: '' })),
      },
    });
    closeModal('new-template-modal');
    loadTemplates();
  } catch (e) {
    alert('Failed to save template: ' + e.message);
  }
});

/* ══════════════════════════════════════════════════════════════════════════ */
/* KNOWLEDGE BASE                                                             */
/* ══════════════════════════════════════════════════════════════════════════ */
async function loadKBArticles(search = '') {
  const list = document.getElementById('kb-articles-list');
  list.innerHTML = '<div class="loading">Loading articles…</div>';
  try {
    const articles = await api(`/kb${search ? `?search=${encodeURIComponent(search)}` : ''}`);
    renderKBArticles(articles);
  } catch (e) {
    list.innerHTML = `<div class="empty-state"><p>Failed to load articles: ${e.message}</p></div>`;
  }
}

function renderKBArticles(articles) {
  const list = document.getElementById('kb-articles-list');
  if (!articles.length) {
    list.innerHTML = `<div class="empty-state">
      <div class="empty-icon">📚</div>
      <p>No articles yet. Generate your first KB article from a resolved ticket.</p>
    </div>`;
    return;
  }
  list.innerHTML = articles.map(a => `
    <div class="kb-article-card card">
      <div class="kb-article-meta">
        <h3>${escapeHtml(a.title)}</h3>
        <p>
          <span class="badge badge-category">${categoryLabel(a.category)}</span>
          &nbsp;${a.tags.slice(0, 3).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
          &nbsp;${a.created_at ? new Date(a.created_at).toLocaleDateString() : ''}
        </p>
      </div>
      <div class="kb-article-actions">
        <button class="btn btn-secondary view-kb-btn" data-id="${a.id}">View</button>
        <button class="btn btn-ghost delete-kb-btn" data-id="${a.id}">Delete</button>
      </div>
    </div>`).join('');

  document.querySelectorAll('.view-kb-btn').forEach(btn => {
    btn.addEventListener('click', () => openKBArticle(btn.dataset.id));
  });
  document.querySelectorAll('.delete-kb-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this article?')) return;
      await api(`/kb/${btn.dataset.id}`, { method: 'DELETE' });
      loadKBArticles();
    });
  });
}

async function openKBArticle(id) {
  try {
    const { article, content } = await api(`/kb/${id}`);
    document.getElementById('kb-modal-title').textContent = article.title;
    const body = document.getElementById('kb-modal-body');
    body.innerHTML = renderKBContent(content);
    openModal('kb-modal');
  } catch (e) {
    alert('Failed to load article: ' + e.message);
  }
}

function renderKBContent(c) {
  const section = (title, content) => content
    ? `<div class="kb-section"><h4>${title}</h4>${content}</div>` : '';

  const ul = arr => arr && arr.length
    ? `<ul>${arr.map(i => `<li>${escapeHtml(String(i))}</li>`).join('')}</ul>` : '';
  const ol = arr => arr && arr.length
    ? `<ol>${arr.map(i => `<li>${escapeHtml(String(i))}</li>`).join('')}</ol>` : '';
  const p  = str => str ? `<p>${escapeHtml(String(str))}</p>` : '';

  return [
    section('Summary',       p(c.summary)),
    section('Symptoms',      ul(c.symptoms)),
    section('Prerequisites', ul(c.prerequisites)),
    section('Resolution Steps', ol(c.steps)),
    section('Verification', p(c.verification)),
    section('Prevention',   p(c.prevention)),
    section('Related Issues', ul(c.related_issues)),
  ].join('');
}

document.getElementById('kb-search-btn').addEventListener('click', () => {
  loadKBArticles(document.getElementById('kb-search').value.trim());
});
document.getElementById('kb-search').addEventListener('keydown', e => {
  if (e.key === 'Enter') loadKBArticles(document.getElementById('kb-search').value.trim());
});

// Generate KB article
document.getElementById('generate-kb-btn').addEventListener('click', () => openModal('generate-kb-modal'));

document.getElementById('gen-kb-submit-btn').addEventListener('click', async () => {
  const issue = document.getElementById('gen-kb-issue').value.trim();
  const steps = document.getElementById('gen-kb-steps').value.trim().split('\n').filter(Boolean);
  if (!issue || !steps.length) {
    alert('Please provide an issue description and at least one resolution step.');
    return;
  }
  const tags = document.getElementById('gen-kb-tags').value
    .split(',').map(t => t.trim()).filter(Boolean);
  const loading = document.getElementById('gen-kb-loading');
  const btn     = document.getElementById('gen-kb-submit-btn');

  btn.disabled = true;
  loading.classList.remove('hidden');

  try {
    await api('/kb/generate', {
      method: 'POST',
      body: {
        issue_description: issue,
        resolution_steps: steps,
        category: document.getElementById('gen-kb-category').value,
        tags,
      },
    });
    closeModal('generate-kb-modal');
    loadKBArticles();
  } catch (e) {
    alert('Failed to generate article: ' + e.message);
  } finally {
    btn.disabled = false;
    loading.classList.add('hidden');
  }
});

/* ══════════════════════════════════════════════════════════════════════════ */
/* MODAL HELPERS                                                              */
/* ══════════════════════════════════════════════════════════════════════════ */
function openModal(id)  { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// Generic close wiring
[
  ['template-modal',      '.modal-close-btn'],
  ['new-template-modal',  '.new-template-close-btn'],
  ['kb-modal',            '.kb-modal-close-btn'],
  ['generate-kb-modal',   '.generate-kb-close-btn'],
].forEach(([modalId, btnSel]) => {
  document.querySelectorAll(`#${modalId} ${btnSel}`).forEach(btn => {
    btn.addEventListener('click', () => closeModal(modalId));
  });
  document.querySelector(`#${modalId} .modal-backdrop`)?.addEventListener('click', () => closeModal(modalId));
});
