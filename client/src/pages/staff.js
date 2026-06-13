import { api, openModal, closeModal, showToast, downloadCSV, emptyState } from '../main.js';
import { fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 20, sort: 'full_name', order: 'asc', full_name: '' };

function debounce(fn, ms = 350) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export async function renderStaff(container) {
  container.innerHTML = `
    <div class="filter-bar" style="flex-wrap:wrap;gap:8px">
      <input class="form-input" style="width:220px" id="fName" placeholder="Пошук за іменем..." value="${esc(state.full_name)}">
      <select class="form-select" style="width:170px" id="fSort">
        <option value="full_name_asc" ${state.sort==='full_name'&&state.order==='asc'?'selected':''}>Ім'я А→Я</option>
        <option value="hire_date_desc" ${state.sort==='hire_date'&&state.order==='desc'?'selected':''}>За датою найму</option>
        <option value="salary_desc" ${state.sort==='salary'&&state.order==='desc'?'selected':''}>Зарплата ↓</option>
      </select>
      <button class="btn btn-outline" id="btnExport">⤓ CSV</button>
      <button class="btn btn-outline" id="btnAdd">+ Додати співробітника</button>
    </div>
    <div id="staffContent"></div>
    <div id="staffPagination" class="pagination"></div>
  `;

  const applyFilters = () => {
    state.full_name = container.querySelector('#fName').value;
    const sortVal = container.querySelector('#fSort').value;
    const i = sortVal.lastIndexOf('_');
    state.sort = sortVal.slice(0, i);
    state.order = sortVal.slice(i + 1) || 'asc';
    state.page = 1;
    loadStaff(container);
  };
  container.querySelector('#fName').oninput = debounce(applyFilters);
  container.querySelector('#fSort').onchange = applyFilters;
  container.querySelector('#btnAdd').onclick = () => showStaffForm(null, container);
  container.querySelector('#btnExport').onclick = async () => {
    try {
      const data = await api(`/staff?limit=1000&sort=${state.sort}&order=${state.order}${state.full_name ? '&full_name=' + encodeURIComponent(state.full_name) : ''}`);
      const rows = (data.data || []).map(s => ({
        staff_id: s.staff_id, full_name: s.full_name, position: s.position,
        hire_date: s.hire_date ? s.hire_date.split('T')[0] : '', salary: s.salary ?? '',
      }));
      downloadCSV(rows, 'staff.csv');
    } catch (e) { showToast(e.message, true); }
  };

  loadStaff(container);
}

async function loadStaff(container) {
  const tc = container.querySelector('#staffContent');
  tc.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit, sort: state.sort, order: state.order });
    if (state.full_name) q.set('full_name', state.full_name);
    const data = await api(`/staff?${q}`);

    if (!data.data.length) {
      tc.innerHTML = emptyState({
        icon: '🧑‍💼',
        title: state.full_name ? 'Співробітників не знайдено' : 'Список персоналу порожній',
        hint: state.full_name ? 'Спробуйте інший запит пошуку.' : 'Додайте першого співробітника клубу.',
        actionLabel: state.full_name ? '' : '+ Додати співробітника',
        actionId: 'emptyAddStaff',
      });
      const b = tc.querySelector('#emptyAddStaff');
      if (b) b.onclick = () => showStaffForm(null, container);
    } else {
      tc.innerHTML = `<div class="table-wrapper"><table>
        <thead><tr>
          <th>Ім'я</th><th>Посада</th><th>Команди</th><th>Тренер</th><th>Дата найму</th><th>Зарплата</th>
        </tr></thead>
        <tbody>
          ${data.data.map(s => {
            const assignments = s.team_staff_assignments || [];
            const teamNames = assignments.map(a => esc(a.teams?.name || '#' + a.team_id)).join(', ') || '—';
            const coachBadge = s.coach_profiles
              ? `<span class="badge badge-blue" title="${esc(s.coach_profiles.specialization || '')}">тренер</span>`
              : '—';
            return `<tr data-id="${s.staff_id}" style="cursor:pointer">
              <td style="font-weight:600">${esc(s.full_name)}</td>
              <td>${esc(s.position)}</td>
              <td style="font-size:12px">${teamNames}</td>
              <td>${coachBadge}</td>
              <td>${fmtDate(s.hire_date)}</td>
              <td>${s.salary != null ? '$' + Number(s.salary).toLocaleString() : '—'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table></div>`;
      tc.querySelectorAll('tr[data-id]').forEach(row => {
        row.onclick = () => showStaffDetail(row.dataset.id, container);
      });
    }

    renderPagination(container.querySelector('#staffPagination'), data.total, data.page, state.limit, (p) => {
      state.page = p;
      loadStaff(container);
    });
  } catch (err) {
    tc.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

async function showStaffDetail(id, container) {
  try {
    const s = await api(`/staff/${id}`);
    const cp = s.coach_profiles || null;
    const assignments = s.team_staff_assignments || [];
    openModal(`
      <div class="modal-title">&#128100; ${esc(s.full_name)}</div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:13px;margin-bottom:16px">
        <span style="color:var(--text-muted)">Посада:</span><span>${esc(s.position)}</span>
        <span style="color:var(--text-muted)">Дата найму:</span><span>${fmtDate(s.hire_date)}</span>
        <span style="color:var(--text-muted)">Зарплата:</span><span>${s.salary != null ? '$' + Number(s.salary).toLocaleString() + '/міс' : '—'}</span>
        ${cp ? `<span style="color:var(--text-muted)">Спеціалізація:</span><span>${esc(cp.specialization || '—')}</span>
        <span style="color:var(--text-muted)">Досвід:</span><span>${cp.experience_years ?? '—'} р.</span>` : ''}
      </div>
      ${assignments.length ? `
        <div class="section-title" style="font-size:11px;margin-bottom:8px">КОМАНДИ</div>
        <div class="table-wrapper" style="margin-bottom:14px"><table>
          <thead><tr><th>Команда</th><th>Роль</th><th>З</th><th>По</th></tr></thead>
          <tbody>
            ${assignments.map(a => `<tr>
              <td>${esc(a.teams?.name || '#' + a.team_id)}</td>
              <td>${esc(a.role || '—')}</td>
              <td>${fmtDate(a.start_date)}</td>
              <td>${a.end_date ? fmtDate(a.end_date) : '<span style="color:var(--accent)">активний</span>'}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>` : ''}
      <div style="display:flex;gap:8px">
        <button class="btn btn-outline btn-sm" id="modalEdit">Редагувати</button>
        <button class="btn btn-danger btn-sm" id="modalDelete">Видалити</button>
      </div>
    `);
    document.getElementById('modalEdit').onclick = () => { closeModal(); showStaffForm(s, container); };
    document.getElementById('modalDelete').onclick = async () => {
      if (!confirm(`Видалити співробітника ${s.full_name}?`)) return;
      try {
        await api(`/staff/${id}`, { method: 'DELETE' });
        closeModal(); showToast('Співробітника видалено'); loadStaff(container);
      } catch (e) { showToast(e.message, true); }
    };
  } catch (err) { showToast(err.message, true); }
}

