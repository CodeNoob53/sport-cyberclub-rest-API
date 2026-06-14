import { api, openModal, closeModal, showToast, getUrlParams } from '../main.js';
import { statusBadge, fmtDate, esc } from './dashboard.js';

const FORMAT_LABEL = { single_elim:'Single Elimination', double_elim:'Double Elimination', round_robin:'Round Robin', swiss:'Swiss System' };
const FORMAT_OPTIONS = Object.entries(FORMAT_LABEL).map(([v,l])=>`<option value="${v}">${l}</option>`).join('');

let state = { page: 1, limit: 15, name: '' };

export async function renderTournaments(container) {
  const urlp = getUrlParams();
  if (urlp.name) state.name = urlp.name;
  container.innerHTML = `
    <div class="filter-bar">
      <input class="form-input" style="width:220px" id="fName" placeholder="Пошук за назвою..." value="${esc(state.name)}">
      <button class="btn btn-primary" id="btnSearch">Пошук</button>
      <button class="btn btn-outline" id="btnAdd">+ Додати турнір</button>
      <button class="btn btn-outline" id="btnResult">Додати результат</button>
    </div>
    <div id="tourContent"></div>
    <div id="tourPagination" class="pagination"></div>
  `;

  // Живий пошук без кнопки
  let searchTimer;
  container.querySelector('#fName').oninput = (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.name = e.target.value;
      state.page = 1;
      loadTournaments(container);
    }, 350);
  };
  container.querySelector('#btnSearch').onclick = () => {
    state.name = container.querySelector('#fName').value;
    state.page = 1;
    loadTournaments(container);
  };
  container.querySelector('#btnAdd').onclick = () => showTournamentForm(null, container);
  container.querySelector('#btnResult').onclick = () => showResultForm(container);
  loadTournaments(container);
}

