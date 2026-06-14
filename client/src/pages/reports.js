import { api, downloadCSV, emptyState, datePreset, DATE_PRESETS } from '../main.js';
import { esc, fmtDate } from './dashboard.js';
import Chart from 'chart.js/auto';

let activeTab = 'standings';
let disciplineId = '';
let dateKey = '';
const charts = {};

// Вкладки, що мають фільтр по дисципліні
const DISC_TABS = ['standings', 'kda', 'match-results'];
// Вкладки з фільтром дати
const DATE_TABS = ['match-results'];

export async function renderReports(container) {
  let disciplines = [];
  try { disciplines = (await api('/disciplines?limit=100&sort=name&order=asc')).data || []; } catch (_) {}

  container.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;align-items:center">
      ${[
        ['standings',     'Рейтинг команд'],
        ['kda',           'KDA гравців'],
        ['match-results', 'Результати матчів'],
        ['achievements',  'Досягнення'],
      ].map(([k,l]) => `<button class="btn btn-outline" data-tab="${k}">${l}</button>`).join('')}

      <select class="form-select" id="fReportDisc" style="width:190px;margin-left:auto">
        <option value="">Всі ігри</option>
        ${disciplines.map(d => `<option value="${d.discipline_id}" ${String(disciplineId)===String(d.discipline_id)?'selected':''}>${esc(d.name)}</option>`).join('')}
      </select>
      <select class="form-select" id="fReportDate" style="width:170px">
        ${DATE_PRESETS.map(([v,l]) => `<option value="${v}" ${dateKey===v?'selected':''}>${l}</option>`).join('')}
      </select>
    </div>
    <div id="reportContent"></div>
  `;

  const updateTabStyles = () => {
    container.querySelectorAll('[data-tab]').forEach(btn => {
      const on = btn.dataset.tab === activeTab;
      btn.style.background   = on ? 'var(--accent-dim)' : '';
      btn.style.borderColor  = on ? 'var(--accent)' : '';
      btn.style.color        = on ? 'var(--accent)' : '';
    });
    container.querySelector('#fReportDisc').style.display = DISC_TABS.includes(activeTab) ? '' : 'none';
    container.querySelector('#fReportDate').style.display = DATE_TABS.includes(activeTab) ? '' : 'none';
  };
  updateTabStyles();

  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => { activeTab = btn.dataset.tab; updateTabStyles(); loadReport(container.querySelector('#reportContent')); };
  });
  container.querySelector('#fReportDisc').onchange = (e) => { disciplineId = e.target.value; loadReport(container.querySelector('#reportContent')); };
  container.querySelector('#fReportDate').onchange = (e) => { dateKey = e.target.value; loadReport(container.querySelector('#reportContent')); };

  loadReport(container.querySelector('#reportContent'));
}

function discQuery(prefix = '?') {
  return disciplineId ? `${prefix}discipline_id=${disciplineId}` : '';
}

function tableHeader(title, btnId) {
  return `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
    <div class="section-title" style="margin-bottom:0">${title}</div>
    <button class="btn btn-outline btn-sm" id="${btnId}">⤓ Експорт CSV</button>
  </div>`;
}
function wireExport(el, btnId, rows, filename) {
  const btn = el.querySelector('#' + btnId);
  if (btn) btn.onclick = () => downloadCSV(rows, filename);
}

async function loadReport(el) {
  Object.values(charts).forEach(c => c.destroy());
  Object.keys(charts).forEach(k => delete charts[k]);
  el.innerHTML = '<div class="spinner"></div>';
  try {
    if (activeTab === 'standings')     await renderStandings(el);
    else if (activeTab === 'kda')      await renderKda(el);
    else if (activeTab === 'match-results') await renderMatchResults(el);
    else if (activeTab === 'achievements')  await renderAchievements(el);
  } catch (err) {
    el.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

// ─── Рейтинг команд ────────────────────────────────────────────────────────

async function renderStandings(el) {
  const rows = await api(`/reports/standings${discQuery()}`);
  if (!rows.length) {
    el.innerHTML = emptyState({ icon: '📊', title: 'Немає даних для звіту',
      hint: disciplineId ? 'Спробуйте обрати іншу гру або скиньте фільтр дисципліни.' : 'Дані з&#39;являться після завершення матчів і турнірів.' });
    return;
  }

  // Групуємо по дисципліні, якщо не вибрана конкретна
  const byDisc = {};
  rows.forEach(r => {
    const key = r.discipline || r.game || 'Без дисципліни';
    (byDisc[key] = byDisc[key] || []).push(r);
  });
  const disciplines = Object.keys(byDisc);
  const showTabs = !disciplineId && disciplines.length > 1;

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Win Rate команд (%)</div>
        <canvas id="chartWinRate" height="260"></canvas>
      </div>
      <div class="chart-card">
        <div class="chart-title">Призові команд ($)</div>
        <canvas id="chartPrize" height="260"></canvas>
      </div>
    </div>
    ${showTabs ? `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px" id="discTabBar">
        ${disciplines.map((d,i) => `<button class="btn btn-outline btn-sm disc-tab ${i===0?'btn-tab-active':''}" data-disc="${esc(d)}">${esc(d)}</button>`).join('')}
      </div>` : ''}
    ${tableHeader('Таблиця рейтингу', 'expStandings')}
    <div id="standingsTableWrap" style="margin-top:12px"></div>
  `;

  // Функція відмальовки таблиці для обраної дисципліни
  const renderTable = (discName) => {
    const tableRows = discName ? (byDisc[discName] || []) : rows;
    document.getElementById('standingsTableWrap').innerHTML = `
      <div class="table-wrapper"><table>
        <thead><tr>
          ${!disciplineId ? '<th>Дисципліна</th>' : ''}
          <th>Команда</th><th>Матчів</th><th>Перемог</th><th>Поразок</th><th>Win %</th><th>Призові</th>
        </tr></thead>
        <tbody>
          ${tableRows.map(r => {
            const w = Number(r.wins || 0), l = Number(r.losses || 0);
            const total = w + l;
            const wrNum = total ? (w / total) * 100 : null;
            const wrStr = wrNum !== null ? wrNum.toFixed(1) : '—';
            return `<tr>
              ${!disciplineId ? `<td><span class="badge badge-blue">${esc(r.discipline || r.game || '—')}</span></td>` : ''}
              <td style="font-weight:600">${esc(r.team_name || r.name || '—')}</td>
              <td>${total}</td>
              <td style="color:var(--accent)">${w}</td>
              <td style="color:var(--danger)">${l}</td>
              <td style="font-weight:600;color:${wrNum !== null && wrNum >= 50 ? 'var(--accent)' : wrNum !== null ? 'var(--danger)' : 'var(--text-muted)'}">${wrStr}${wrNum !== null ? '%' : ''}</td>
              <td style="color:var(--gold)">$${Number(r.prize_earned || r.total_prize || 0).toLocaleString()}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table></div>`;
  };

  // Початковий рендер
  renderTable(showTabs ? disciplines[0] : null);

  if (showTabs) {
    document.getElementById('discTabBar').querySelectorAll('.disc-tab').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.disc-tab').forEach(b => b.classList.remove('btn-tab-active'));
        btn.classList.add('btn-tab-active');
        renderTable(btn.dataset.disc);
      };
    });
  }

  // Графіки — по всіх командах (перші 12)
  const top12 = rows.slice(0, 12);
  const labels = top12.map(r => esc(r.team_name || r.name || '?'));
  const winRates = top12.map(r => {
    const w = Number(r.wins || 0), l = Number(r.losses || 0);
    return (w + l) ? Number(((w / (w + l)) * 100).toFixed(1)) : 0;
  });
  const prizes = top12.map(r => Number(r.prize_earned || r.total_prize || 0));

  charts.winRate = new Chart(document.getElementById('chartWinRate'), {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Win Rate %', data: winRates, backgroundColor: 'rgba(0,229,160,0.7)', borderColor: '#00e5a0', borderWidth: 1 }] },
    options: chartOpts('Win Rate %'),
  });
  charts.prize = new Chart(document.getElementById('chartPrize'), {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Prize ($)', data: prizes, backgroundColor: 'rgba(255,215,0,0.6)', borderColor: '#ffd700', borderWidth: 1 }] },
    options: chartOpts('Prize ($)'),
  });

  wireExport(el, 'expStandings', rows, 'team-standings.csv');
}

// ─── KDA гравців ───────────────────────────────────────────────────────────

async function renderKda(el) {
  const rows = await api(`/reports/kda?limit=30${discQuery('&')}`);
  if (!rows.length) {
    el.innerHTML = emptyState({ icon: '📊', title: 'Немає даних для звіту',
      hint: disciplineId ? 'Спробуйте обрати іншу гру або скиньте фільтр дисципліни.' : 'Дані з&#39;являться після завершення матчів і турнірів.' });
    return;
  }

  // Групуємо по дисципліні для вкладок
  const byDisc = {};
  rows.forEach(r => { const k = r.discipline || '—'; (byDisc[k] = byDisc[k] || []).push(r); });
  const disciplines = Object.keys(byDisc);
  const showTabs = !disciplineId && disciplines.length > 1;

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">K/D/A Топ гравців${disciplineId ? '' : ' (загально)'}</div>
        <canvas id="chartKda" height="260"></canvas>
      </div>
      <div class="chart-card">
        <div class="chart-title">Рейтинг гравців</div>
        <canvas id="chartRating" height="260"></canvas>
      </div>
    </div>
    ${showTabs ? `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px" id="kdaTabBar">
        <button class="btn btn-outline btn-sm disc-tab btn-tab-active" data-disc="">Всі</button>
        ${disciplines.map(d => `<button class="btn btn-outline btn-sm disc-tab" data-disc="${esc(d)}">${esc(d)}</button>`).join('')}
      </div>` : ''}
    ${tableHeader('Таблиця KDA', 'expKda')}
    <div id="kdaTableWrap" style="margin-top:12px"></div>
  `;

  const renderKdaTable = (discFilter) => {
    const tableRows = discFilter ? (byDisc[discFilter] || []) : rows;
    document.getElementById('kdaTableWrap').innerHTML = `
      <div class="table-wrapper"><table>
        <thead><tr>
          ${!disciplineId ? '<th>Гра</th>' : ''}
          <th>Гравець</th><th>Команда</th>
          <th style="color:var(--accent)">K</th>
          <th style="color:var(--danger)">D</th>
          <th style="color:var(--gold)">A</th>
          <th>KDA</th><th>Рейтинг</th>
        </tr></thead>
        <tbody>${tableRows.map(r => `<tr>
          ${!disciplineId ? `<td><span class="badge badge-blue">${esc(r.discipline || '—')}</span></td>` : ''}
          <td style="font-weight:600">${esc(r.nickname || r.player_nick || '—')}</td>
          <td>${esc(r.team || '—')}</td>
          <td class="kda"><span class="k">${r.kills ?? 0}</span></td>
          <td class="kda"><span class="d">${r.deaths ?? 0}</span></td>
          <td class="kda"><span class="a">${r.assists ?? 0}</span></td>
          <td style="font-weight:700;color:var(--accent)">${r.kda ?? '—'}</td>
          <td>${r.rating ?? '—'}</td>
        </tr>`).join('')}</tbody>
      </table></div>`;
  };

  renderKdaTable('');

  if (showTabs) {
    document.getElementById('kdaTabBar').querySelectorAll('.disc-tab').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('#kdaTabBar .disc-tab').forEach(b => b.classList.remove('btn-tab-active'));
        btn.classList.add('btn-tab-active');
        renderKdaTable(btn.dataset.disc);
      };
    });
  }

  const top12 = rows.slice(0, 12);
  const nicks = top12.map(r => esc(r.nickname || r.player_nick || 'P' + r.player_id));
  charts.kda = new Chart(document.getElementById('chartKda'), {
    type: 'bar',
    data: {
      labels: nicks,
      datasets: [
        { label: 'Kills',   data: top12.map(r => Number(r.kills   || 0)), backgroundColor: 'rgba(0,229,160,0.7)' },
        { label: 'Deaths',  data: top12.map(r => Number(r.deaths  || 0)), backgroundColor: 'rgba(255,77,109,0.7)' },
        { label: 'Assists', data: top12.map(r => Number(r.assists || 0)), backgroundColor: 'rgba(255,209,102,0.7)' },
      ],
    },
    options: { ...chartOpts(), plugins: { legend: { labels: { color: '#c8cad8' } } } },
  });

  const rad8 = rows.slice(0, 8);
  const radNicks = rad8.map(r => esc(r.nickname || r.player_nick || 'P' + r.player_id));
  charts.rating = new Chart(document.getElementById('chartRating'), {
    type: 'radar',
    data: {
      labels: radNicks,
      datasets: [{ label: 'Rating', data: rad8.map(r => Number(r.rating_in_match || r.rating || 0)), backgroundColor: 'rgba(0,229,160,0.15)', borderColor: '#00e5a0', pointBackgroundColor: '#00e5a0' }],
    },
    options: { scales: { r: { grid: { color: '#252737' }, ticks: { color: '#fff', backdropColor: 'transparent' }, pointLabels: { color: '#c8cad8' } } }, plugins: { legend: { labels: { color: '#c8cad8' } } } },
  });

  wireExport(el, 'expKda', rows, 'players-kda.csv');
}

