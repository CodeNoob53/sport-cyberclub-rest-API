import { esc } from './dashboard.js';
import { api } from '../main.js';

// Рівні доступу
const L = {
  NONE: { label: '—',    style: 'color:var(--text-muted)',                          title: 'Немає доступу' },
  R:    { label: 'R',    style: 'color:var(--info);font-weight:600',                title: 'SELECT — тільки читання' },
  RW:   { label: 'R/W',  style: 'color:var(--gold);font-weight:600',               title: 'SELECT + INSERT + UPDATE (без DELETE)' },
  CRUD: { label: 'CRUD', style: 'color:var(--accent);font-weight:700',             title: 'SELECT + INSERT + UPDATE + DELETE' },
  ALL:  { label: 'ALL',  style: 'color:var(--accent);font-weight:700',             title: 'ALL PRIVILEGES — повний доступ' },
};

const ROLES = [
  { id: 'admin',           label: 'Admin',        icon: '👑' },
  { id: 'team_manager',    label: 'Team Mgr',     icon: '📋' },
  { id: 'coach',           label: 'Coach',        icon: '🎯' },
  { id: 'analyst',         label: 'Analyst',      icon: '📊' },
  { id: 'sponsor_manager', label: 'Sponsor Mgr',  icon: '🤝' },
  { id: 'player',          label: 'Player',       icon: '🎮' },
  { id: 'viewer',          label: 'Viewer',       icon: '👁' },
];

// Матриця прав — точно відповідає 04_access_rights.sql
// admin: ALL PRIVILEGES
// team_manager: SELECT * + CRUD на таблиці команд/гравців/матчів; R на решту (sponsors, training_sessions тощо)
// coach: R на players/teams/matches/contracts/roster; CRUD на training_sessions/training_attendance
// analyst: SELECT * (тільки читання всього)
// sponsor_manager: R на teams/tournaments/tournament_results; RW на sponsors; CRUD на sponsor_contracts
// player: R на teams/tournaments/training_sessions
// viewer: R на teams/tournaments
const MATRIX = [
  { group: 'Гравці та контракти' },
  { label: 'players',            admin: L.ALL,  team_manager: L.CRUD, coach: L.R,    analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'player_contracts',   admin: L.ALL,  team_manager: L.CRUD, coach: L.R,    analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'roster_memberships', admin: L.ALL,  team_manager: L.CRUD, coach: L.R,    analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'external_accounts',  admin: L.ALL,  team_manager: L.RW,   coach: L.NONE, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'player_awards',      admin: L.ALL,  team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },

  { group: 'Команди та персонал' },
  { label: 'teams',              admin: L.ALL,  team_manager: L.CRUD, coach: L.R,    analyst: L.R,    sponsor_manager: L.R,    player: L.R,    viewer: L.R    },
  { label: 'organizations',      admin: L.ALL,  team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'team_staff_assign.', admin: L.ALL,  team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'equipment',          admin: L.ALL,  team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },

  { group: 'Матчі та турніри' },
  { label: 'tournaments',        admin: L.ALL,  team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.R,    player: L.R,    viewer: L.R    },
  { label: 'tournament_particip.',admin: L.ALL, team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'tournament_results', admin: L.ALL,  team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.R,    player: L.NONE, viewer: L.NONE },
  { label: 'matches',            admin: L.ALL,  team_manager: L.CRUD, coach: L.R,    analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'match_teams',        admin: L.ALL,  team_manager: L.CRUD, coach: L.R,    analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'match_maps',         admin: L.ALL,  team_manager: L.CRUD, coach: L.NONE, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },
  { label: 'match_map_players',  admin: L.ALL,  team_manager: L.CRUD, coach: L.R,    analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },

  { group: 'Тренування' },
  { label: 'training_sessions',  admin: L.ALL,  team_manager: L.R,    coach: L.CRUD, analyst: L.R,    sponsor_manager: L.NONE, player: L.R,    viewer: L.NONE },
  { label: 'training_attendance',admin: L.ALL,  team_manager: L.R,    coach: L.CRUD, analyst: L.R,    sponsor_manager: L.NONE, player: L.NONE, viewer: L.NONE },

  { group: 'Спонсори' },
  { label: 'sponsors',           admin: L.ALL,  team_manager: L.R,    coach: L.NONE, analyst: L.R,    sponsor_manager: L.RW,   player: L.NONE, viewer: L.NONE },
  { label: 'sponsor_contracts',  admin: L.ALL,  team_manager: L.R,    coach: L.NONE, analyst: L.R,    sponsor_manager: L.CRUD, player: L.NONE, viewer: L.NONE },
];

