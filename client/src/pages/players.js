import { api, openModal, closeModal, showToast, downloadCSV, emptyState, getUrlParams, setUrlParams } from '../main.js';
import { playerCard, statusBadge, fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 16, sort: 'rating', order: 'desc', nickname: '', nationality: '', disciplineId: '' };

// Підхопити стан фільтрів із URL (шарабельні посилання)
function hydrateState() {
  const p = getUrlParams();
  if (p.nickname)    state.nickname = p.nickname;
  if (p.nationality) state.nationality = p.nationality;
  if (p.discipline_id) state.disciplineId = p.discipline_id;
  if (p.sort)  state.sort = p.sort;
  if (p.order) state.order = p.order;
  if (p.page)  state.page = Number(p.page) || 1;
}
function persistState() {
  setUrlParams({
    nickname: state.nickname,
    nationality: state.nationality,
    discipline_id: state.disciplineId,
    sort: state.sort,
    order: state.order,
    page: state.page > 1 ? state.page : '',
  });
}

function normalizeRating(raw) {
  const s = String(raw).replace(',', '.').replace(/[^\d.]/g, '');
  const n = parseFloat(s);
  if (isNaN(n)) return '';
  // Шкала БД: players.rating DECIMAL(5,2), CHECK 0..100 (тригер trg_players_bi_rating)
  return Math.min(Math.max(n, 0), 100).toFixed(2);
}

const ROSTER_STATUSES = ['active', 'substitute', 'benched', 'inactive', 'stand_in', 'loan', 'tryout'];

function debounce(fn, ms = 350) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export async function renderPlayers(container) {
  hydrateState();
  let nationalities = [];
  let disciplines = [];
  try {
    const [data, disc] = await Promise.all([
      api('/players?limit=100&sort=full_name&order=asc'),
      api('/disciplines?limit=100&sort=name&order=asc').catch(() => ({ data: [] })),
    ]);
    nationalities = [...new Set((data.data || []).map(p => p.nationality).filter(Boolean))].sort();
    disciplines = disc.data || [];
  } catch (_) {}

  container.innerHTML = `
    <div class="filter-bar" style="flex-wrap:wrap;gap:8px">
      <div style="position:relative;display:flex;align-items:center">
        <i data-lucide="search" style="position:absolute;left:10px;width:15px;height:15px;color:var(--text-muted);pointer-events:none"></i>
        <input class="form-input" style="width:200px;padding-left:32px" id="fNick" placeholder="Пошук за ніком..." value="${esc(state.nickname)}">
      </div>
      <select class="form-select" style="width:160px" id="fNat">
        <option value="">Всі країни</option>
        ${nationalities.map(n => `<option value="${esc(n)}" ${state.nationality===n?'selected':''}>${esc(n)}</option>`).join('')}
      </select>
      <select class="form-select" style="width:170px" id="fDisc">
        <option value="">Всі ігри</option>
        ${disciplines.map(d => `<option value="${d.discipline_id}" ${String(state.disciplineId)===String(d.discipline_id)?'selected':''}>${esc(d.name)}</option>`).join('')}
      </select>
      <select class="form-select" style="width:160px" id="fSort">
        <option value="rating_desc" ${state.sort==='rating'&&state.order==='desc'?'selected':''}>Рейтинг ↓</option>
        <option value="rating_asc" ${state.sort==='rating'&&state.order==='asc'?'selected':''}>Рейтинг ↑</option>
        <option value="nickname_asc" ${state.sort==='nickname'&&state.order==='asc'?'selected':''}>Нік А→Я</option>
        <option value="created_at_desc" ${state.sort==='created_at'&&state.order==='desc'?'selected':''}>За датою</option>
      </select>
      <button class="btn btn-outline" id="btnExport">⤓ CSV</button>
      <button class="btn btn-outline" id="btnAdd">+ Додати гравця</button>
    </div>
    <div id="playersGrid" class="card-grid"></div>
    <div id="playersPagination" class="pagination"></div>
  `;

  if (typeof lucide !== 'undefined') lucide.createIcons();

  // Живі фільтри: застосовуються одразу, без окремої кнопки «Пошук»
  const applyFilters = () => {
    state.nickname = container.querySelector('#fNick').value;
    state.nationality = container.querySelector('#fNat').value;
    state.disciplineId = container.querySelector('#fDisc').value;
    const sortVal = container.querySelector('#fSort').value;
    const lastUnderscore = sortVal.lastIndexOf('_');
    state.sort = sortVal.slice(0, lastUnderscore);
    state.order = sortVal.slice(lastUnderscore + 1) || 'desc';
    state.page = 1;
    persistState();
    loadPlayers(container);
  };
  container.querySelector('#fNick').oninput = debounce(applyFilters);
  container.querySelector('#fNat').onchange = applyFilters;
  container.querySelector('#fDisc').onchange = applyFilters;
  container.querySelector('#fSort').onchange = applyFilters;

  container.querySelector('#btnAdd').onclick = () => showPlayerForm(null, container);
  container.querySelector('#btnExport').onclick = () => exportPlayers();

  loadPlayers(container);
}

