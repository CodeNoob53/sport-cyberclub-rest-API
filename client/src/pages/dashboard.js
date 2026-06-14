import { api } from '../main.js';

export async function renderDashboard(container) {
  try {
    const [players, teams, tournaments, matches, standings] = await Promise.all([
      api('/players?limit=1'),
      api('/teams?limit=1'),
      api('/tournaments?limit=1'),
      api('/matches?limit=1'),
      api('/reports/standings').catch(() => []),
    ]);

    // Агрегований Win Rate клубу за всіма власними командами
    let wins = 0, losses = 0, prize = 0;
    (standings || []).forEach(s => {
      wins += Number(s.wins || 0);
      losses += Number(s.losses || 0);
      prize += Number(s.total_prize || 0);
    });
    const total = wins + losses;
    const winRate = total ? Math.round((wins / total) * 100) : null;

    container.innerHTML = `
      <div class="stats-grid">
        <div class="stat-tile">
          <span class="label">Гравці</span>
          <span class="value">${players.total}</span>
        </div>
        <div class="stat-tile">
          <span class="label">Команди</span>
          <span class="value">${teams.total}</span>
        </div>
        <div class="stat-tile">
          <span class="label">Турніри</span>
          <span class="value">${tournaments.total}</span>
        </div>
        <div class="stat-tile">
          <span class="label">Матчі</span>
          <span class="value">${matches.total}</span>
        </div>
        <div class="stat-tile">
          <span class="label">Win Rate клубу</span>
          <span class="value">${winRate != null ? winRate + '%' : '—'}</span>
          ${winRate != null ? `<span class="${trendClass(winRate)}">${trendArrow(winRate)} ${wins}П / ${losses}П</span>` : ''}
        </div>
        <div class="stat-tile">
          <span class="label">Призові всього</span>
          <span class="value">$${prize.toLocaleString()}</span>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px">
        <div>
          <div class="section-title">⚠️ Сповіщення</div>
          <div id="dashAlerts"></div>
        </div>
        <div>
          <div class="section-title">🏆 Топ гравці</div>
          <div id="dashTop"></div>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
        <div>
          <div class="section-title">Останні гравці</div>
          <div id="recentPlayers" class="card-grid"></div>
        </div>
        <div>
          <div class="section-title">Останні матчі</div>
          <div id="recentMatches"></div>
        </div>
      </div>
    `;

    renderAlerts(document.getElementById('dashAlerts'));
    renderTopPlayers(document.getElementById('dashTop'));

    const [rp, rm] = await Promise.all([
      api('/players?limit=6&sort=created_at&order=desc'),
      api('/matches?limit=5&sort=match_date&order=desc'),
    ]);

    document.getElementById('recentPlayers').innerHTML =
      rp.data.map(p => playerCard(p)).join('');

    document.getElementById('recentMatches').innerHTML = `
      <div class="table-wrapper">
        <table>
          <thead><tr><th>ID</th><th>Турнір</th><th>Стадія</th><th>Дата</th><th>Статус</th></tr></thead>
          <tbody>
            ${rm.data.map(m => `
              <tr>
                <td>#${m.match_id}</td>
                <td>${esc(m.tournaments?.name || 'Турнір #' + m.tournament_id)}</td>
                <td>${esc(m.stage)}</td>
                <td>${fmtDate(m.match_date)}</td>
                <td>${statusBadge(m.status)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  } catch (err) {
    container.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

// Блок сповіщень: контракти, що скоро завершуються + обладнання в ремонті
async function renderAlerts(el) {
  if (!el) return;
  try {
    const [contracts, equip] = await Promise.all([
      api('/player-contracts?status=active&limit=100').then(r => r.data || []).catch(() => []),
      api('/equipment?status=repair&limit=100').then(r => r.data || []).catch(() => []),
    ]);
    const now = new Date();
    const soon = new Date(); soon.setDate(soon.getDate() + 60);
    const expiring = contracts.filter(c => c.end_date && new Date(c.end_date) >= now && new Date(c.end_date) <= soon);

    const alerts = [];
    expiring.forEach(c => alerts.push({
      icon: '📄', color: 'var(--gold)',
      text: `Контракт #${c.contract_id} (гравець #${c.player_id}) завершується ${fmtDate(c.end_date)}`,
    }));
    equip.forEach(e => alerts.push({
      icon: '🔧', color: 'var(--danger)',
      text: `Обладнання «${esc(e.name)}» у ремонті`,
    }));

    el.innerHTML = alerts.length
      ? `<div style="display:flex;flex-direction:column;gap:6px">
          ${alerts.map(a => `<div style="display:flex;gap:8px;align-items:center;font-size:13px;padding:8px 10px;background:var(--card);border:1px solid var(--border);border-left:3px solid ${a.color};border-radius:6px">
            <span>${a.icon}</span><span>${a.text}</span></div>`).join('')}
        </div>`
      : '<div style="font-size:13px;color:var(--text-muted);padding:8px 0">✓ Активних сповіщень немає</div>';
  } catch (_) {
    el.innerHTML = '<div style="font-size:13px;color:var(--text-muted)">Не вдалося завантажити сповіщення</div>';
  }
}

// Міні-рейтинг найкращих гравців (CS2 за замовчуванням)
async function renderTopPlayers(el) {
  if (!el) return;
  try {
    const rows = await api('/reports/top-players?discipline_id=1&limit=5');
    el.innerHTML = rows.length
      ? `<div class="table-wrapper"><table>
          <thead><tr><th>#</th><th>Гравець</th><th>Команда</th><th>KDA</th></tr></thead>
          <tbody>${rows.map((r, i) => `<tr>
            <td>${i + 1}</td>
            <td style="font-weight:600">${esc(r.nickname)}</td>
            <td>${esc(r.team)}</td>
            <td style="color:var(--accent);font-weight:700">${esc(r.kda ?? '—')}</td>
          </tr>`).join('')}</tbody>
        </table></div>`
      : '<div style="font-size:13px;color:var(--text-muted);padding:8px 0">Немає даних</div>';
  } catch (_) {
    el.innerHTML = '<div style="font-size:13px;color:var(--text-muted)">Не вдалося завантажити рейтинг</div>';
  }
}

export function playerCard(p) {
  return `
    <div class="player-card" data-id="${p.player_id}">
      <div style="display:flex;align-items:center;gap:10px">
        <div class="player-avatar">${(p.nickname||'?')[0]}</div>
        <div>
          <div class="player-nick">${esc(p.nickname)}</div>
          <div class="player-name">${esc(p.full_name)}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="rating-badge">&#9733; ${Number(p.rating||0).toFixed(1)}</span>
        ${p.nationality ? `<span class="badge badge-gray">${esc(p.nationality)}</span>` : ''}
      </div>
    </div>`;
}

// Trend-індикатор: зелений ↑ для win rate ≥50%, жовтий → ~50%, червоний ↓ нижче
export function trendClass(winRate) {
  if (winRate >= 55) return 'stat-trend up';
  if (winRate >= 45) return 'stat-trend flat';
  return 'stat-trend down';
}
export function trendArrow(winRate) {
  if (winRate >= 55) return '▲';
  if (winRate >= 45) return '▶';
  return '▼';
}

export function statusBadge(status) {
  const COLOR = { active:'green', completed:'green', scheduled:'blue', cancelled:'red',
                  inactive:'gray', disbanded:'red', expired:'gray', terminated:'red',
                  confirmed:'green', registered:'blue', win:'green', loss:'red', draw:'yellow',
                  substitute:'blue', benched:'gray', stand_in:'blue', loan:'blue', tryout:'blue',
                  present:'green', absent:'red', excused:'yellow', repair:'yellow', decommissioned:'gray' };
  const LABEL = {
    active:'Активний', inactive:'Неактивний', disbanded:'Розпущено',
    scheduled:'Заплановано', completed:'Завершено', cancelled:'Скасовано',
    expired:'Закінчено', terminated:'Розірвано', confirmed:'Підтверджено',
    registered:'Зареєстровано', win:'Перемога', loss:'Поразка', draw:'Нічия',
    substitute:'Запасний', benched:'На лаві', stand_in:'Підміна', loan:'Оренда', tryout:'Пробний',
    present:'Присутній', absent:'Відсутній', excused:'З причини',
    repair:'Ремонт', decommissioned:'Списано',
  };
  const cls = COLOR[status] || 'gray';
  const label = LABEL[status] || status;
  return `<span class="badge badge-${cls}">${label}</span>`;
}

export function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('uk-UA', { day:'2-digit', month:'2-digit', year:'numeric' });
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