function showStaffForm(staff, container) {
  const isEdit = !!staff;
  openModal(`
    <div class="modal-title">${isEdit ? 'Редагувати співробітника' : 'Новий співробітник'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-group">
      <label class="form-label">Повне ім'я *</label>
      <input class="form-input" id="fsName" value="${esc(staff?.full_name||'')}">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Посада *</label>
        <input class="form-input" id="fsPosition" value="${esc(staff?.position||'')}" placeholder="напр. head_coach, analyst">
      </div>
      <div class="form-group">
        <label class="form-label">Зарплата ($/міс)</label>
        <input class="form-input" type="number" id="fsSalary" min="0" value="${staff?.salary??''}">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Дата найму *</label>
      <input class="form-input" type="date" id="fsHire" value="${staff?.hire_date ? staff.hire_date.split('T')[0] : ''}">
    </div>
    <div style="display:flex;gap:8px;margin-top:4px">
      <button class="btn btn-primary" id="btnSave">${isEdit ? 'Зберегти' : 'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);
  document.getElementById('btnSave').onclick = async () => {
    const salary = document.getElementById('fsSalary').value;
    const body = {
      full_name: document.getElementById('fsName').value.trim(),
      position: document.getElementById('fsPosition').value.trim(),
      hire_date: document.getElementById('fsHire').value ? new Date(document.getElementById('fsHire').value).toISOString() : undefined,
      ...(salary ? { salary: Number(salary) } : {}),
    };
    const errEl = document.getElementById('formError');
    try {
      if (isEdit) {
        await api(`/staff/${staff.staff_id}`, { method: 'PATCH', body });
        showToast('Співробітника оновлено');
      } else {
        await api('/staff', { method: 'POST', body });
        showToast('Співробітника створено');
      }
      closeModal(); loadStaff(container);
    } catch (e) { errEl.textContent = e.message; errEl.style.display = 'block'; }
  };
}

function renderPagination(el, total, page, limit, onPage) {
  const pages = Math.ceil(total / limit);
  if (pages <= 1) { el.innerHTML = ''; return; }
  let html = `<button class="page-btn" ${page<=1?'disabled':''} data-p="${page-1}">&#8592;</button>`;
  for (let i = 1; i <= pages; i++) {
    if (pages > 7 && Math.abs(i - page) > 2 && i !== 1 && i !== pages) {
      if (i === 2 || i === pages - 1) html += `<span style="color:var(--text-muted);padding:0 4px">…</span>`;
      continue;
    }
    html += `<button class="page-btn ${i===page?'active':''}" data-p="${i}">${i}</button>`;
  }
  html += `<button class="page-btn" ${page>=pages?'disabled':''} data-p="${page+1}">&#8594;</button>`;
  el.innerHTML = html + `<span style="color:var(--text-muted);font-size:12px;margin-left:8px">${total} записів</span>`;
  el.querySelectorAll('.page-btn:not([disabled])').forEach(btn => {
    btn.onclick = () => onPage(Number(btn.dataset.p));
  });
}
