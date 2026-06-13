import { api, downloadCSV, emptyState, datePreset, DATE_PRESETS } from '../main.js';
import { esc, fmtDate } from './dashboard.js';
import Chart from 'chart.js/auto';

let activeTab = 'standings';
let disciplineId = '';
let dateKey = '';
const charts = {};

// Звіти, які мають розподіл по іграх (дисциплінах)
const DISC_TABS = ['standings', 'kda'];
// Звіти з фільтром періоду
const DATE_TABS = ['match-results'];

export async function renderReports(container) {
  let disciplines = [];
  try { disciplines = (await api('/disciplines?limit=100&sort=name&order=asc')).data || []; } catch (_) {}

  container.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;align-items:center">
      ${[
        ['standings','Рейтинг команд'],
        ['kda','KDA гравців'],
        ['match-results','Результати матчів'],
        ['achievements','Досягнення'],
      ].map(([k,l]) => `<button class="btn btn-outline ${activeTab===k?'btn-active-tab':''}" data-tab="${k}">${l}</button>`).join('')}
      <select class="form-select" id="fReportDisc" style="width:180px;margin-left:auto">
        <option value="">Всі ігри</option>
        ${disciplines.map(d => `<option value="${d.discipline_id}" ${String(disciplineId)===String(d.discipline_id)?'selected':''}>${esc(d.name)}</option>`).join('')}
      </select>
      <select class="form-select" id="fReportDate" style="width:170px;margin-left:auto">
        ${DATE_PRESETS.map(([v,l]) => `<option value="${v}" ${dateKey===v?'selected':''}>${l}</option>`).join('')}
      </select>
    </div>
    <div id="reportContent"></div>
  `;

  // highlight active tab + показуємо фільтр гри лише для релевантних вкладок
  const updateTabStyles = () => {
    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.style.background = btn.dataset.tab === activeTab ? 'var(--accent-dim)' : '';
      btn.style.borderColor = btn.dataset.tab === activeTab ? 'var(--accent)' : '';
      btn.style.color = btn.dataset.tab === activeTab ? 'var(--accent)' : '';
    });
    container.querySelector('#fReportDisc').style.display = DISC_TABS.includes(activeTab) ? '' : 'none';
    container.querySelector('#fReportDate').style.display = DATE_TABS.includes(activeTab) ? '' : 'none';
  };
  updateTabStyles();

  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => {
      activeTab = btn.dataset.tab;
      updateTabStyles();
      loadReport(container.querySelector('#reportContent'));
    };
  });

  container.querySelector('#fReportDisc').onchange = (e) => {
    disciplineId = e.target.value;
    loadReport(container.querySelector('#reportContent'));
  };

  container.querySelector('#fReportDate').onchange = (e) => {
    dateKey = e.target.value;
    loadReport(container.querySelector('#reportContent'));
  };

  loadReport(container.querySelector('#reportContent'));
}

function discQuery(prefix = '?') {
  return disciplineId ? `${prefix}discipline_id=${disciplineId}` : '';
}

// Рядок-заголовок таблиці з кнопкою CSV-експорту поточного вигляду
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
  // destroy old charts
  Object.values(charts).forEach(c => c.destroy());
  Object.keys(charts).forEach(k => delete charts[k]);

  el.innerHTML = '<div class="spinner"></div>';

  try {
    if (activeTab === 'standings') await renderStandings(el);
    else if (activeTab === 'kda') await renderKda(el);
    else if (activeTab === 'match-results') await renderMatchResults(el);
    else if (activeTab === 'achievements') await renderAchievements(el);
  } catch (err) {
    el.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

async function renderStandings(el) {
  const rows = await api(`/reports/standings${discQuery()}`);
  if (!rows.length) { el.innerHTML = emptyState({ icon: '📊', title: 'Немає даних для звіту', hint: disciplineId ? 'Спробуйте обрати іншу гру або скиньте фільтр дисципліни.' : 'Дані з’являться після завершення матчів і турнірів.' }); return; }

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Win Rate команд (%)</div>
        <canvas id="chartWinRate" height="260"></canvas>
      </div>
      <div class="chart-card">
        <div class="chart-title">Prize earned ($)</div>
        <canvas id="chartPrize" height="260"></canvas>
      </div>
    </div>
    ${tableHeader('Таблиця рейтингу', 'expStandings')}
    <div class="table-wrapper" style="margin-top:12px"><table>
      <thead><tr>
        ${Object.keys(rows[0]).map(k=>`<th>${k}</th>`).join('')}
      </tr></thead>
      <tbody>
        ${rows.map((r,i)=>`<tr>
          ${Object.entries(r).map(([k,v])=>{
            if (k==='final_place'||k==='place') return `<td>${medalCell(v)}</td>`;
            if (k==='win_rate'||k==='wins') return `<td style="color:var(--accent);font-weight:600">${v??'—'}</td>`;
            return `<td>${v??'—'}</td>`;
          }).join('')}
        </tr>`).join('')}
      </tbody>
    </table></div>
  `;

  // Chart: win rate
  const labels = rows.slice(0,12).map(r=>esc(r.team_name||r.name||String(r.team_id||r.participant_id)));
  const winRates = rows.slice(0,12).map(r => {
    const w = Number(r.wins || 0), l = Number(r.losses || 0);
    return (w + l) ? Number(((w / (w + l)) * 100).toFixed(1)) : 0;
  });
  const prizes = rows.slice(0,12).map(r=>Number(r.prize_earned||r.total_prize||0));

  charts.winRate = new Chart(document.getElementById('chartWinRate'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Win Rate %', data: winRates, backgroundColor: 'rgba(0,229,160,0.7)', borderColor: '#00e5a0', borderWidth: 1 }],
    },
    options: chartOpts('Win Rate %'),
  });

  charts.prize = new Chart(document.getElementById('chartPrize'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{ label: 'Prize ($)', data: prizes, backgroundColor: 'rgba(255,215,0,0.6)', borderColor: '#ffd700', borderWidth: 1 }],
    },
    options: chartOpts('Prize ($)'),
  });

  wireExport(el, 'expStandings', rows, 'team-standings.csv');
}

