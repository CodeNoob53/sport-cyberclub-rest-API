import { api, openModal, closeModal, showToast } from '../main.js';
import { playerCard, statusBadge, fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 16, sort: 'created_at', order: 'desc', nickname: '', nationality: '', minRating: '' };

export async function renderPlayers(container) {
  container.innerHTML = `
    <div class="filter-bar">
      <input class="form-input" style="width:200px" id="fNick" placeholder="Пошук за ніком..." value="${esc(state.nickname)}">
      <input class="form-input" style="width:160px" id="fNat" placeholder="Країна..." value="${esc(state.nationality)}">
      <input class="form-input" style="width:110px" id="fRating" type="number" placeholder="Мін рейтинг" value="${state.minRating}">
      <select class="form-select" style="width:160px" id="fSort">
        <option value="created_at" ${state.sort==='created_at'?'selected':''}>За датою</option>
        <option value="rating" ${state.sort==='rating'?'selected':''}>За рейтингом</option>
        <option value="nickname" ${state.sort==='nickname'?'selected':''}>За ніком</option>
      </select>
      <button class="btn btn-primary" id="btnSearch">Пошук</button>
      <button class="btn btn-outline" id="btnAdd">+ Додати гравця</button>
    </div>
    <div id="playersGrid" class="card-grid"></div>
    <div id="playersPagination" class="pagination"></div>
  `;

  container.querySelector('#btnSearch').onclick = () => {
    state.nickname = container.querySelector('#fNick').value;
    state.nationality = container.querySelector('#fNat').value;
    state.minRating = container.querySelector('#fRating').value;
    state.sort = container.querySelector('#fSort').value;
    state.page = 1;
    loadPlayers(container);
  };

  container.querySelector('#btnAdd').onclick = () => showPlayerForm(null, container);

  loadPlayers(container);
}

async function loadPlayers(container) {
  const grid = container.querySelector('#playersGrid');
  grid.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit, sort: state.sort, order: state.order });
    if (state.nickname) q.set('nickname', state.nickname);
    if (state.nationality) q.set('nationality', state.nationality);
    if (state.minRating) q.set('minRating', state.minRating);
    const data = await api(`/players?${q}`);

    if (!data.data.length) {
      grid.innerHTML = '<div class="empty">Гравців не знайдено</div>';
    } else {
      grid.innerHTML = data.data.map(p => playerCard(p)).join('');
      grid.querySelectorAll('.player-card').forEach(card => {
        card.onclick = () => showPlayerDetail(card.dataset.id, container);
      });
    }

    renderPagination(container.querySelector('#playersPagination'), data.total, data.page, state.limit, (p) => {
      state.page = p;
      loadPlayers(container);
    });
  } catch (err) {
    grid.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

async function showPlayerDetail(id, container) {
  try {
    const p = await api(`/players/${id}`);
    openModal(`
      <div class="modal-title">&#128100; ${esc(p.nickname || p.player_id)}</div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:13px">
        <span style="color:var(--text-muted)">Ім'я:</span><span>${esc(p.full_name)}</span>
        <span style="color:var(--text-muted)">Нік:</span><span>${esc(p.nickname)}</span>
        <span style="color:var(--text-muted)">Країна:</span><span>${esc(p.nationality||'—')}</span>
        <span style="color:var(--text-muted)">Рейтинг:</span><span>${Number(p.rating||0).toFixed(2)}</span>
        <span style="color:var(--text-muted)">Дата нар.:</span><span>${fmtDate(p.dob)}</span>
        ${p.bio ? `<span style="color:var(--text-muted)">Біо:</span><span>${esc(p.bio)}</span>` : ''}
        ${p.team_name ? `<span style="color:var(--text-muted)">Команда:</span><span>${esc(p.team_name)}</span>` : ''}
        ${p.discipline_name ? `<span style="color:var(--text-muted)">Дисципліна:</span><span>${esc(p.discipline_name)}</span>` : ''}
      </div>
      <div style="display:flex;gap:8px;margin-top:20px">
        <button class="btn btn-outline btn-sm" id="modalEdit">Редагувати</button>
        <button class="btn btn-danger btn-sm" id="modalDelete">Видалити</button>
      </div>
    `);
    document.getElementById('modalEdit').onclick = () => { closeModal(); showPlayerForm(p, container); };
    document.getElementById('modalDelete').onclick = async () => {
      if (!confirm(`Видалити гравця ${p.nickname}?`)) return;
      try {
        await api(`/players/${id}`, { method: 'DELETE' });
        closeModal(); showToast('Гравця видалено'); loadPlayers(container);
      } catch (e) { showToast(e.message, true); }
    };
  } catch (err) { showToast(err.message, true); }
}

function showPlayerForm(player, container) {
  const isEdit = !!player;
  openModal(`
    <div class="modal-title">${isEdit ? 'Редагувати гравця' : 'Новий гравець'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Повне ім'я *</label>
        <input class="form-input" id="fName" value="${esc(player?.full_name||'')}">
      </div>
      <div class="form-group">
        <label class="form-label">Нікнейм *</label>
        <input class="form-input" id="fNick" value="${esc(player?.nickname||'')}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Країна</label>
        <input class="form-input" id="fNat" value="${esc(player?.nationality||'')}">
      </div>
      <div class="form-group">
        <label class="form-label">Рейтинг (0-100)</label>
        <input class="form-input" type="number" id="fRating" min="0" max="100" step="0.01" value="${player?.rating??''}">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Дата народження</label>
      <input class="form-input" type="date" id="fDob" value="${player?.dob ? player.dob.split('T')[0] : ''}">
    </div>
    <div class="form-group">
      <label class="form-label">Біографія</label>
      <textarea class="form-textarea" id="fBio">${esc(player?.bio||'')}</textarea>
    </div>
    <div style="display:flex;gap:8px;margin-top:4px">
      <button class="btn btn-primary" id="btnSave">${isEdit ? 'Зберегти' : 'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);

  document.getElementById('btnSave').onclick = async () => {
    const body = {
      full_name: document.getElementById('fName').value.trim(),
      nickname: document.getElementById('fNick').value.trim(),
      nationality: document.getElementById('fNat').value.trim() || undefined,
      rating: document.getElementById('fRating').value ? Number(document.getElementById('fRating').value) : undefined,
      dob: document.getElementById('fDob').value || undefined,
      bio: document.getElementById('fBio').value.trim() || undefined,
    };
    const errEl = document.getElementById('formError');
    try {
      if (isEdit) {
        await api(`/players/${player.player_id}`, { method: 'PATCH', body });
        showToast('Гравця оновлено');
      } else {
        await api('/players', { method: 'POST', body });
        showToast('Гравця створено');
      }
      closeModal(); loadPlayers(container);
    } catch (e) {
      errEl.textContent = e.message; errEl.style.display = 'block';
    }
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
