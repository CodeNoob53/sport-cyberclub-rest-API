import { api, openModal, closeModal, showToast, emptyState } from '../main.js';
import { fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 20, team_id: '' };
let teamMap = {};
let staffMap = {};

function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export async function renderTrainings(container) {
  let teams = [], staff = [];
  try {
    [teams, staff] = await Promise.all([
      api('/teams?limit=100').then(r => r.data || []),
      api('/staff?limit=100').then(r => r.data || []),
    ]);
  } catch (_) {}
  teamMap = Object.fromEntries(teams.map(t => [t.team_id, t.name]));
  staffMap = Object.fromEntries(staff.map(s => [s.staff_id, s.full_name]));

  container.innerHTML = `
    <div class="filter-bar" style="flex-wrap:wrap;gap:8px">
      <select class="form-select" style="width:200px" id="fTeam">
        <option value="">Всі команди</option>
        ${teams.map(t => `<option value="${t.team_id}" ${String(state.team_id)===String(t.team_id)?'selected':''}>${esc(t.name)}</option>`).join('')}
      </select>
      <button class="btn btn-outline" id="btnAdd">+ Запланувати тренування</button>
    </div>
    <div id="trainContent"></div>
    <div id="trainPagination" class="pagination"></div>
  `;

  container.querySelector('#fTeam').onchange = () => {
    state.team_id = container.querySelector('#fTeam').value;
    state.page = 1;
    loadTrainings(container);
  };
  container.querySelector('#btnAdd').onclick = () => showTrainingForm(teams, staff, container);

  loadTrainings(container);
}