async function loadTournaments(container) {
  const tc = container.querySelector('#tourContent');
  tc.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit });
    if (state.name) q.set('name', state.name);
    const data = await api(`/tournaments?${q}`);

    if (!data.data.length) {
      tc.innerHTML = '<div class="empty">Турнірів не знайдено</div>';
    } else {
      tc.innerHTML = `
        <div class="table-wrapper"><table>
          <thead><tr><th>ID</th><th>Назва</th><th>Дисципліна</th><th>Формат</th><th>Prize Pool</th><th>Організатор</th><th>Дати</th><th>Дії</th></tr></thead>
          <tbody>
            ${data.data.map(t => `
              <tr>
                <td>#${t.tournament_id}</td>
                <td style="font-weight:600;color:var(--text-heading)">${esc(t.name)}</td>
                <td>${esc(t.disciplines?.name||t.discipline_id)}</td>
                <td><span class="badge badge-blue">${FORMAT_LABEL[t.format] || t.format}</span></td>
                <td style="color:var(--gold)">$${Number(t.prize_pool||0).toLocaleString()}</td>
                <td>${esc(t.organizer||'—')}</td>
                <td>${fmtDate(t.start_date)} — ${fmtDate(t.end_date)}</td>
                <td>
                  <button class="btn btn-xs btn-outline" data-action="edit" data-id="${t.tournament_id}" data-t='${JSON.stringify({...t,disciplines:undefined})}'>&#9998;</button>
                  <button class="btn btn-xs btn-danger" data-action="delete" data-id="${t.tournament_id}" data-name="${esc(t.name)}">&#10005;</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;

      tc.querySelectorAll('[data-action]').forEach(btn => {
        const { action, id, name } = btn.dataset;
        btn.onclick = async () => {
          if (action === 'edit') showTournamentForm(JSON.parse(btn.dataset.t), container);
          else if (action === 'delete') {
            if (!confirm(`Видалити турнір "${name}"?`)) return;
            try { await api(`/tournaments/${id}`, { method: 'DELETE' }); showToast('Видалено'); loadTournaments(container); }
            catch (e) { showToast(e.message, true); }
          }
        };
      });
    }

    renderPagination(container.querySelector('#tourPagination'), data.total, data.page, state.limit, p => {
      state.page = p; loadTournaments(container);
    });
  } catch (err) {
    tc.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

async function showTournamentForm(t, container) {
  const isEdit = !!t;
  let disciplines = [];
  try { disciplines = (await api('/disciplines?limit=100')).data || []; } catch (_) {}

  openModal(`
    <div class="modal-title">${isEdit ? 'Редагувати турнір' : 'Новий турнір'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-group">
      <label class="form-label">Назва *</label>
      <input class="form-input" id="fTName" value="${esc(t?.name||'')}">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Дисципліна *</label>
        <select class="form-select" id="fDisc">
          <option value="">— оберіть —</option>
          ${disciplines.map(d=>`<option value="${d.discipline_id}" ${t?.discipline_id===d.discipline_id?'selected':''}>${esc(d.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Формат</label>
        <select class="form-select" id="fFormat">
          ${Object.entries(FORMAT_LABEL).map(([v,l])=>`<option value="${v}" ${t?.format===v?'selected':''}>${l}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Початок *</label>
        <input class="form-input" type="date" id="fStart" value="${t?.start_date?t.start_date.split('T')[0]:''}">
      </div>
      <div class="form-group">
        <label class="form-label">Кінець *</label>
        <input class="form-input" type="date" id="fEnd" value="${t?.end_date?t.end_date.split('T')[0]:''}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Prize Pool ($)</label>
        <input class="form-input" type="number" id="fPrize" value="${t?.prize_pool||'0'}">
      </div>
      <div class="form-group">
        <label class="form-label">Організатор</label>
        <input class="form-input" id="fOrg" value="${esc(t?.organizer||'')}">
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-primary" id="btnSave">${isEdit?'Зберегти':'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);

  document.getElementById('btnSave').onclick = async () => {
    const body = {
      name: document.getElementById('fTName').value.trim(),
      discipline_id: Number(document.getElementById('fDisc').value),
      format: document.getElementById('fFormat').value,
      start_date: document.getElementById('fStart').value,
      end_date: document.getElementById('fEnd').value,
      prize_pool: Number(document.getElementById('fPrize').value)||0,
      organizer: document.getElementById('fOrg').value.trim()||undefined,
    };
    const errEl = document.getElementById('formError');
    try {
      if (isEdit) { await api(`/tournaments/${t.tournament_id}`, { method: 'PATCH', body }); showToast('Оновлено'); }
      else { await api('/tournaments', { method: 'POST', body }); showToast('Створено'); }
      closeModal(); loadTournaments(container);
    } catch (e) { errEl.textContent = e.message; errEl.style.display = 'block'; }
  };
}

async function showResultForm(container) {
  let tournaments = [];
  try { tournaments = (await api('/tournaments?limit=100&sort=start_date&order=desc')).data || []; } catch (_) {}

  openModal(`
    <div class="modal-title">Додати результат турніру</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-group">
      <label class="form-label">Турнір *</label>
      <select class="form-select" id="fResTour">
        <option value="">— оберіть турнір —</option>
        ${tournaments.map(t=>`<option value="${t.tournament_id}">${esc(t.name)}</option>`).join('')}
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">Команда-учасник *</label>
      <select class="form-select" id="fPart" disabled>
        <option value="">— спершу оберіть турнір —</option>
      </select>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Місце *</label>
        <input class="form-input" type="number" id="fPlace" min="1">
      </div>
      <div class="form-group">
        <label class="form-label">Приз ($)</label>
        <input class="form-input" type="number" id="fPrize" min="0" value="0">
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-primary" id="btnSave">Додати</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);
  // Каскад: турнір → його учасники (назви команд)
  document.getElementById('fResTour').onchange = async (e) => {
    const sel = document.getElementById('fPart');
    sel.disabled = true;
    sel.innerHTML = '<option value="">завантаження…</option>';
    if (!e.target.value) { sel.innerHTML = '<option value="">— спершу оберіть турнір —</option>'; return; }
    try {
      const parts = (await api(`/tournament-participants?tournament_id=${e.target.value}&limit=100`)).data || [];
      sel.innerHTML = parts.length
        ? parts.map(p=>`<option value="${p.participant_id}">${esc(p.teams?.name || 'Team #' + p.team_id)}${p.seed?` (посів ${p.seed})`:''}</option>`).join('')
        : '<option value="">— немає зареєстрованих учасників —</option>';
      sel.disabled = !parts.length;
    } catch (err) {
      sel.innerHTML = '<option value="">помилка завантаження</option>';
    }
  };

  document.getElementById('btnSave').onclick = async () => {
    const body = {
      participant_id: Number(document.getElementById('fPart').value),
      final_place: Number(document.getElementById('fPlace').value),
      prize_earned: Number(document.getElementById('fPrize').value)||0,
    };
    const errEl = document.getElementById('formError');
    try {
      await api('/tournaments/results', { method: 'POST', body });
      showToast('Результат додано'); closeModal();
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
