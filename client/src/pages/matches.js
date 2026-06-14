import { api, openModal, closeModal, showToast, datePreset, DATE_PRESETS } from '../main.js';
import { statusBadge, fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 20, status: '', tournament_id: '', datePreset: '' };

function debounce(fn, ms = 350) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export async function renderMatches(container) {
  let tournaments = [];
  try { tournaments = (await api('/tournaments?limit=100&sort=start_date&order=desc')).data || []; } catch (_) {}

  container.innerHTML = `
    <div class="filter-bar">
      <select class="form-select" style="width:240px" id="fTour">
        <option value="">Всі турніри</option>
        ${tournaments.map(t => `<option value="${t.tournament_id}" ${String(state.tournament_id)===String(t.tournament_id)?'selected':''}>${esc(t.name)}</option>`).join('')}
      </select>
      <select class="form-select" style="width:140px" id="fStatus">
        <option value="">Всі статуси</option>
        <option value="scheduled" ${state.status==='scheduled'?'selected':''}>Заплановано</option>
        <option value="completed" ${state.status==='completed'?'selected':''}>Завершено</option>
        <option value="cancelled" ${state.status==='cancelled'?'selected':''}>Скасовано</option>
      </select>
      <select class="form-select" style="width:170px" id="fDate">
        ${DATE_PRESETS.map(([v,l]) => `<option value="${v}" ${state.datePreset===v?'selected':''}>${l}</option>`).join('')}
      </select>
      <button class="btn btn-outline" id="btnAdd">+ Додати матч</button>
    </div>
    <div id="matchesContent"></div>
    <div id="matchesPagination" class="pagination"></div>
  `;

  // Живі фільтри
  const applyFilters = () => {
    state.tournament_id = container.querySelector('#fTour').value;
    state.status = container.querySelector('#fStatus').value;
    state.datePreset = container.querySelector('#fDate').value;
    state.page = 1;
    loadMatches(container);
  };
  container.querySelector('#fTour').onchange = applyFilters;
  container.querySelector('#fStatus').onchange = applyFilters;
  container.querySelector('#fDate').onchange = applyFilters;
  container.querySelector('#btnAdd').onclick = () => showMatchForm(null, container);

  loadMatches(container);
}