// ─── Результати матчів ─────────────────────────────────────────────────────

async function renderMatchResults(el) {
  const dq = (() => {
    if (!dateKey) return '';
    const { from, to } = datePreset(dateKey);
    return `${from ? '&date_from=' + from : ''}${to ? '&date_to=' + to : ''}`;
  })();
  // discipline_id в match-results фільтруємо через tournament назву — або через join по discipline
  const discParam = disciplineId ? `&discipline_id=${disciplineId}` : '';
  const rows = await api(`/reports/match-results?limit=50${dq}${discParam}`);
  if (!rows.length) {
    el.innerHTML = emptyState({ icon: '📊', title: 'Немає матчів за цей период',
      hint: (dateKey || disciplineId) ? 'Спробуйте інший фільтр або скиньте на «Всі».' : 'Результати з&#39;являться після завершення матчів.' });
    return;
  }

  // Підрахунок W/L/D
  let wins = 0, losses = 0, draws = 0;
  rows.forEach(r => {
    const a = Number(r.score_a ?? 0), b = Number(r.score_b ?? 0);
    if (a > b) wins++; else if (a < b) losses++; else draws++;
  });

  // Групуємо матчі по дисципліні → турніру
  const byTournament = {};
  rows.forEach(r => {
    const discLabel = r.discipline ? `[${r.discipline}] ` : '';
    const k = discLabel + (r.tournament || 'Без турніру');
    (byTournament[k] = byTournament[k] || []).push(r);
  });

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Результати матчів (W / L / D)</div>
        <canvas id="chartStatus" height="260"></canvas>
      </div>
      <div class="chart-card" style="display:flex;flex-direction:column;justify-content:center;gap:14px;padding:20px">
        <div style="font-size:13px;color:var(--text-muted)">Всього матчів</div>
        <div style="font-size:32px;font-weight:700;color:var(--text-heading)">${rows.length}</div>
        <div style="display:flex;gap:10px">
          <span class="badge badge-green" style="font-size:13px">W: ${wins}</span>
          <span class="badge badge-red" style="font-size:13px">L: ${losses}</span>
          ${draws ? `<span class="badge badge-yellow" style="font-size:13px">D: ${draws}</span>` : ''}
        </div>
        <div style="font-size:14px;color:var(--accent);font-weight:600">Win Rate: ${rows.length ? ((wins / rows.length) * 100).toFixed(1) : 0}%</div>
      </div>
    </div>
    ${tableHeader('Результати матчів', 'expMatchRes')}
    <div style="margin-top:12px">
      ${Object.entries(byTournament).map(([tour, tRows]) => `
        <div style="font-size:11px;color:var(--text-muted);margin:14px 0 6px;text-transform:uppercase;letter-spacing:.04em">
          🏆 ${esc(tour)} <span style="color:var(--border)">(${tRows.length} матчів)</span>
        </div>
        <div class="table-wrapper" style="margin-bottom:8px"><table>
          <thead><tr><th>Дата</th><th>Стадія</th><th>Best of</th><th>Рахунок A</th><th>Рахунок B</th><th>Переможець</th></tr></thead>
          <tbody>${tRows.map(r => {
            const a = Number(r.score_a ?? 0), b = Number(r.score_b ?? 0);
            const cls = a > b ? 'var(--accent)' : a < b ? 'var(--danger)' : 'var(--gold)';
            return `<tr>
              <td>${fmtDate(r.match_date)}</td>
              <td>${esc(r.stage || '—')}</td>
              <td>${r.best_of ? 'BO' + r.best_of : '—'}</td>
              <td style="font-weight:700;color:${cls}">${a}</td>
              <td style="font-weight:700;color:${a > b ? 'var(--danger)' : a < b ? 'var(--accent)' : 'var(--gold)'}">${b}</td>
              <td>${esc(r.winner || (a > b ? r.team_a : a < b ? r.team_b : 'Нічия') || '—')}</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>`).join('')}
    </div>
  `;

  charts.status = new Chart(document.getElementById('chartStatus'), {
    type: 'doughnut',
    data: {
      labels: ['Перемоги', 'Поразки', 'Нічиї'],
      datasets: [{ data: [wins, losses, draws], backgroundColor: ['rgba(0,229,160,0.7)', 'rgba(255,77,109,0.7)', 'rgba(255,209,102,0.7)'] }],
    },
    options: { plugins: { legend: { labels: { color: '#c8cad8' } } } },
  });

  wireExport(el, 'expMatchRes', rows, 'match-results.csv');
}

// ─── Досягнення ────────────────────────────────────────────────────────────

async function renderAchievements(el) {
  const rows = await api('/reports/achievements');
  if (!rows.length) {
    el.innerHTML = emptyState({ icon: '🏅', title: 'Немає досягнень', hint: 'Дані з&#39;являться після реєстрації досягнень організації.' });
    return;
  }

  // Групуємо по типу медалі і по організації
  const medals = { gold: 0, silver: 0, bronze: 0, other: 0 };
  rows.forEach(r => { const m = r.medal; if (m in medals) medals[m]++; else medals.other++; });

  // Групуємо по організації
  const byOrg = {};
  rows.forEach(r => { const k = r.organization || r.org_name || 'Клуб'; (byOrg[k] = byOrg[k] || []).push(r); });

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Медалі по типу</div>
        <canvas id="chartAch" height="260"></canvas>
      </div>
      <div class="chart-card" style="display:flex;flex-direction:column;justify-content:center;gap:14px;padding:20px">
        <div style="font-size:13px;color:var(--text-muted)">Разом досягнень</div>
        <div style="font-size:32px;font-weight:700;color:var(--text-heading)">${rows.length}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${medals.gold   ? `<span class="badge" style="background:rgba(255,215,0,.15);color:#ffd700">🥇 ${medals.gold}</span>`   : ''}
          ${medals.silver ? `<span class="badge" style="background:rgba(192,192,192,.15);color:#c0c0c0">🥈 ${medals.silver}</span>` : ''}
          ${medals.bronze ? `<span class="badge" style="background:rgba(205,127,50,.15);color:#cd7f32">🥉 ${medals.bronze}</span>` : ''}
          ${medals.other  ? `<span class="badge badge-gray">Інші: ${medals.other}</span>` : ''}
        </div>
      </div>
    </div>
    ${tableHeader('Всі досягнення', 'expAch')}
    <div style="margin-top:12px">
      ${Object.entries(byOrg).map(([org, aRows]) => `
        <div style="font-size:11px;color:var(--text-muted);margin:14px 0 6px;text-transform:uppercase;letter-spacing:.04em">
          🏢 ${esc(org)}
        </div>
        <div class="table-wrapper" style="margin-bottom:8px"><table>
          <thead><tr>${Object.keys(aRows[0]).map(k => `<th>${k}</th>`).join('')}</tr></thead>
          <tbody>${aRows.map(r => `<tr>${Object.entries(r).map(([k, v]) => {
            if (k === 'medal') {
              const map = { gold: '🥇', silver: '🥈', bronze: '🥉' };
              return `<td>${(map[v] || '') + ' ' + (v ?? '—')}</td>`;
            }
            if (k === 'final_place' || k === 'place') return `<td>${medalCell(v)}</td>`;
            return `<td>${v ?? '—'}</td>`;
          }).join('')}</tr>`).join('')}</tbody>
        </table></div>`).join('')}
    </div>
  `;

  charts.ach = new Chart(document.getElementById('chartAch'), {
    type: 'pie',
    data: {
      labels: ['🥇 Gold', '🥈 Silver', '🥉 Bronze', 'Інші'],
      datasets: [{ data: [medals.gold, medals.silver, medals.bronze, medals.other], backgroundColor: ['rgba(255,215,0,0.8)', 'rgba(192,192,192,0.8)', 'rgba(205,127,50,0.8)', 'rgba(100,100,120,0.6)'] }],
    },
    options: { plugins: { legend: { labels: { color: '#c8cad8' } } } },
  });

  wireExport(el, 'expAch', rows, 'achievements.csv');
}

// ─── Утиліти ───────────────────────────────────────────────────────────────

function chartOpts(yLabel = '') {
  return {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: '#6b6e85', maxRotation: 45 }, grid: { color: '#252737' } },
      y: { ticks: { color: '#6b6e85' }, grid: { color: '#252737' }, title: yLabel ? { display: true, text: yLabel, color: '#6b6e85' } : {} },
    },
  };
}

function medalCell(v) {
  if (v == 1) return `<span class="medal" style="color:var(--gold)">🥇 1</span>`;
  if (v == 2) return `<span class="medal" style="color:#c0c0c0">🥈 2</span>`;
  if (v == 3) return `<span class="medal" style="color:#cd7f32">🥉 3</span>`;
  return v ?? '—';
}