export async function renderDemo(container) {
  container.innerHTML = `
    <div style="max-width:1000px">

      <!-- Легенда -->
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:20px;align-items:center">
        <span style="font-size:13px;color:var(--text-muted)">Позначення:</span>
        ${[
          [L.ALL,  'ALL — повний доступ (адмін)'],
          [L.CRUD, 'CRUD — SELECT + INSERT + UPDATE + DELETE'],
          [L.RW,   'R/W — SELECT + INSERT + UPDATE (без DELETE)'],
          [L.R,    'R — тільки SELECT (читання)'],
          [L.NONE, '— — немає доступу'],
        ].map(([lvl, desc]) => `
          <span style="display:flex;align-items:center;gap:6px;font-size:12px">
            <span style="min-width:38px;text-align:center;padding:2px 6px;border-radius:4px;background:var(--bg2);${lvl.style}">${lvl.label}</span>
            <span style="color:var(--text-muted)">${desc}</span>
          </span>
        `).join('')}
      </div>

      <!-- Жива перевірка доступу за ролями -->
      <div class="card" style="padding:16px 20px;margin-bottom:20px">
        <div style="font-size:14px;font-weight:600;margin-bottom:6px">
          Жива перевірка доступу (окреме MySQL-з'єднання під роллю)
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:14px">
          Оберіть роль — сервер виконає <code>SELECT</code> до кількох таблиць окремим обліковим
          записом MySQL (<code>/api/demo/role-check</code>) і поверне, де доступ дозволено, а де відхилено.
        </div>
        <div id="role-btns" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px">
          ${ROLES.map(r => `<button class="role-btn" data-role="${r.id}"
              style="padding:6px 12px;border-radius:6px;border:1px solid var(--border);background:var(--bg2);cursor:pointer;font-size:13px">
              ${r.icon} ${r.label}</button>`).join('')}
        </div>
        <div id="role-result" style="font-size:13px;color:var(--text-muted)">
          Оберіть роль вище, щоб перевірити доступ.
        </div>
      </div>

      <!-- Таблиця -->
      <div class="card" style="padding:16px 20px">
        <div style="font-size:14px;font-weight:600;margin-bottom:14px">
          Матриця прав доступу MySQL — <code>04_access_rights.sql</code>
        </div>
        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th style="min-width:180px">Таблиця</th>
                ${ROLES.map(r => `<th style="text-align:center;white-space:nowrap">${r.icon}<br><span style="font-size:11px">${r.label}</span></th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${MATRIX.map(row => {
                if (row.group) return `
                  <tr>
                    <td colspan="${ROLES.length + 1}"
                      style="padding:10px 8px 4px;font-size:11px;font-weight:700;text-transform:uppercase;
                             letter-spacing:.06em;color:var(--text-muted);background:var(--bg2)">
                      ${row.group}
                    </td>
                  </tr>`;
                return `
                  <tr>
                    <td><code style="font-size:12px">${esc(row.label)}</code></td>
                    ${ROLES.map(r => {
                      const lvl = row[r.id] || L.NONE;
                      return `<td style="text-align:center" title="${lvl.title}">
                        <span style="${lvl.style}">${lvl.label}</span>
                      </td>`;
                    }).join('')}
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div style="margin-top:12px;font-size:11px;color:var(--text-muted)">
          Джерело: <code>db/04_access_rights.sql</code> · Принцип мінімальних привілеїв (least privilege) ·
          team_manager має SELECT * (читання всіх таблиць), але модифікацію — тільки профільних
        </div>
      </div>

    </div>
  `;

  // --- Жива перевірка доступу через /api/demo/role-check ---
  const resultEl = container.querySelector('#role-result');
  const btns = container.querySelectorAll('.role-btn');

  async function checkRole(role) {
    btns.forEach(b => {
      b.style.outline = b.dataset.role === role ? '2px solid var(--accent)' : 'none';
    });
    resultEl.innerHTML = 'Перевірка…';
    try {
      const data = await api(`/demo/role-check?role=${encodeURIComponent(role)}`);
      const rows = (data.results || []).map(r => `
        <tr>
          <td><code style="font-size:12px">${esc(r.table)}</code></td>
          <td style="text-align:center">
            ${r.access
              ? '<span style="color:var(--accent);font-weight:700">✓ дозволено</span>'
              : '<span style="color:var(--danger,#e5484d);font-weight:700">✕ відхилено</span>'}
          </td>
          <td style="color:var(--text-muted);font-size:11px">
            ${r.access ? 'SELECT виконано' : esc(r.code || 'ACCESS_DENIED')}
          </td>
        </tr>`).join('');
      resultEl.innerHTML = `
        <div style="margin-bottom:8px">Активний обліковий запис MySQL:
          <code>esports_${esc(role)}</code></div>
        <div class="table-wrapper"><table>
          <thead><tr><th>Таблиця</th><th style="text-align:center">Доступ</th><th>Деталі</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>`;
    } catch (e) {
      resultEl.innerHTML = `<span style="color:var(--danger,#e5484d)">Помилка: ${esc(e.message)}.</span>
        <div style="margin-top:6px;font-size:12px;color:var(--text-muted)">
          Переконайтеся, що у <code>.env</code> задано <code>ROLE_*_PASS</code> і користувачів
          ролей створено (Розділ 4, Лістинги 4.2–4.9).</div>`;
    }
  }

  btns.forEach(b => b.addEventListener('click', () => checkRole(b.dataset.role)));
  checkRole('viewer'); // приклад одразу при відкритті
}