async function renderKda(el) {
  const rows = await api(`/reports/kda?limit=30${discQuery('&')}`);
  if (!rows.length) { el.innerHTML = emptyState({ icon: '📊', title: 'Немає даних для звіту', hint: disciplineId ? 'Спробуйте обрати іншу гру або скиньте фільтр дисципліни.' : 'Дані з’являться після завершення матчів і турнірів.' }); return; }
  const nickMap = {};
  rows.forEach(r => { nickMap[r.player_id] = r.nickname; });

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">K/D/A Топ гравців</div>
        <canvas id="chartKda" height="260"></canvas>
      </div>
      <div class="chart-card">
        <div class="chart-title">Рейтинг гравців</div>
        <canvas id="chartRating" height="260"></canvas>
      </div>
    </div>
    ${tableHeader('Таблиця KDA', 'expKda')}
    <div class="table-wrapper" style="margin-top:12px"><table>
      <thead><tr>${Object.keys(rows[0]).map(k=>`<th>${k}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr>${Object.entries(r).map(([k,v])=>{
        if (['kills','k'].includes(k)) return `<td class="kda"><span class="k">${v}</span></td>`;
        if (['deaths','d'].includes(k)) return `<td class="kda"><span class="d">${v}</span></td>`;
        if (['assists','a'].includes(k)) return `<td class="kda"><span class="a">${v}</span></td>`;
        return `<td>${v??'—'}</td>`;
      }).join('')}</tr>`).join('')}</tbody>
    </table></div>
  `;

  const top = rows.slice(0,12);
  const nicks = top.map(r=>esc(r.nickname||r.player_nick||nickMap[r.player_id]||'P'+r.player_id));

  charts.kda = new Chart(document.getElementById('chartKda'), {
    type: 'bar',
    data: {
      labels: nicks,
      datasets: [
        { label: 'Kills',   data: top.map(r=>Number(r.kills||r.k||0)),   backgroundColor:'rgba(0,229,160,0.7)' },
        { label: 'Deaths',  data: top.map(r=>Number(r.deaths||r.d||0)),  backgroundColor:'rgba(255,77,109,0.7)' },
        { label: 'Assists', data: top.map(r=>Number(r.assists||r.a||0)), backgroundColor:'rgba(255,209,102,0.7)' },
      ],
    },
    options: { ...chartOpts(), plugins: { legend: { labels: { color: '#c8cad8' } } } },
  });

  const radarTop = rows.slice(0,8);
  const radarNicks = radarTop.map(r=>esc(r.nickname||r.player_nick||nickMap[r.player_id]||'P'+r.player_id));
  charts.rating = new Chart(document.getElementById('chartRating'), {
    type: 'radar',
    data: {
      labels: radarNicks,
      datasets: [{ label: 'Rating', data: radarTop.map(r=>Number(r.rating_in_match||r.rating||0)), backgroundColor:'rgba(0,229,160,0.15)', borderColor:'#00e5a0', pointBackgroundColor:'#00e5a0' }],
    },
    options: { scales: { r: { grid: { color:'#252737' }, ticks: { color:'#ffffff', backdropColor:'transparent' }, pointLabels:{ color:'#c8cad8' } } }, plugins:{ legend:{ labels:{ color:'#c8cad8' } } } },
  });

  wireExport(el, 'expKda', rows, 'players-kda.csv');
}

async function renderMatchResults(el) {
  const dq = (() => {
    if (!dateKey) return '';
    const { from, to } = datePreset(dateKey);
    return `${from ? '&date_from=' + from : ''}${to ? '&date_to=' + to : ''}`;
  })();
  const rows = await api(`/reports/match-results?limit=30${dq}`);
  if (!rows.length) { el.innerHTML = emptyState({ icon: '📊', title: 'Немає матчів за період', hint: dateKey ? 'Спробуйте інший період або оберіть «Весь час».' : 'Результати з’являться після завершення матчів.' }); return; }

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Результати матчів (W/L/D)</div>
        <canvas id="chartStatus" height="260"></canvas>
      </div>
    </div>
    ${tableHeader('Результати матчів', 'expMatchRes')}
    <div class="table-wrapper" style="margin-top:12px"><table>
      <thead><tr>${Object.keys(rows[0]).map(k=>`<th>${k}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr>${Object.values(r).map(v=>`<td>${v??'—'}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
  `;

  let wins = 0, losses = 0, draws = 0;
  rows.forEach(r => {
    const a = Number(r.score_a ?? 0), b = Number(r.score_b ?? 0);
    if (a > b) wins++; else if (a < b) losses++; else draws++;
  });
  charts.status = new Chart(document.getElementById('chartStatus'), {
    type: 'doughnut',
    data: {
      labels: ['Перемоги', 'Поразки', 'Нічиї'],
      datasets: [{ data: [wins, losses, draws], backgroundColor: ['rgba(0,229,160,0.7)','rgba(255,77,109,0.7)','rgba(255,209,102,0.7)'] }],
    },
    options: { plugins: { legend: { labels: { color:'#c8cad8' } } } },
  });

  wireExport(el, 'expMatchRes', rows, 'match-results.csv');
}

async function renderAchievements(el) {
  const rows = await api('/reports/achievements');
  if (!rows.length) { el.innerHTML = emptyState({ icon: '📊', title: 'Немає даних для звіту', hint: disciplineId ? 'Спробуйте обрати іншу гру або скиньте фільтр дисципліни.' : 'Дані з’являться після завершення матчів і турнірів.' }); return; }

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Медалі по типу</div>
        <canvas id="chartAch" height="260"></canvas>
      </div>
    </div>
    ${tableHeader('Всі досягнення', 'expAch')}
    <div class="table-wrapper" style="margin-top:12px"><table>
      <thead><tr>${Object.keys(rows[0]).map(k=>`<th>${k}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr>${Object.values(r).map(v=>`<td>${v??'—'}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
  `;

  const medals = { gold: 0, silver: 0, bronze: 0 };
  rows.forEach(r => { if (r.medal in medals) medals[r.medal]++; });
  charts.ach = new Chart(document.getElementById('chartAch'), {
    type: 'pie',
    data: {
      labels: ['🥇 Gold', '🥈 Silver', '🥉 Bronze'],
      datasets: [{ data: [medals.gold, medals.silver, medals.bronze], backgroundColor:['rgba(255,215,0,0.8)','rgba(192,192,192,0.8)','rgba(205,127,50,0.8)'] }],
    },
    options: { plugins: { legend: { labels: { color:'#c8cad8' } } } },
  });

  wireExport(el, 'expAch', rows, 'achievements.csv');
}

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
  if (v == 2) return `<span class="medal" style="color:var(--silver)">🥈 2</span>`;
  if (v == 3) return `<span class="medal" style="color:var(--bronze)">🥉 3</span>`;
  return v ?? '—';
}