async function loadMatches(container) {
  const mc = container.querySelector('#matchesContent');
  mc.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit });
    if (state.tournament_id) q.set('tournament_id', state.tournament_id);
    if (state.status) q.set('status', state.status);
    if (state.datePreset) {
      const { from, to } = datePreset(state.datePreset);
      if (from) q.set('date_from', from);
      if (to) q.set('date_to', to);
    }
    const data = await api(`/matches?${q}`);

    if (!data.data.length) {
      mc.innerHTML = '<div class="empty">Матчів не знайдено</div>';
    } else {
      mc.innerHTML = `
        <div class="table-wrapper"><table>
          <thead><tr><th>ID</th><th>Турнір</th><th>Стадія</th><th>Best of</th><th>Дата</th><th>Статус</th><th>Дії</th></tr></thead>
          <tbody>
            ${data.data.map(m => `
              <tr>
                <td>#${m.match_id}</td>
                <td>${esc(m.tournaments?.name || 'Турнір #' + m.tournament_id)}</td>
                <td>${esc(m.stage)}</td>
                <td>BO${m.best_of}</td>
                <td>${fmtDate(m.match_date)}</td>
                <td>${statusBadge(m.status)}</td>
                <td>
                  <button class="btn btn-xs btn-outline" data-action="view" data-id="${m.match_id}">Деталі</button>
                  <button class="btn btn-xs btn-outline" data-action="edit" data-m='${esc(JSON.stringify({ match_id: m.match_id, tournament_id: m.tournament_id, stage: m.stage, match_date: m.match_date, best_of: m.best_of, status: m.status }))}'>&#9998;</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;

      mc.querySelectorAll('[data-action="view"]').forEach(btn => {
        btn.onclick = () => showMatchDetail(btn.dataset.id);
      });
      mc.querySelectorAll('[data-action="edit"]').forEach(btn => {
        btn.onclick = () => showMatchForm(JSON.parse(btn.dataset.m), container);
      });
    }

    renderPagination(container.querySelector('#matchesPagination'), data.total, data.page, state.limit, p => {
      state.page = p; loadMatches(container);
    });
  } catch (err) {
    mc.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

async function showMatchDetail(id) {
  try {
    const d = await api(`/matches/${id}/details`);
    const { match, sides, maps, playerStats } = d;

    // Підсумковий рядок «Команда А 2 : 1 Команда Б»
    const scoreline = sides.length === 2
      ? `<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin:10px 0 16px;font-size:17px;font-weight:700;color:var(--text-heading)">
           <span>${esc(sides[0].team)}</span>
           <span style="color:var(--accent);font-size:22px">${sides[0].score} : ${sides[1].score}</span>
           <span>${esc(sides[1].team)}</span>
         </div>`
      : '';

    // Статистика гравців, згрупована по картах
    const statsByMap = {};
    (playerStats || []).forEach(s => {
      (statsByMap[s.map_order] = statsByMap[s.map_order] || []).push(s);
    });

    openModal(`
      <div class="modal-title">Матч #${id} — ${esc(match.tournament)}</div>
      ${scoreline}
      <div style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:13px;margin-bottom:16px">
        <span style="color:var(--text-muted)">Стадія:</span><span>${esc(match.stage)}</span>
        <span style="color:var(--text-muted)">Best of:</span><span>BO${match.best_of}</span>
        <span style="color:var(--text-muted)">Дата:</span><span>${fmtDate(match.match_date)}</span>
        <span style="color:var(--text-muted)">Статус:</span><span>${statusBadge(match.status)}</span>
      </div>

      <div class="section-title">Сторони</div>
      <div class="table-wrapper" style="margin-bottom:14px"><table>
        <thead><tr><th>Команда</th><th>Рахунок (карти)</th><th>Результат</th></tr></thead>
        <tbody>${sides.map(t=>`<tr><td>${esc(t.team)}</td><td>${t.score}</td><td>${t.result?statusBadge(t.result):'—'}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">—</td></tr>'}</tbody>
      </table></div>

      <div class="section-title">Карти</div>
      <div class="table-wrapper" style="margin-bottom:14px"><table>
        <thead><tr><th>№</th><th>Карта</th><th>Рахунок</th><th>Переможець</th></tr></thead>
        <tbody>${maps.map(m=>`<tr><td>${m.map_order}</td><td>${esc(m.map_name)}</td><td>${m.score_a} : ${m.score_b}</td><td>${esc(m.winner||'—')}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">—</td></tr>'}</tbody>
      </table></div>

      ${Object.keys(statsByMap).length ? `
        <div class="section-title">Статистика гравців по картах</div>
        ${Object.entries(statsByMap).map(([order, rows]) => `
          <div style="font-size:11px;color:var(--text-muted);margin:8px 0 4px">Карта ${order} — ${esc(maps.find(m=>String(m.map_order)===String(order))?.map_name||'')}</div>
          <div class="table-wrapper" style="margin-bottom:8px"><table>
            <thead><tr><th>Гравець</th><th>Команда</th><th>K</th><th>D</th><th>A</th><th>Рейтинг</th></tr></thead>
            <tbody>${rows.map(s=>`<tr><td>${esc(s.nickname)}</td><td>${esc(s.team)}</td><td>${s.kills}</td><td>${s.deaths}</td><td>${s.assists}</td><td style="color:var(--accent)">${s.rating!=null?Number(s.rating).toFixed(2):'—'}</td></tr>`).join('')}</tbody>
          </table></div>`).join('')}` : ''}
    `);
  } catch (e) { showToast(e.message, true); }
}

async function showMatchForm(match, container) {
  const isEdit = !!match;
  let tournaments = [];
  try { tournaments = (await api('/tournaments?limit=100&sort=start_date&order=desc')).data || []; } catch (_) {}

  openModal(`
    <div class="modal-title">${isEdit ? `Редагувати матч #${match.match_id}` : 'Новий матч'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-group">
      <label class="form-label">Турнір *</label>
      <select class="form-select" id="fmTour" ${isEdit?'disabled':''}>
        <option value="">— оберіть —</option>
        ${tournaments.map(t => `<option value="${t.tournament_id}" ${match?.tournament_id===t.tournament_id?'selected':''}>${esc(t.name)}</option>`).join('')}
      </select>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Стадія *</label>
        <input class="form-input" id="fmStage" value="${esc(match?.stage||'')}" placeholder="напр. Semi-Final">
      </div>
      <div class="form-group">
        <label class="form-label">Best of</label>
        <select class="form-select" id="fmBo">
          ${[1,3,5].map(n=>`<option value="${n}" ${(match?.best_of||3)===n?'selected':''}>BO${n}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Дата та час *</label>
        <input class="form-input" type="datetime-local" id="fmDate" value="${match?.match_date ? match.match_date.slice(0,16) : ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Статус</label>
        <select class="form-select" id="fmStatus">
          ${[['scheduled','Заплановано'],['completed','Завершено'],['cancelled','Скасовано']].map(([v,l])=>`<option value="${v}" ${(match?.status||'scheduled')===v?'selected':''}>${l}</option>`).join('')}
        </select>
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-primary" id="btnSave">${isEdit?'Зберегти':'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
    ${!isEdit ? `<div style="font-size:11px;color:var(--text-muted);margin-top:10px">Після створення матчу сторони (команди-учасники) додаються через API <code>/api/match-teams</code>; допуск перевіряють тригери БД.</div>` : ''}
  `);

  document.getElementById('btnSave').onclick = async () => {
    const errEl = document.getElementById('formError');
    const body = {
      stage: document.getElementById('fmStage').value.trim(),
      best_of: Number(document.getElementById('fmBo').value),
      match_date: document.getElementById('fmDate').value ? new Date(document.getElementById('fmDate').value).toISOString() : undefined,
      status: document.getElementById('fmStatus').value,
    };
    if (!isEdit) body.tournament_id = Number(document.getElementById('fmTour').value);
    try {
      if (isEdit) {
        await api(`/matches/${match.match_id}`, { method: 'PATCH', body });
        showToast('Матч оновлено');
      } else {
        await api('/matches', { method: 'POST', body });
        showToast('Матч створено');
      }
      closeModal(); loadMatches(container);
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
