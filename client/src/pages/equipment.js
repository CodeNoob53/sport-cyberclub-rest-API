import { api, openModal, closeModal, showToast, emptyState } from '../main.js';
import { fmtDate, esc } from './dashboard.js';

let teamMap = {};

const STATUSES = [
  { key: 'active',          label: '🟢 Робоче',    accent: 'var(--accent)' },
  { key: 'repair',          label: '🟡 У ремонті', accent: 'var(--gold)' },
  { key: 'decommissioned',  label: '🔴 Списано',   accent: 'var(--danger)' },
];
const TYPES = ['pc', 'monitor', 'headset', 'keyboard', 'mouse', 'other'];

export async function renderEquipment(container) {
  let teams = [];
  try { teams = (await api('/teams?limit=100')).data || []; } catch (_) {}
  teamMap = Object.fromEntries(teams.map(t => [t.team_id, t.name]));

  container.innerHTML = `
    <div class="filter-bar" style="flex-wrap:wrap;gap:8px">
      <select class="form-select" style="width:170px" id="fTeam">
        <option value="">Всі команди</option>
        ${teams.map(t => `<option value="${t.team_id}">${esc(t.name)}</option>`).join('')}
      </select>
      <select class="form-select" style="width:150px" id="fType">
        <option value="">Всі типи</option>
        ${TYPES.map(t => `<option value="${t}">${t}</option>`).join('')}
      </select>
      <button class="btn btn-outline" id="btnAdd">+ Додати обладнання</button>
    </div>
    <div id="equipContent"></div>
  `;

  const state = { team_id: '', type: '' };
  const reload = () => {
    state.team_id = container.querySelector('#fTeam').value;
    state.type = container.querySelector('#fType').value;
    loadEquipment(container, state, teams);
  };
  container.querySelector('#fTeam').onchange = reload;
  container.querySelector('#fType').onchange = reload;
  container.querySelector('#btnAdd').onclick = () => showEquipForm(null, teams, container, state);

  loadEquipment(container, state, teams);
}

async function loadEquipment(container, state, teams) {
  const ec = container.querySelector('#equipContent');
  ec.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ limit: 200, sort: 'name', order: 'asc' });
    if (state.team_id) q.set('team_id', state.team_id);
    if (state.type) q.set('type', state.type);
    const data = await api(`/equipment?${q}`);
    const items = data.data || [];

    if (!items.length) {
      ec.innerHTML = emptyState({
        icon: '🖥️',
        title: 'Немає обладнання',
        hint: 'Додайте перший пристрій до інвентарю клубу.',
        actionLabel: '+ Додати обладнання',
        actionId: 'emptyAddEquip',
      });
      const b = ec.querySelector('#emptyAddEquip');
      if (b) b.onclick = () => showEquipForm(null, teams, container, state);
      return;
    }

    ec.innerHTML = `<div class="board">
      ${STATUSES.map(s => {
        const col = items.filter(i => i.status === s.key);
        return `<div class="board-col">
          <div class="board-col-head" style="color:${s.accent}">
            <span>${s.label}</span><span class="board-col-count">${col.length}</span>
          </div>
          ${col.map(i => `
            <div class="board-card" data-id="${i.equip_id}">
              <div class="board-card-title">${esc(i.name)}</div>
              <div class="board-card-meta">${esc(i.type)}${i.brand ? ' · ' + esc(i.brand) : ''}</div>
              <div class="board-card-meta">${i.team_id ? esc(teamMap[i.team_id] || 'Команда #' + i.team_id) : 'Без команди'}</div>
            </div>`).join('') || '<div style="font-size:12px;color:var(--text-muted);padding:4px 2px">Порожньо</div>'}
        </div>`;
      }).join('')}
    </div>`;

    ec.querySelectorAll('.board-card').forEach(card => {
      const item = items.find(i => String(i.equip_id) === card.dataset.id);
      card.onclick = () => showEquipForm(item, teams, container, state);
    });
  } catch (err) {
    ec.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

function showEquipForm(item, teams, container, state) {
  const isEdit = !!item;
  openModal(`
    <div class="modal-title">${isEdit ? 'Обладнання: ' + esc(item.name) : 'Нове обладнання'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-group">
      <label class="form-label">Назва *</label>
      <input class="form-input" id="feName" value="${esc(item?.name||'')}">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Тип *</label>
        <select class="form-select" id="feType">
          ${TYPES.map(t => `<option value="${t}" ${item?.type===t?'selected':''}>${t}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Бренд</label>
        <input class="form-input" id="feBrand" value="${esc(item?.brand||'')}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Команда</label>
        <select class="form-select" id="feTeam">
          <option value="">— без команди —</option>
          ${teams.map(t => `<option value="${t.team_id}" ${item?.team_id===t.team_id?'selected':''}>${esc(t.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Статус</label>
        <select class="form-select" id="feStatus">
          ${STATUSES.map(s => `<option value="${s.key}" ${(item?.status||'active')===s.key?'selected':''}>${s.label}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Дата придбання</label>
      <input class="form-input" type="date" id="feDate" value="${item?.purchase_date ? item.purchase_date.split('T')[0] : ''}">
    </div>
    <div style="display:flex;gap:8px;margin-top:4px">
      <button class="btn btn-primary" id="btnSave">${isEdit ? 'Зберегти' : 'Створити'}</button>
      ${isEdit ? '<button class="btn btn-danger" id="btnDelete">Видалити</button>' : ''}
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);

  document.getElementById('btnSave').onclick = async () => {
    const errEl = document.getElementById('formError');
    const teamVal = document.getElementById('feTeam').value;
    const dateVal = document.getElementById('feDate').value;
    const body = {
      name: document.getElementById('feName').value.trim(),
      type: document.getElementById('feType').value,
      brand: document.getElementById('feBrand').value.trim() || undefined,
      status: document.getElementById('feStatus').value,
      ...(teamVal ? { team_id: Number(teamVal) } : { team_id: null }),
      ...(dateVal ? { purchase_date: new Date(dateVal).toISOString() } : {}),
    };
    try {
      if (isEdit) {
        await api(`/equipment/${item.equip_id}`, { method: 'PATCH', body });
        showToast('Обладнання оновлено');
      } else {
        await api('/equipment', { method: 'POST', body });
        showToast('Обладнання додано');
      }
      closeModal(); loadEquipment(container, state, teams);
    } catch (e) { errEl.textContent = e.message; errEl.style.display = 'block'; }
  };

  if (isEdit) {
    document.getElementById('btnDelete').onclick = async () => {
      if (!confirm(`Видалити "${item.name}"?`)) return;
      try {
        await api(`/equipment/${item.equip_id}`, { method: 'DELETE' });
        showToast('Обладнання видалено');
        closeModal(); loadEquipment(container, state, teams);
      } catch (e) { showToast(e.message, true); }
    };
  }
}
