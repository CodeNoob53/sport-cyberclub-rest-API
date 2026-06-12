import { api } from '../main.js';
import { esc, fmtDate } from './dashboard.js';
import Chart from 'chart.js/auto';

let activeTab = 'standings';
const charts = {};

export async function renderReports(container) {
  container.innerHTML = `
    <div style="display:flex;gap:8px;margin-bottom:20px;flex-wrap:wrap">
      ${[
        ['standings','Рейтинг команд'],
        ['kda','KDA гравців'],
        ['match-results','Результати матчів'],
        ['achievements','Досягнення'],
      ].map(([k,l]) => `<button class="btn btn-outline ${activeTab===k?'btn-active-tab':''}" data-tab="${k}">${l}</button>`).join('')}
    </div>
    <div id="reportContent"></div>
  `;

  // highlight active tab
  const updateTabStyles = () => {
    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.style.background = btn.dataset.tab === activeTab ? 'var(--accent-dim)' : '';
      btn.style.borderColor = btn.dataset.tab === activeTab ? 'var(--accent)' : '';
      btn.style.color = btn.dataset.tab === activeTab ? 'var(--accent)' : '';
    });
  };
  updateTabStyles();

  container.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => {
      activeTab = btn.dataset.tab;
      updateTabStyles();
      loadReport(container.querySelector('#reportContent'));
    };
  });

  loadReport(container.querySelector('#reportContent'));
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
  const rows = await api('/reports/standings');
  if (!rows.length) { el.innerHTML = '<div class="empty">Немає даних</div>'; return; }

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
    <div class="section-title">Таблиця рейтингу</div>
    <div class="table-wrapper"><table>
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
}

async function renderKda(el) {
  const rows = await api('/reports/kda?limit=30');
  if (!rows.length) { el.innerHTML = '<div class="empty">Немає даних</div>'; return; }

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
    <div class="section-title">Таблиця KDA</div>
    <div class="table-wrapper"><table>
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
  const nicks = top.map(r=>esc(r.nickname||r.player_nick||String(r.player_id)));

  charts.kda = new Chart(document.getElementById('chartKda'), {
    type: 'bar',
    data: {
      labels: nicks,
      datasets: [
        { label: 'Kills', data: top.map(r=>r.kills||r.k||0), backgroundColor:'rgba(0,229,160,0.7)' },
        { label: 'Deaths', data: top.map(r=>r.deaths||r.d||0), backgroundColor:'rgba(255,77,109,0.7)' },
        { label: 'Assists', data: top.map(r=>r.assists||r.a||0), backgroundColor:'rgba(255,209,102,0.7)' },
      ],
    },
    options: { ...chartOpts(), plugins: { legend: { labels: { color: '#c8cad8' } } } },
  });

  charts.rating = new Chart(document.getElementById('chartRating'), {
    type: 'radar',
    data: {
      labels: nicks.slice(0,8),
      datasets: [{ label: 'Rating', data: top.slice(0,8).map(r=>Number(r.rating||0)), backgroundColor:'rgba(0,229,160,0.15)', borderColor:'#00e5a0', pointBackgroundColor:'#00e5a0' }],
    },
    options: { scales: { r: { grid: { color:'#252737' }, ticks: { color:'#6b6e85' }, pointLabels:{ color:'#c8cad8' } } }, plugins:{ legend:{ labels:{ color:'#c8cad8' } } } },
  });
}

async function renderMatchResults(el) {
  const rows = await api('/reports/match-results?limit=30');
  if (!rows.length) { el.innerHTML = '<div class="empty">Немає даних</div>'; return; }

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Матчі по статусу</div>
        <canvas id="chartStatus" height="260"></canvas>
      </div>
    </div>
    <div class="section-title">Результати матчів</div>
    <div class="table-wrapper"><table>
      <thead><tr>${Object.keys(rows[0]).map(k=>`<th>${k}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr>${Object.values(r).map(v=>`<td>${v??'—'}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
  `;

  const statuses = {};
  rows.forEach(r => { const s = r.status||'unknown'; statuses[s]=(statuses[s]||0)+1; });
  charts.status = new Chart(document.getElementById('chartStatus'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(statuses),
      datasets: [{ data: Object.values(statuses), backgroundColor: ['rgba(0,229,160,0.7)','rgba(77,159,255,0.7)','rgba(255,77,109,0.7)'] }],
    },
    options: { plugins: { legend: { labels: { color:'#c8cad8' } } } },
  });
}

async function renderAchievements(el) {
  const rows = await api('/reports/achievements');
  if (!rows.length) { el.innerHTML = '<div class="empty">Немає даних</div>'; return; }

  el.innerHTML = `
    <div class="charts-grid" style="margin-bottom:20px">
      <div class="chart-card">
        <div class="chart-title">Досягнення по категоріях</div>
        <canvas id="chartAch" height="260"></canvas>
      </div>
    </div>
    <div class="section-title">Всі досягнення</div>
    <div class="table-wrapper"><table>
      <thead><tr>${Object.keys(rows[0]).map(k=>`<th>${k}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>`<tr>${Object.values(r).map(v=>`<td>${v??'—'}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
  `;

  const cats = {};
  rows.forEach(r => { const c=r.category||'other'; cats[c]=(cats[c]||0)+1; });
  charts.ach = new Chart(document.getElementById('chartAch'), {
    type: 'pie',
    data: {
      labels: Object.keys(cats),
      datasets: [{ data: Object.values(cats), backgroundColor:['rgba(0,229,160,0.7)','rgba(77,159,255,0.7)','rgba(255,209,102,0.7)','rgba(255,77,109,0.7)'] }],
    },
    options: { plugins: { legend: { labels: { color:'#c8cad8' } } } },
  });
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
