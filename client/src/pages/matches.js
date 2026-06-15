import { api, openModal, closeModal, showToast, datePreset, DATE_PRESETS } from '../main.js';
import { statusBadge, fmtDate, esc } from './dashboard.js';

// Кастомний діалог підтвердження (замість browser confirm())
function showConfirm({ title, message, confirmLabel = 'Видалити', danger = true, onConfirm }) {
  openModal(`
    <div style="text-align:center;padding:8px 0">
      <div style="font-size:28px;margin-bottom:10px">${danger ? '🗑️' : '⚠️'}</div>
      <div class="modal-title" style="margin-bottom:8px">${title}</div>
      ${message ? `<div style="font-size:13px;color:var(--text-muted);margin-bottom:20px">${message}</div>` : '<div style="margin-bottom:20px"></div>'}
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirmYes">${confirmLabel}</button>
        <button class="btn btn-outline" id="confirmNo">Скасувати</button>
      </div>
    </div>
  `);
  document.getElementById('confirmYes').onclick = () => { closeModal(); onConfirm(); };
  document.getElementById('confirmNo').onclick  = closeModal;
}

let state = { page: 1, limit: 20, status: '', tournament_id: '', datePreset: '' };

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
                <td style="display:flex;gap:4px">
                  <button class="btn btn-xs btn-outline" data-action="view" data-id="${m.match_id}">Деталі</button>
                  <button class="btn btn-xs btn-outline" data-action="edit" data-id="${m.match_id}" data-m='${esc(JSON.stringify({ match_id: m.match_id, tournament_id: m.tournament_id, stage: m.stage, match_date: m.match_date, best_of: m.best_of, status: m.status }))}'>✎</button>
                  <button class="btn btn-xs btn-danger" data-action="delete" data-id="${m.match_id}">✕</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table></div>`;

      mc.querySelectorAll('[data-action="view"]').forEach(btn => btn.onclick = () => showMatchDetail(btn.dataset.id));
      mc.querySelectorAll('[data-action="edit"]').forEach(btn => btn.onclick = () => showMatchForm(JSON.parse(btn.dataset.m), container));
      mc.querySelectorAll('[data-action="delete"]').forEach(btn => btn.onclick = () => {
        const id = btn.dataset.id;
        showConfirm({
          title: `Видалити матч #${id}?`,
          message: 'Матч буде переміщено до архіву. Цю дію можна скасувати через БД.',
          confirmLabel: 'Так, видалити',
          danger: true,
          onConfirm: async () => {
            try {
              await api(`/matches/${id}`, { method: 'DELETE' });
              showToast('Матч видалено');
              loadMatches(container);
            } catch (e) { showToast(e.message, true); }
          },
        });
      });
    }

    renderPagination(container.querySelector('#matchesPagination'), data.total, data.page, state.limit, p => {
      state.page = p; loadMatches(container);
    });
  } catch (err) {
    mc.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

// ── Деталі матчу (перегляд) ───────────────────────────────────
async function showMatchDetail(id) {
  try {
    const d = await api(`/matches/${id}/details`);
    const { match, sides, maps, playerStats } = d;

    const scoreline = sides.length === 2
      ? `<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin:10px 0 16px;font-size:17px;font-weight:700;color:var(--text-heading)">
           <span>${esc(sides[0].team)}</span>
           <span style="color:var(--accent);font-size:22px">${sides[0].score} : ${sides[1].score}</span>
           <span>${esc(sides[1].team)}</span>
         </div>`
      : '';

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

// ── Форма матчу (створення / редагування) ─────────────────────
async function showMatchForm(match, container) {
  const isEdit = !!match;
  let tournaments = [], participants = [], matchTeams = [], matchMaps = [];

  try { tournaments = (await api('/tournaments?limit=100&sort=start_date&order=desc')).data || []; } catch (_) {}

  if (isEdit) {
    try {
      [participants, matchTeams, matchMaps] = await Promise.all([
        api(`/tournament-participants?tournament_id=${match.tournament_id}&limit=50`).then(r => r.data || []),
        api(`/match-teams?match_id=${match.match_id}&limit=10`).then(r => r.data || []),
        api(`/match-maps?match_id=${match.match_id}&limit=20`).then(r => r.data || []),
      ]);
    } catch (_) {}
  }

  let activeTab = 'basic';

  // ── Зчитує DOM-значення у локальні масиви перед перемиканням вкладки ──────
  const flushDOMToMemory = () => {
    const tc = document.getElementById('mTabContent');
    if (!tc) return;
    if (activeTab === 'sides') {
      matchTeams.forEach(mt => {
        const scoreEl  = tc.querySelector(`[data-field="score"][data-id="${mt.match_team_id}"]`);
        const resultEl = tc.querySelector(`[data-field="result"][data-id="${mt.match_team_id}"]`);
        if (scoreEl)  mt.score  = Number(scoreEl.value);
        if (resultEl) mt.result = resultEl.value === '' ? null : resultEl.value;
      });
    }
    if (activeTab === 'maps') {
      matchMaps.forEach(mm => {
        const nameEl   = tc.querySelector(`[data-field="map_name"][data-id="${mm.map_id}"]`);
        const scoreAEl = tc.querySelector(`[data-field="score_a"][data-id="${mm.map_id}"]`);
        const scoreBEl = tc.querySelector(`[data-field="score_b"][data-id="${mm.map_id}"]`);
        const winnerEl = tc.querySelector(`[data-field="winner"][data-id="${mm.map_id}"]`);
        if (nameEl)   mm.map_name            = nameEl.value;
        if (scoreAEl) mm.score_a             = Number(scoreAEl.value);
        if (scoreBEl) mm.score_b             = Number(scoreBEl.value);
        if (winnerEl) mm.winner_match_team_id = Number(winnerEl.value) || null;
      });
    }
  };

  // ── Зберігає всі сторони і карти в БД (викликається з «Зберегти» основне) ─
  const saveSidesAndMaps = async () => {
    if (!isEdit) return;
    await Promise.allSettled([
      ...matchTeams.map(mt =>
        api(`/match-teams/${mt.match_team_id}`, {
          method: 'PATCH',
          body: { score: mt.score, result: mt.result },
        })
      ),
      ...matchMaps.map(mm =>
        api(`/match-maps/${mm.map_id}`, {
          method: 'PATCH',
          body: { map_name: mm.map_name, score_a: mm.score_a, score_b: mm.score_b, winner_match_team_id: mm.winner_match_team_id },
        })
      ),
    ]);
  };

  const render = () => {
    const TABS = isEdit
      ? [['basic','Основне'],['sides','Сторони'],['maps','Карти']]
      : [['basic','Основне']];

    openModal(`
      <div class="modal-title">${isEdit ? `Редагувати матч #${match.match_id}` : 'Новий матч'}</div>
      <div style="display:flex;gap:6px;margin-bottom:14px;border-bottom:1px solid var(--border);padding-bottom:10px">
        ${TABS.map(([k,l]) => `<button class="btn btn-sm ${k===activeTab?'btn-primary':'btn-outline'}" data-tab="${k}">${l}</button>`).join('')}
      </div>
      <div id="mTabContent"></div>
    `);

    document.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = () => {
        flushDOMToMemory();          // зберегти DOM → масиви перед перемиканням
        activeTab = btn.dataset.tab;
        render();
      };
    });

    const tc = document.getElementById('mTabContent');

    if (activeTab === 'basic') renderBasicTab(tc, match, isEdit, tournaments, container, render, saveSidesAndMaps);
    if (activeTab === 'sides') renderSidesTab(tc, match, participants, matchTeams, match.status, render);
    if (activeTab === 'maps')  renderMapsTab(tc, match, matchTeams, matchMaps, participants, match.status, render);
  };

  render();
}

// ── Вкладка «Основне» ─────────────────────────────────────────
function renderBasicTab(tc, match, isEdit, tournaments, container, rerender, saveSidesAndMaps) {
  tc.innerHTML = `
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
      <button class="btn btn-primary" id="btnSave">${isEdit ? 'Зберегти все' : 'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
    ${isEdit ? '<div style="font-size:11px;color:var(--text-muted);margin-top:4px">«Зберегти все» зберігає основні поля, сторони і карти одночасно</div>' : ''}
  `;

  document.getElementById('btnSave').onclick = async () => {
    const errEl = document.getElementById('formError');
    const btn   = document.getElementById('btnSave');
    const body  = {
      stage:      document.getElementById('fmStage').value.trim(),
      best_of:    Number(document.getElementById('fmBo').value),
      match_date: document.getElementById('fmDate').value
                    ? new Date(document.getElementById('fmDate').value).toISOString()
                    : undefined,
      status:     document.getElementById('fmStatus').value,
    };
    if (!isEdit) body.tournament_id = Number(document.getElementById('fmTour').value);
    try {
      btn.disabled = true;
      if (isEdit) {
        // Зберегти матч + всі сторони/карти паралельно
        await Promise.all([
          api(`/matches/${match.match_id}`, { method: 'PATCH', body }),
          saveSidesAndMaps ? saveSidesAndMaps() : Promise.resolve(),
        ]);
        showToast('Матч збережено');
      } else {
        const created = await api('/matches', { method: 'POST', body });
        showToast('Матч створено');
        closeModal();
        const newMatch = { match_id: created.match_id, tournament_id: body.tournament_id, ...body };
        setTimeout(() => showMatchForm(newMatch, container), 100);
        return;
      }
      closeModal();
      loadMatches(container);
    } catch (e) {
      errEl.textContent = e.message;
      errEl.style.display = 'block';
    } finally {
      btn.disabled = false;
    }
  };
}

// ── Вкладка «Сторони» ─────────────────────────────────────────
function renderSidesTab(tc, match, participants, matchTeams, matchStatus, rerender) {
  const isCompleted = matchStatus === 'completed';
  // Відфільтровуємо учасників, яких ще не додано як сторону
  const usedIds = new Set(matchTeams.map(mt => mt.participant_id));
  const availableParticipants = participants.filter(p => !usedIds.has(p.participant_id));
  const teamOpts = availableParticipants.map(p =>
    `<option value="${p.participant_id}">${esc(p.teams?.name || 'Команда #' + p.participant_id)}</option>`
  ).join('');

  // Назва команди береться напряму з відповіді API (include в контролері)
  const mtName = (mt) => mt.tournament_participants?.teams?.name || `Учасник #${mt.participant_id}`;

  // Опції результату: null = ще не визначено
  const resultOpts = (current) => [
    ['', '— не визначено —'],
    ['win', 'Перемога'],
    ['loss', 'Поразка'],
    ['draw', 'Нічия'],
  ].map(([v, l]) => `<option value="${v}" ${(current ?? '') === v ? 'selected' : ''}>${l}</option>`).join('');

  tc.innerHTML = `
    <div id="sidesError" class="error-box" style="display:none"></div>
    ${!isCompleted ? `
      <div style="font-size:12px;padding:6px 10px;border-radius:6px;margin-bottom:10px;background:var(--card);border:1px solid var(--border);color:var(--text-muted)">
        ${matchStatus === 'cancelled'
          ? '⚠ Матч скасовано — результати не визначені (NULL). Сторони збережено як учасники без підсумку.'
          : 'ℹ Матч ще не відбувся — результат буде «—» до його завершення.'}
      </div>` : ''}
    ${matchTeams.length ? `
      <div class="table-wrapper" style="margin-bottom:12px"><table>
        <thead><tr><th>Учасник</th><th>Рахунок (карти)</th><th>Результат</th><th></th></tr></thead>
        <tbody>
          ${matchTeams.map(mt => `
            <tr>
              <td><strong>${esc(mtName(mt))}</strong></td>
              <td><input class="form-input" type="number" min="0" style="width:60px" value="${mt.score ?? 0}" data-field="score" data-id="${mt.match_team_id}"></td>
              <td>
                <select class="form-select" style="width:150px" data-field="result" data-id="${mt.match_team_id}">
                  ${resultOpts(mt.result)}
                </select>
              </td>
              <td>
                <button class="btn btn-xs btn-outline" data-save-mt="${mt.match_team_id}">💾</button>
                <button class="btn btn-xs btn-danger" data-del-mt="${mt.match_team_id}">✕</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table></div>` : '<div style="font-size:13px;color:var(--text-muted);margin-bottom:12px">Сторін ще немає</div>'}

    ${matchTeams.length < 2 ? `
      <div style="background:var(--card);border:1px solid var(--border);border-radius:8px;padding:12px">
        <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:8px">ДОДАТИ СТОРОНУ</div>
        ${availableParticipants.length === 0 && participants.length === 0 ? `
          <div style="font-size:12px;color:var(--warning,#f59e0b);padding:8px 0">
            ⚠ У цьому турнірі ще немає зареєстрованих учасників.
          </div>` : ''}
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Учасник</label>
            <select class="form-select" id="newMtParticipant">
              <option value="">— оберіть —</option>${teamOpts}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Рахунок</label>
            <input class="form-input" type="number" min="0" id="newMtScore" value="0" style="width:80px">
          </div>
          <div class="form-group">
            <label class="form-label">Результат</label>
            <select class="form-select" id="newMtResult">
              <option value="">— не визначено —</option>
              <option value="win">Перемога</option>
              <option value="loss">Поразка</option>
              <option value="draw">Нічия</option>
            </select>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" id="btnAddSide">+ Додати</button>
      </div>` : '<div style="font-size:12px;color:var(--text-muted)">Обидві сторони вже додані</div>'}
  `;

  // Зберегти зміни існуючої сторони
  tc.querySelectorAll('[data-save-mt]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.saveMt;
      const row = btn.closest('tr');
      const score = Number(row.querySelector('[data-field="score"]').value);
      const resultRaw = row.querySelector('[data-field="result"]').value;
      const result = resultRaw === '' ? null : resultRaw;  // '' → NULL в БД
      try {
        // Отримуємо оновлений об'єкт з API (щоб мати актуальний result, включно з null)
        const updated = await api(`/match-teams/${id}`, { method: 'PATCH', body: { score, result } });
        showToast('Збережено');
        const idx = matchTeams.findIndex(m => String(m.match_team_id) === String(id));
        if (idx !== -1) matchTeams[idx] = updated;
        // Ре-рендер рядка щоб dropdown відобразив актуальний стан
        renderSidesTab(tc, match, participants, matchTeams, matchStatus, rerender);
      } catch (e) { showToast(e.message, true); }
    };
  });

  // Видалити сторону
  tc.querySelectorAll('[data-del-mt]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.delMt;
      showConfirm({
        title: 'Видалити сторону?',
        confirmLabel: 'Видалити',
        onConfirm: async () => {
          try {
            await api(`/match-teams/${id}`, { method: 'DELETE' });
            matchTeams.splice(matchTeams.findIndex(m => String(m.match_team_id) === String(id)), 1);
            renderSidesTab(tc, match, participants, matchTeams, matchStatus, rerender);
          } catch (e) { showToast(e.message, true); }
        },
      });
    };
  });

  // Додати нову сторону
  const addBtn = tc.querySelector('#btnAddSide');
  if (addBtn) addBtn.onclick = async () => {
    const participantId = Number(tc.querySelector('#newMtParticipant').value);
    if (!participantId) { showToast('Оберіть учасника', true); return; }
    try {
      const created = await api('/match-teams', { method: 'POST', body: {
        match_id: match.match_id,
        participant_id: participantId,
        score: Number(tc.querySelector('#newMtScore').value) || 0,
        result: tc.querySelector('#newMtResult').value || null,
      }});
      matchTeams.push(created);
      renderSidesTab(tc, match, participants, matchTeams, matchStatus, rerender);
    } catch (e) { showToast(e.message, true); }
  };
}

// ── Вкладка «Карти» ───────────────────────────────────────────
function renderMapsTab(tc, match, matchTeams, matchMaps, participants, matchStatus, rerender) {
  // Назва з include в API відповіді
  const teamName = (mt) => mt.tournament_participants?.teams?.name || `Команда #${mt.participant_id}`;
  const winnerOpts = matchTeams.map(mt =>
    `<option value="${mt.match_team_id}">${esc(teamName(mt))}</option>`
  ).join('');

  tc.innerHTML = `
    ${matchStatus !== 'completed' ? `
      <div style="font-size:12px;padding:6px 10px;border-radius:6px;margin-bottom:10px;background:var(--card);border:1px solid var(--border);color:var(--text-muted)">
        ${matchStatus === 'cancelled'
          ? '⚠ Матч скасовано — карти без результатів (рахунок = 0, переможець = NULL).'
          : 'ℹ Матч ще не відбувся — рахунок і переможець не визначені.'}
      </div>` : ''}
    ${matchMaps.length ? `
      <div class="table-wrapper" style="margin-bottom:12px"><table>
        <thead><tr><th>№</th><th>Карта</th><th>A</th><th>B</th><th>Переможець</th><th></th></tr></thead>
        <tbody>
          ${matchMaps.map(mm => `
            <tr>
              <td>${mm.map_order}</td>
              <td><input class="form-input" style="width:110px" value="${esc(mm.map_name||'')}" data-field="map_name" data-id="${mm.map_id}"></td>
              <td><input class="form-input" type="number" min="0" style="width:55px" value="${mm.score_a||0}" data-field="score_a" data-id="${mm.map_id}"></td>
              <td><input class="form-input" type="number" min="0" style="width:55px" value="${mm.score_b||0}" data-field="score_b" data-id="${mm.map_id}"></td>
              <td>
                <select class="form-select" style="width:120px" data-field="winner" data-id="${mm.map_id}">
                  <option value="">—</option>${winnerOpts.replace(`value="${mm.winner_match_team_id}"`, `value="${mm.winner_match_team_id}" selected`)}
                </select>
              </td>
              <td>
                <button class="btn btn-xs btn-outline" data-save-mm="${mm.map_id}">💾</button>
                <button class="btn btn-xs btn-danger" data-del-mm="${mm.map_id}">✕</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table></div>` : '<div style="font-size:13px;color:var(--text-muted);margin-bottom:12px">Карт ще немає</div>'}

    <div style="background:var(--card);border:1px solid var(--border);border-radius:8px;padding:12px">
      <div style="font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:8px">ДОДАТИ КАРТУ</div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Назва карти</label>
          <input class="form-input" id="newMmName" placeholder="напр. Mirage">
        </div>
        <div class="form-group">
          <label class="form-label">Рахунок A</label>
          <input class="form-input" type="number" min="0" id="newMmA" value="0" style="width:70px">
        </div>
        <div class="form-group">
          <label class="form-label">Рахунок B</label>
          <input class="form-input" type="number" min="0" id="newMmB" value="0" style="width:70px">
        </div>
        <div class="form-group">
          <label class="form-label">Переможець</label>
          <select class="form-select" id="newMmWinner">
            <option value="">—</option>${winnerOpts}
          </select>
        </div>
      </div>
      <button class="btn btn-primary btn-sm" id="btnAddMap">+ Додати карту</button>
    </div>
  `;

  // Зберегти карту
  tc.querySelectorAll('[data-save-mm]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.saveMm;
      const row = btn.closest('tr');
      try {
        await api(`/match-maps/${id}`, { method: 'PATCH', body: {
          map_name: row.querySelector('[data-field="map_name"]').value.trim(),
          score_a: Number(row.querySelector('[data-field="score_a"]').value),
          score_b: Number(row.querySelector('[data-field="score_b"]').value),
          winner_match_team_id: Number(row.querySelector('[data-field="winner"]').value) || null,
        }});
        showToast('Карту збережено');
      } catch (e) { showToast(e.message, true); }
    };
  });

  // Видалити карту
  tc.querySelectorAll('[data-del-mm]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.delMm;
      showConfirm({
        title: 'Видалити карту?',
        confirmLabel: 'Видалити',
        onConfirm: async () => {
          try {
            await api(`/match-maps/${id}`, { method: 'DELETE' });
            matchMaps.splice(matchMaps.findIndex(m => String(m.map_id) === String(id)), 1);
            renderMapsTab(tc, match, matchTeams, matchMaps, participants, matchStatus, rerender);
          } catch (e) { showToast(e.message, true); }
        },
      });
    };
  });

  // Додати карту
  tc.querySelector('#btnAddMap').onclick = async () => {
    const name = tc.querySelector('#newMmName').value.trim();
    if (!name) { showToast('Введіть назву карти', true); return; }
    try {
      const created = await api('/match-maps', { method: 'POST', body: {
        match_id: match.match_id,
        map_order: matchMaps.length + 1,
        map_name: name,
        score_a: Number(tc.querySelector('#newMmA').value) || 0,
        score_b: Number(tc.querySelector('#newMmB').value) || 0,
        winner_match_team_id: Number(tc.querySelector('#newMmWinner').value) || null,
      }});
      matchMaps.push(created);
      renderMapsTab(tc, match, matchTeams, matchMaps, participants, matchStatus, rerender);
    } catch (e) { showToast(e.message, true); }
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
