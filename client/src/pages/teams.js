import { api, openModal, closeModal, showToast } from '../main.js';
import { statusBadge, fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 12, name: '', status: '' };

function teamInitials(name) {
  return (name || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

export async function renderTeams(container) {
  container.innerHTML = `
    <div class="filter-bar">
      <input class="form-input" style="width:200px" id="fName" placeholder="Пошук за назвою..." value="${esc(state.name)}">
      <select class="form-select" style="width:140px" id="fStatus">
        <option value="">Всі статуси</option>
        <option value="active" ${state.status==='active'?'selected':''}>Active</option>
        <option value="inactive" ${state.status==='inactive'?'selected':''}>Inactive</option>
        <option value="disbanded" ${state.status==='disbanded'?'selected':''}>Disbanded</option>
      </select>
      <button class="btn btn-primary" id="btnSearch">Пошук</button>
      <button class="btn btn-outline" id="btnAdd">+ Додати команду</button>
    </div>
    <div id="teamsContent"></div>
    <div id="teamsPagination" class="pagination"></div>
  `;

  container.querySelector('#btnSearch').onclick = () => {
    state.name = container.querySelector('#fName').value;
    state.status = container.querySelector('#fStatus').value;
    state.page = 1;
    loadTeams(container);
  };

  container.querySelector('#btnAdd').onclick = () => showTeamForm(null, container);
  loadTeams(container);
}

async function loadTeams(container) {
  const tc = container.querySelector('#teamsContent');
  tc.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit });
    if (state.name) q.set('name', state.name);
    if (state.status) q.set('status', state.status);
    const data = await api(`/teams?${q}`);

    if (!data.data.length) {
      tc.innerHTML = '<div class="empty">Команд не знайдено</div>';
    } else {
      tc.innerHTML = `<div class="card-grid">
        ${data.data.map(t => `
          <div class="team-card" data-id="${t.team_id}">
            <div class="team-card-header">
              <div class="team-avatar">${teamInitials(t.name)}</div>
              <div class="team-card-info">
                <div class="team-name">${esc(t.name)}</div>
                <div class="team-org">${esc(t.organizations?.name || 'Org #' + t.organization_id)}</div>
              </div>
            </div>
            <div class="team-card-meta">
              <span class="badge badge-blue">${esc(t.disciplines?.name || 'Disc #' + t.discipline_id)}</span>
              <span class="badge badge-gray">${t.team_type}</span>
              ${statusBadge(t.status)}
            </div>
            <div class="team-card-actions">
              <button class="btn btn-outline btn-xs" data-action="roster" data-id="${t.team_id}">Склад</button>
              <button class="btn btn-outline btn-xs" data-action="stats" data-id="${t.team_id}">Стат.</button>
              <button class="btn btn-xs btn-outline" data-action="edit" data-team='${JSON.stringify({...t,disciplines:undefined,organizations:undefined})}'>&#9998;</button>
              <button class="btn btn-xs btn-danger" data-action="delete" data-id="${t.team_id}" data-name="${esc(t.name)}">&#10005;</button>
            </div>
          </div>`).join('')}
      </div>`;

      tc.querySelectorAll('[data-action]').forEach(btn => {
        btn.onclick = e => { e.stopPropagation(); handleTeamAction(btn, container); };
      });
    }

    renderPagination(container.querySelector('#teamsPagination'), data.total, data.page, state.limit, p => {
      state.page = p; loadTeams(container);
    });
  } catch (err) {
    tc.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

async function handleTeamAction(btn, container) {
  const { action, id, name } = btn.dataset;
  if (action === 'roster') {
    try {
      const rows = await api(`/teams/${id}/roster`);
      openModal(`
        <div class="modal-title">Склад команди #${id}</div>
        <div class="table-wrapper"><table>
          <thead><tr><th>Нік</th><th>Ім'я</th><th>Роль</th><th>Статус</th></tr></thead>
          <tbody>${(rows||[]).map(r => `<tr><td>${esc(r.nickname||r.player_nick||r.nick||'—')}</td><td>${esc(r.full_name||'—')}</td><td>${esc(r.role||'—')}</td><td>${statusBadge(r.roster_status||r.status||'—')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Порожньо</td></tr>'}</tbody>
        </table></div>`);
    } catch (e) { showToast(e.message, true); }
  } else if (action === 'stats') {
    try {
      const data = await api(`/teams/${id}/stats`);
      const s = data || {};
      openModal(`
        <div class="modal-title">Статистика команди #${id}</div>
        <div class="stats-grid">
          <div class="stat-tile"><div class="value">${s.team_name ?? '—'}</div><div class="label">Назва</div></div>
          <div class="stat-tile"><div class="value">${s.wins ?? '—'}</div><div class="label">Перемоги</div></div>
          <div class="stat-tile"><div class="value">${s.losses ?? '—'}</div><div class="label">Поразки</div></div>
          <div class="stat-tile"><div class="value">${s.draws ?? '—'}</div><div class="label">Нічиї</div></div>
        </div>`);
    } catch (e) { showToast(e.message, true); }
  } else if (action === 'edit') {
    showTeamForm(JSON.parse(btn.dataset.team), container);
  } else if (action === 'delete') {
    if (!confirm(`Видалити команду "${name}"?`)) return;
    try {
      await api(`/teams/${id}`, { method: 'DELETE' });
      showToast('Команду видалено'); loadTeams(container);
    } catch (e) { showToast(e.message, true); }
  }
}

function showTeamForm(team, container) {
  const isEdit = !!team;
  openModal(`
    <div class="modal-title">${isEdit ? 'Редагувати команду' : 'Нова команда'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Назва *</label>
        <input class="form-input" id="fName" value="${esc(team?.name||'')}">
      </div>
      <div class="form-group">
        <label class="form-label">Organization ID *</label>
        <input class="form-input" type="number" id="fOrg" value="${team?.organization_id||''}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Discipline ID *</label>
        <input class="form-input" type="number" id="fDisc" value="${team?.discipline_id||''}">
      </div>
      <div class="form-group">
        <label class="form-label">Тип</label>
        <select class="form-select" id="fType">
          ${['main','academy','youth','female','opponent'].map(v=>`<option value="${v}" ${team?.team_type===v?'selected':''}>${v}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Дата заснування</label>
        <input class="form-input" type="date" id="fFounded" value="${team?.founded_date ? team.founded_date.split('T')[0] : ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Статус</label>
        <select class="form-select" id="fStatus">
          ${['active','inactive','disbanded'].map(v=>`<option value="${v}" ${team?.status===v?'selected':''}>${v}</option>`).join('')}
        </select>
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-primary" id="btnSave">${isEdit?'Зберегти':'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);

  document.getElementById('btnSave').onclick = async () => {
    const body = {
      name: document.getElementById('fName').value.trim(),
      organization_id: Number(document.getElementById('fOrg').value),
      discipline_id: Number(document.getElementById('fDisc').value),
      team_type: document.getElementById('fType').value,
      status: document.getElementById('fStatus').value,
      founded_date: document.getElementById('fFounded').value || undefined,
    };
    const errEl = document.getElementById('formError');
    try {
      if (isEdit) {
        await api(`/teams/${team.team_id}`, { method: 'PATCH', body });
        showToast('Команду оновлено');
      } else {
        await api('/teams', { method: 'POST', body });
        showToast('Команду створено');
      }
      closeModal(); loadTeams(container);
    } catch (e) { errEl.textContent = e.message; errEl.style.display = 'block'; }
  };
}

function renderPagination(el, total, page, limit, onPage) {
  const pages = Math.ceil(total / limit);
  if (pages <= 1) { el.innerHTML = ''; return; }
  let html = `<button class="page-btn" ${page<=1?'disabled':''} data-p="${page-1}">&#8592;</button>`;
  for (let i = 1; i <= pages; i++) {
    html += `<button class="page-btn ${i===page?'active':''}" data-p="${i}">${i}</button>`;
  }
  html += `<button class="page-btn" ${page>=pages?'disabled':''} data-p="${page+1}">&#8594;</button>`;
  el.innerHTML = html + `<span style="color:var(--text-muted);font-size:12px;margin-left:8px">${total} записів</span>`;
  el.querySelectorAll('.page-btn:not([disabled])').forEach(btn => btn.onclick = () => onPage(Number(btn.dataset.p)));
}