// Експорт поточного відфільтрованого списку (усі сторінки) у CSV.
// API обмежує limit до 100, тож вивантажуємо посторінково.
async function exportPlayers() {
  try {
    const baseParams = () => {
      const q = new URLSearchParams({ limit: 100, sort: state.sort, order: state.order });
      if (state.nickname) q.set('nickname', state.nickname);
      if (state.nationality) q.set('nationality', state.nationality);
      if (state.disciplineId) q.set('discipline_id', state.disciplineId);
      return q;
    };
    const all = [];
    let page = 1, total = Infinity;
    while (all.length < total) {
      const q = baseParams();
      q.set('page', page);
      const data = await api(`/players?${q}`);
      total = data.total;
      all.push(...(data.data || []));
      if (!data.data?.length) break;
      page++;
    }
    const rows = all.map(p => ({
      player_id: p.player_id,
      nickname: p.nickname,
      full_name: p.full_name,
      nationality: p.nationality || '',
      rating: p.rating,
      dob: p.dob ? p.dob.split('T')[0] : '',
    }));
    downloadCSV(rows, 'players.csv');
  } catch (e) { showToast(e.message, true); }
}

async function loadPlayers(container) {
  const grid = container.querySelector('#playersGrid');
  grid.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit, sort: state.sort, order: state.order });
    if (state.nickname) q.set('nickname', state.nickname);
    if (state.nationality) q.set('nationality', state.nationality);
    if (state.disciplineId) q.set('discipline_id', state.disciplineId);
    const data = await api(`/players?${q}`);

    const hasFilters = state.nickname || state.nationality || state.disciplineId;
    if (!data.data.length) {
      grid.innerHTML = emptyState({
        icon: '🔍',
        title: hasFilters ? 'Гравців не знайдено' : 'Список гравців порожній',
        hint: hasFilters ? 'Спробуйте змінити або скинути фільтри пошуку.' : 'Додайте першого гравця, щоб почати.',
        actionLabel: hasFilters ? '' : '+ Додати гравця',
        actionId: 'emptyAddPlayer',
      });
      const addBtn = grid.querySelector('#emptyAddPlayer');
      if (addBtn) addBtn.onclick = () => showPlayerForm(null, container);
    } else {
      grid.innerHTML = data.data.map(p => playerCard(p)).join('');
      grid.querySelectorAll('.player-card').forEach(card => {
        card.onclick = () => showPlayerDetail(card.dataset.id, container);
      });
    }

    renderPagination(container.querySelector('#playersPagination'), data.total, data.page, state.limit, (p) => {
      state.page = p;
      persistState();
      loadPlayers(container);
    });
  } catch (err) {
    grid.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

const AWARD_TYPES = {
  mvp:          { label: 'MVP',               icon: '🏆' },
  top_fragger:  { label: 'Топ фрагер',        icon: '🎯' },
  clutcher:     { label: 'Клатчер',           icon: '💪' },
  best_kda:     { label: 'Найкращий KDA',     icon: '⚡' },
  most_assists: { label: 'Найбільше асистів', icon: '🤝' },
  season_mvp:   { label: 'MVP сезону',        icon: '🥇' },
  rookie:       { label: 'Найкращий новачок', icon: '🌟' },
};
const AWARD_SCOPES = {
  map:        'Мапа',
  match:      'Матч',
  tournament: 'Турнір',
  season:     'Сезон',
  career:     'Кар\'єра',
};

function awardIcon(t) { return (AWARD_TYPES[t] || { icon: '🎖️' }).icon; }
function awardLabel(t) { return (AWARD_TYPES[t] || { label: t }).label; }
function scopeLabel(s) { return AWARD_SCOPES[s] || s; }

async function showPlayerDetail(id, container) {
  try {
    const [p, awardsData, membershipData, accountsData] = await Promise.all([
      api(`/players/${id}`),
      api(`/player-awards?player_id=${id}&limit=20`).catch(() => ({ data: [] })),
      api(`/roster-memberships?player_id=${id}&limit=1`).catch(() => ({ data: [] })),
      api(`/external-accounts?player_id=${id}&limit=10`).catch(() => ({ data: [] })),
    ]);
    const awards = awardsData.data || [];
    const membership = membershipData.data?.[0] || null;
    const accounts = accountsData.data || [];

    openModal(`
      <div class="modal-title">&#128100; ${esc(p.nickname || p.player_id)}</div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:13px;margin-bottom:16px">
        <span style="color:var(--text-muted)">Ім'я:</span><span>${esc(p.full_name)}</span>
        <span style="color:var(--text-muted)">Нік:</span><span>${esc(p.nickname)}</span>
        <span style="color:var(--text-muted)">Країна:</span><span>${esc(p.nationality||'—')}</span>
        <span style="color:var(--text-muted)">Рейтинг:</span><span style="color:var(--accent);font-weight:700">${Number(p.rating||0).toFixed(2)}</span>
        <span style="color:var(--text-muted)">Дата нар.:</span><span>${fmtDate(p.dob)}</span>
        ${p.team_name ? `<span style="color:var(--text-muted)">Команда:</span><span>${esc(p.team_name)}</span>` : ''}
        ${p.discipline ? `<span style="color:var(--text-muted)">Дисципліна:</span><span>${esc(p.discipline)}</span>` : ''}
        ${p.current_role ? `<span style="color:var(--text-muted)">Роль:</span><span>${esc(p.current_role)}</span>` : ''}
        ${membership ? `<span style="color:var(--text-muted)">Ростер:</span><span>${statusBadge(membership.roster_status)} <span style="color:var(--text-muted);font-size:11px">з ${fmtDate(membership.start_date)}</span></span>` : ''}
        ${p.salary != null ? `<span style="color:var(--text-muted)">Зарплата:</span><span>$${Number(p.salary).toLocaleString()}/міс</span>` : ''}
        ${p.faceit_account ? `<span style="color:var(--text-muted)">FACEIT:</span><span>${esc(p.faceit_account)}</span>` : ''}
        ${p.bio ? `<span style="color:var(--text-muted)">Біо:</span><span style="grid-column:2">${esc(p.bio)}</span>` : ''}
      </div>
      ${accounts.length ? `
        <div class="section-title" style="font-size:11px;margin-bottom:8px">ЗОВНІШНІ АКАУНТИ</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px">
          ${accounts.map(a => `
            <span class="badge badge-blue" title="${esc(a.external_id)}">
              ${esc(a.external_platforms?.name || 'Platform #' + a.platform_id)}: ${esc(a.username || a.external_id)}
              ${a.is_primary ? ' ★' : ''}${a.verified_at ? ' ✓' : ''}
            </span>`).join('')}
        </div>` : ''}
      ${awards.length ? `
        <div class="section-title" style="font-size:11px;margin-bottom:8px">НАГОРОДИ</div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:16px">
          ${awards.map(a => `
            <div style="display:flex;align-items:flex-start;gap:8px;font-size:12px;padding:6px 8px;background:var(--card);border-radius:6px;border:1px solid var(--border)">
              <span style="font-size:18px;line-height:1">${awardIcon(a.award_type)}</span>
              <div>
                <div style="font-weight:600;color:var(--text-heading)">${awardLabel(a.award_type)}
                  <span style="font-weight:400;color:var(--text-muted);margin-left:4px">(${scopeLabel(a.award_scope)})</span>
                  ${a.metric_value ? `<span style="color:var(--accent);margin-left:6px">${esc(a.metric_value)}</span>` : ''}
                </div>
                ${a.notes ? `<div style="color:var(--text-muted);margin-top:2px">${esc(a.notes)}</div>` : ''}
                <div style="color:var(--text-muted);font-size:11px;margin-top:2px">${fmtDate(a.awarded_at)}</div>
              </div>
            </div>`).join('')}
        </div>` : ''}
      <button class="btn btn-outline btn-sm" id="modalAddAward" style="margin-bottom:12px">+ Додати нагороду</button>
      <div style="display:flex;gap:8px">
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
    document.getElementById('modalAddAward').onclick = () => showAwardForm(id, container);
  } catch (err) { showToast(err.message, true); }
}

function showAwardForm(playerId, container) {
  openModal(`
    <div class="modal-title">Нова нагорода</div>
    <div id="awardError" class="error-box" style="display:none"></div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Тип нагороди *</label>
        <select class="form-select" id="faType">
          ${Object.entries(AWARD_TYPES).map(([v,{label,icon}])=>`<option value="${v}">${icon} ${label}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Рівень *</label>
        <select class="form-select" id="faScope">
          ${Object.entries(AWARD_SCOPES).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Дата *</label>
        <input class="form-input" type="date" id="faDate">
      </div>
      <div class="form-group">
        <label class="form-label">Показник (необов'язково)</label>
        <input class="form-input" id="faMetric" placeholder="напр. 244">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Опис</label>
      <input class="form-input" id="faNotes" placeholder="напр. MVP турніру ESL Season 22">
    </div>
    <div style="display:flex;gap:8px;margin-top:8px">
      <button class="btn btn-primary" id="btnAwardSave">Зберегти</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);
  document.getElementById('btnAwardSave').onclick = async () => {
    const body = {
      player_id: Number(playerId),
      award_type: document.getElementById('faType').value,
      award_scope: document.getElementById('faScope').value,
      awarded_at: document.getElementById('faDate').value ? new Date(document.getElementById('faDate').value).toISOString() : undefined,
      metric_value: document.getElementById('faMetric').value.trim() || undefined,
      notes: document.getElementById('faNotes').value.trim() || undefined,
    };
    const errEl = document.getElementById('awardError');
    try {
      await api('/player-awards', { method: 'POST', body });
      showToast('Нагороду додано');
      closeModal();
      showPlayerDetail(playerId, container);
    } catch (e) { errEl.textContent = e.message; errEl.style.display = 'block'; }
  };
}

async function showPlayerForm(player, container) {
  const isEdit = !!player;
  const ratingVal = player?.rating ? Number(player.rating).toFixed(2) : '';

  let teams = [];
  try { teams = (await api('/teams?limit=100')).data || []; } catch (_) {}

  let membership = null;
  let contract = null;
  if (isEdit) {
    try {
      const [m, c] = await Promise.all([
        api(`/roster-memberships?player_id=${player.player_id}&limit=1`),
        api(`/player-contracts?player_id=${player.player_id}&status=active&limit=1`),
      ]);
      membership = m.data?.[0] || null;
      contract = c.data?.[0] || null;
    } catch (_) {}
  }

  openModal(`
    <div class="modal-title">${isEdit ? 'Редагувати гравця' : 'Новий гравець'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Повне ім'я *</label>
        <input class="form-input" id="fpName" value="${esc(player?.full_name||'')}">
      </div>
      <div class="form-group">
        <label class="form-label">Нікнейм *</label>
        <input class="form-input" id="fpNick" value="${esc(player?.nickname||'')}">
      </div>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Країна</label>
        <input class="form-input" id="fpNat" value="${esc(player?.nationality||'')}" placeholder="наприклад: Україна">
      </div>
      <div class="form-group">
        <label class="form-label">Рейтинг (0–100) <span id="fpRatingLabel" style="color:var(--accent)">${ratingVal||'0.00'}</span></label>
        <div style="display:flex;gap:8px;align-items:center">
          <input class="form-input" type="number" id="fpRating" min="0" max="100" step="0.01" style="width:90px" value="${ratingVal}">
          <input type="range" id="fpRatingSlider" min="0" max="100" step="0.05" value="${ratingVal||0}" style="flex:1;accent-color:var(--accent)">
        </div>
      </div>
    </div>
    <div style="border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:4px">
      <div style="font-size:11px;color:var(--text-muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px">Команда / Контракт / Ростер</div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Команда</label>
          <select class="form-select" id="fpTeam">
            <option value="">— без команди —</option>
            ${teams.map(t => `<option value="${t.team_id}" ${(contract?.team_id||membership?.team_id)===t.team_id?'selected':''}>${esc(t.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Роль</label>
          <select class="form-select" id="fpRole">
            <option value="">— оберіть —</option>
            ${['AWP','Entry','IGL','Lurker','Support','Rifler','Flex','Sniper','Carry','Midlaner','Offlaner','Pos4','Pos5'].map(r=>`<option value="${r}" ${contract?.role===r?'selected':''}>${r}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Зарплата ($/міс)</label>
          <input class="form-input" type="number" id="fpSalary" min="0" value="${contract?.salary||''}">
        </div>
        <div class="form-group">
          <label class="form-label">Статус контракту</label>
          <select class="form-select" id="fpContractStatus">
            ${['active','expired','terminated'].map(s=>`<option value="${s}" ${(contract?.status||'active')===s?'selected':''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Статус у ростері</label>
          <select class="form-select" id="fpRosterStatus">
            ${ROSTER_STATUSES.map(s=>`<option value="${s}" ${(membership?.roster_status||'active')===s?'selected':''}>${s}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"></div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Початок контракту</label>
          <input class="form-input" type="date" id="fpContractStart" value="${contract?.start_date?contract.start_date.split('T')[0]:''}">
        </div>
        <div class="form-group">
          <label class="form-label">Кінець контракту</label>
          <input class="form-input" type="date" id="fpContractEnd" value="${contract?.end_date?contract.end_date.split('T')[0]:''}">
        </div>
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Дата народження</label>
      <input class="form-input" type="date" id="fpDob" value="${player?.dob ? player.dob.split('T')[0] : ''}">
    </div>
    <div class="form-group">
      <label class="form-label">Біографія</label>
      <textarea class="form-textarea" id="fpBio">${esc(player?.bio||'')}</textarea>
    </div>
    <div style="display:flex;gap:8px;margin-top:4px">
      <button class="btn btn-primary" id="btnSave">${isEdit ? 'Зберегти' : 'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);

  const ratingInput = document.getElementById('fpRating');
  const ratingSlider = document.getElementById('fpRatingSlider');
  const ratingLabel = document.getElementById('fpRatingLabel');

  ratingInput.oninput = () => {
    const v = normalizeRating(ratingInput.value);
    ratingSlider.value = v || 0;
    ratingLabel.textContent = v || '0.00';
  };
  ratingInput.onblur = () => {
    const v = normalizeRating(ratingInput.value);
    ratingInput.value = v;
    ratingLabel.textContent = v || '0.00';
  };
  ratingSlider.oninput = () => {
    ratingInput.value = Number(ratingSlider.value).toFixed(2);
    ratingLabel.textContent = ratingInput.value;
  };

  document.getElementById('btnSave').onclick = async () => {
    const rawRating = ratingInput.value;
    const body = {
      full_name: document.getElementById('fpName').value.trim(),
      nickname: document.getElementById('fpNick').value.trim(),
      nationality: document.getElementById('fpNat').value.trim() || undefined,
      rating: rawRating ? Number(normalizeRating(rawRating)) : undefined,
      dob: document.getElementById('fpDob').value || undefined,
      bio: document.getElementById('fpBio').value.trim() || undefined,
    };
    const teamId = document.getElementById('fpTeam').value;
    const role = document.getElementById('fpRole').value;
    const salary = document.getElementById('fpSalary').value;
    const contractStatus = document.getElementById('fpContractStatus').value;
    const rosterStatus = document.getElementById('fpRosterStatus').value;
    const contractStart = document.getElementById('fpContractStart').value;
    const contractEnd = document.getElementById('fpContractEnd').value;
    const errEl = document.getElementById('formError');
    try {
      let savedPlayer;
      if (isEdit) {
        savedPlayer = await api(`/players/${player.player_id}`, { method: 'PATCH', body });
        savedPlayer = { player_id: player.player_id };
        showToast('Гравця оновлено');
      } else {
        savedPlayer = await api('/players', { method: 'POST', body });
        showToast('Гравця створено');
      }

      const pid = isEdit ? player.player_id : savedPlayer.player_id;
      const today = new Date().toISOString().split('T')[0];

      if (teamId) {
        // roster membership
        if (membership) {
          await api(`/roster-memberships/${membership.membership_id}`, {
            method: 'PATCH', body: { team_id: Number(teamId), roster_status: rosterStatus },
          });
        } else {
          await api('/roster-memberships', {
            method: 'POST', body: { player_id: pid, team_id: Number(teamId), roster_status: rosterStatus, start_date: contractStart || today },
          });
        }
        // player contract
        const contractBody = {
          player_id: pid,
          team_id: Number(teamId),
          role: role || 'Rifler',
          salary: Number(salary) || 1,
          status: contractStatus || 'active',
          start_date: contractStart || today,
          ...(contractEnd && { end_date: contractEnd }),
        };
        if (contract) {
          await api(`/player-contracts/${contract.contract_id}`, { method: 'PATCH', body: contractBody });
        } else {
          await api('/player-contracts', { method: 'POST', body: contractBody });
        }
      } else if (membership) {
        await api(`/roster-memberships/${membership.membership_id}`, {
          method: 'PATCH', body: { roster_status: 'inactive' },
        });
        if (contract) {
          await api(`/player-contracts/${contract.contract_id}`, { method: 'PATCH', body: { status: 'terminated' } });
        }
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
