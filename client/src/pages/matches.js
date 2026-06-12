import { api, openModal, showToast } from '../main.js';
import { statusBadge, fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 20, status: '', tournament_id: '' };

export async function renderMatches(container) {
  container.innerHTML = `
    <div class="filter-bar">
      <input class="form-input" style="width:160px" id="fTour" type="number" placeholder="Tournament ID..." value="${state.tournament_id}">
      <select class="form-select" style="width:140px" id="fStatus">
        <option value="">Всі статуси</option>
        <option value="scheduled">Scheduled</option>
        <option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option>
      </select>
      <button class="btn btn-primary" id="btnSearch">Пошук</button>
    </div>
    <div id="matchesContent"></div>
    <div id="matchesPagination" class="pagination"></div>
  `;

  container.querySelector('#btnSearch').onclick = () => {
    state.tournament_id = container.querySelector('#fTour').value;
    state.status = container.querySelector('#fStatus').value;
    state.page = 1;
    loadMatches(container);
  };
  loadMatches(container);
}

async function loadMatches(container) {
  const mc = container.querySelector('#matchesContent');
  mc.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit });
    if (state.tournament_id) q.set('tournament_id', state.tournament_id);
    if (state.status) q.set('status', state.status);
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
                <td>${m.tournament_id}</td>
                <td>${esc(m.stage)}</td>
                <td>BO${m.best_of}</td>
                <td>${fmtDate(m.match_date)}</td>
                <td>${statusBadge(m.status)}</td>
                <td>
                  <button class="btn btn-xs btn-outline" data-action="view" data-id="${m.match_id}">Деталі</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;

      mc.querySelectorAll('[data-action="view"]').forEach(btn => {
        btn.onclick = () => showMatchDetail(btn.dataset.id);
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
    const [match, maps, teams] = await Promise.all([
      api(`/matches/${id}`),
      api(`/match-maps?match_id=${id}&limit=10`),
      api(`/match-teams?match_id=${id}&limit=10`),
    ]);

    openModal(`
      <div class="modal-title">Матч #${id}</div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:13px;margin-bottom:16px">
        <span style="color:var(--text-muted)">Стадія:</span><span>${esc(match.stage)}</span>
        <span style="color:var(--text-muted)">Best of:</span><span>BO${match.best_of}</span>
        <span style="color:var(--text-muted)">Дата:</span><span>${fmtDate(match.match_date)}</span>
        <span style="color:var(--text-muted)">Статус:</span><span>${statusBadge(match.status)}</span>
      </div>

      <div class="section-title">Команди</div>
      <div class="table-wrapper" style="margin-bottom:14px"><table>
        <thead><tr><th>Учасник</th><th>Рахунок</th><th>Результат</th></tr></thead>
        <tbody>${teams.data.map(t=>`<tr><td>${t.participant_id}</td><td>${t.score}</td><td>${t.result?statusBadge(t.result):'—'}</td></tr>`).join('')||'<tr><td colspan="3" class="empty">—</td></tr>'}</tbody>
      </table></div>

      <div class="section-title">Мапи</div>
      <div class="table-wrapper"><table>
        <thead><tr><th>№</th><th>Карта</th><th>Score A</th><th>Score B</th></tr></thead>
        <tbody>${maps.data.map(m=>`<tr><td>${m.map_order}</td><td>${esc(m.map_name)}</td><td>${m.score_a}</td><td>${m.score_b}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">—</td></tr>'}</tbody>
      </table></div>
    `);
  } catch (e) { showToast(e.message, true); }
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
