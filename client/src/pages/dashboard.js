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
  const map = { active:'green', completed:'green', scheduled:'blue', cancelled:'red',
                inactive:'gray', disbanded:'red', expired:'gray', terminated:'red',
                confirmed:'green', registered:'blue', win:'green', loss:'red', draw:'yellow' };
  const cls = map[status] || 'gray';
  return `<span class="badge badge-${cls}">${status}</span>`;
}

export function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('uk-UA', { day:'2-digit', month:'2-digit', year:'numeric' });
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