async function loadTrainings(container) {
  const tc = container.querySelector('#trainContent');
  tc.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit });
    if (state.team_id) q.set('team_id', state.team_id);
    const data = await api(`/trainings?${q}`);

    if (!data.data.length) {
      tc.innerHTML = emptyState({
        icon: '🗓️',
        title: state.team_id ? 'Немає тренувань для команди' : 'Розклад тренувань порожній',
        hint: 'Заплануйте перше тренування, щоб почати вести розклад.',
        actionLabel: '+ Запланувати тренування',
        actionId: 'emptyAddTrain',
      });
      const b = tc.querySelector('#emptyAddTrain');
      if (b) b.onclick = () => container.querySelector('#btnAdd').click();
    } else {
      tc.innerHTML = `<div class="table-wrapper"><table>
        <thead><tr><th>Дата та час</th><th>Команда</th><th>Тренер</th><th>Тривалість</th><th>Фокус</th><th>Дії</th></tr></thead>
        <tbody>
          ${data.data.map(s => `
            <tr>
              <td>${fmtDateTime(s.session_date)}</td>
              <td>${esc(teamMap[s.team_id] || 'Команда #' + s.team_id)}</td>
              <td>${esc(staffMap[s.staff_id] || 'Тренер #' + s.staff_id)}</td>
              <td>${s.duration_minutes} хв</td>
              <td>${esc(s.focus || '—')}</td>
              <td><button class="btn btn-xs btn-outline" data-att="${s.session_id}">Присутність</button></td>
            </tr>`).join('')}
        </tbody>
      </table></div>`;
      tc.querySelectorAll('[data-att]').forEach(btn => {
        btn.onclick = () => showAttendance(btn.dataset.att, container);
      });
    }

    renderPagination(container.querySelector('#trainPagination'), data.total, data.page, state.limit, (p) => {
      state.page = p; loadTrainings(container);
    });
  } catch (err) {
    tc.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

// Присутність на сесії з масовими діями (#6 bulk-чекбокси)
async function showAttendance(sessionId, container) {
  try {
    const rows = await api(`/trainings/${sessionId}/attendance`);
    if (!rows.length) {
      openModal(`<div class="modal-title">Присутність</div>${emptyState({ icon: '👥', title: 'Немає гравців у ростері', hint: 'На дату цього тренування в команди немає активного складу.' })}`);
      return;
    }

    openModal(`
      <div class="modal-title">Присутність — сесія #${sessionId}</div>
      <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" data-bulk="present">✓ Усі присутні</button>
        <button class="btn btn-outline btn-sm" data-bulk="absent">✗ Усі відсутні</button>
        <button class="btn btn-outline btn-sm" data-bulk="excused">~ Усі з причини</button>
      </div>
      <div class="table-wrapper" style="margin-bottom:14px"><table>
        <thead><tr><th>Гравець</th><th style="text-align:center">Присутній</th><th style="text-align:center">Відсутній</th><th style="text-align:center">З причини</th></tr></thead>
        <tbody>
          ${rows.map(r => `
            <tr data-pid="${r.player_id}">
              <td><div style="font-weight:600">${esc(r.nickname)}</div><div style="font-size:11px;color:var(--text-muted)">${esc(r.full_name)}</div></td>
              ${['present','absent','excused'].map(st => `
                <td style="text-align:center">
                  <input type="radio" name="att_${r.player_id}" value="${st}" ${r.status===st || (!r.status && st==='present') ? 'checked' : ''} style="accent-color:var(--accent);width:16px;height:16px;cursor:pointer">
                </td>`).join('')}
            </tr>`).join('')}
        </tbody>
      </table></div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary" id="btnSaveAtt">Зберегти</button>
        <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
      </div>
    `);

    // Масові дії: проставити всім один статус
    document.querySelectorAll('[data-bulk]').forEach(btn => {
      btn.onclick = () => {
        const st = btn.dataset.bulk;
        document.querySelectorAll(`input[type="radio"][value="${st}"]`).forEach(r => { r.checked = true; });
      };
    });

    document.getElementById('btnSaveAtt').onclick = async () => {
      const records = rows.map(r => ({
        player_id: r.player_id,
        status: document.querySelector(`input[name="att_${r.player_id}"]:checked`)?.value || 'present',
      }));
      try {
        await api(`/trainings/${sessionId}/attendance`, { method: 'PUT', body: { records } });
        showToast('Присутність збережено');
        closeModal();
      } catch (e) { showToast(e.message, true); }
    };
  } catch (err) { showToast(err.message, true); }
}

async function showTrainingForm(teams, staff, container) {
  openModal(`
    <div class="modal-title">Запланувати тренування</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Команда *</label>
        <select class="form-select" id="ftTeam">
          <option value="">— оберіть —</option>
          ${teams.map(t => `<option value="${t.team_id}">${esc(t.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Тренер *</label>
        <select class="form-select" id="ftStaff">
          <option value="">— оберіть —</option>
          ${staff.map(s => `<option value="${s.staff_id}">${esc(s.full_name)} (${esc(s.position)})</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Дата та час *</label>
        <input class="form-input" type="datetime-local" id="ftDate">
      </div>
      <div class="form-group">
        <label class="form-label">Тривалість (хв) *</label>
        <input class="form-input" type="number" id="ftDur" min="1" value="120">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Фокус</label>
      <input class="form-input" id="ftFocus" placeholder="напр. тактика, стрільба">
    </div>
    <div class="form-group">
      <label class="form-label">Нотатки</label>
      <textarea class="form-textarea" id="ftNotes"></textarea>
    </div>
    <div style="display:flex;gap:8px;margin-top:4px">
      <button class="btn btn-primary" id="btnSave">Запланувати</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
    <div style="font-size:11px;color:var(--text-muted);margin-top:10px">Тренер має бути призначений до цієї команди на дату сесії — перевіряє процедура pr_schedule_training.</div>
  `);

  document.getElementById('btnSave').onclick = async () => {
    const errEl = document.getElementById('formError');
    const dateVal = document.getElementById('ftDate').value;
    const body = {
      team_id: Number(document.getElementById('ftTeam').value),
      staff_id: Number(document.getElementById('ftStaff').value),
      session_date: dateVal ? new Date(dateVal).toISOString() : undefined,
      duration_minutes: Number(document.getElementById('ftDur').value),
      focus: document.getElementById('ftFocus').value.trim() || undefined,
      notes: document.getElementById('ftNotes').value.trim() || undefined,
    };
    try {
      await api('/trainings', { method: 'POST', body });
      showToast('Тренування заплановано');
      closeModal(); loadTrainings(container);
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
