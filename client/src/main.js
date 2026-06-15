import './style.css';
import { renderDashboard } from './pages/dashboard.js';
import { renderPlayers } from './pages/players.js';
import { renderTeams } from './pages/teams.js';
import { renderMatches } from './pages/matches.js';
import { renderTournaments } from './pages/tournaments.js';
import { renderStaff } from './pages/staff.js';
import { renderSponsors } from './pages/sponsors.js';
import { renderTrainings } from './pages/trainings.js';
import { renderEquipment } from './pages/equipment.js';
import { renderReports } from './pages/reports.js';
import { renderDemo } from './pages/demo.js';

const PAGES = {
  dashboard:   { title: 'Дашборд',  render: renderDashboard },
  players:     { title: 'Гравці',   render: renderPlayers },
  teams:       { title: 'Команди',  render: renderTeams },
  matches:     { title: 'Матчі',    render: renderMatches },
  tournaments: { title: 'Турніри', render: renderTournaments },
  staff:       { title: 'Персонал', render: renderStaff },
  sponsors:    { title: 'Спонсори', render: renderSponsors },
  trainings:   { title: 'Тренування', render: renderTrainings },
  equipment:   { title: 'Обладнання', render: renderEquipment },
  reports:     { title: 'Звіти',    render: renderReports },
  demo:        { title: 'RBAC Demo', render: renderDemo },
};

function navigate(page, keepParams = false) {
  const cfg = PAGES[page] || PAGES.dashboard;
  document.getElementById('pageTitle').textContent = cfg.title;
  const content = document.getElementById('pageContent');
  content.innerHTML = '<div class="spinner"></div>';
  // При кліку в меню параметри фільтрів скидаємо; при первинному завантаженні — зберігаємо
  if (!keepParams) location.hash = page;
  cfg.render(content);

  document.querySelectorAll('.nav-link').forEach(a => {
    a.classList.toggle('active', a.dataset.page === page);
  });
}

document.querySelectorAll('.nav-link').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    navigate(a.dataset.page);
  });
});

// ── Глобальний пошук ──
(function initGlobalSearch() {
  const input = document.getElementById('globalSearch');
  const box = document.getElementById('globalSearchResults');
  if (!input || !box) return;

  let timer;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const goto = (hash) => {
    box.classList.add('hidden');
    input.value = '';
    location.hash = hash;
    const page = hash.slice(1).split('?')[0];
    navigate(PAGES[page] ? page : 'dashboard', true);
  };

  const render = ({ players = [], teams = [], tournaments = [] }) => {
    const groups = [];
    if (players.length) groups.push(`<div class="gs-group-title">Гравці</div>` +
      players.map(p => `<div class="gs-item" data-go="#players?nickname=${encodeURIComponent(p.nickname)}">
        <span class="gs-item-title">${esc(p.nickname)}</span><span class="gs-item-sub">${esc(p.full_name)}</span></div>`).join(''));
    if (teams.length) groups.push(`<div class="gs-group-title">Команди</div>` +
      teams.map(t => `<div class="gs-item" data-go="#teams?name=${encodeURIComponent(t.name)}">
        <span class="gs-item-title">${esc(t.name)}</span><span class="gs-item-sub">${esc(t.discipline)}</span></div>`).join(''));
    if (tournaments.length) groups.push(`<div class="gs-group-title">Турніри</div>` +
      tournaments.map(t => `<div class="gs-item" data-go="#tournaments?name=${encodeURIComponent(t.name)}">
        <span class="gs-item-title">${esc(t.name)}</span></div>`).join(''));
    box.innerHTML = groups.length ? groups.join('') : '<div class="gs-empty">Нічого не знайдено</div>';
    box.classList.remove('hidden');
    box.querySelectorAll('[data-go]').forEach(el => { el.onclick = () => goto(el.dataset.go); });
  };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { box.classList.add('hidden'); return; }
    timer = setTimeout(async () => {
      try {
        const data = await api(`/extras/search?q=${encodeURIComponent(q)}`);
        render(data);
      } catch (_) { box.classList.add('hidden'); }
    }, 300);
  });

  // Закриття при кліку поза пошуком
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.global-search')) box.classList.add('hidden');
  });
})();

// ── URL-стан фільтрів ──
// Hash формат: #page?key=val&key2=val2 — шарабельні посилання на зріз даних.
export function getUrlParams() {
  const h = location.hash.slice(1);
  const qi = h.indexOf('?');
  return qi === -1 ? {} : Object.fromEntries(new URLSearchParams(h.slice(qi + 1)));
}
// Записати стан у hash без перезавантаження сторінки (порожні значення відкидаємо)
export function setUrlParams(params) {
  const page = (location.hash.slice(1).split('?')[0]) || 'dashboard';
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null) q.set(k, v); });
  const qs = q.toString();
  history.replaceState(null, '', `#${page}${qs ? '?' + qs : ''}`);
}

// Modal
export function openModal(html) {
  document.getElementById('modalContent').innerHTML = html;
  document.getElementById('modal').classList.remove('hidden');
}
export function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}
document.querySelector('.modal-overlay').addEventListener('click', closeModal);
document.querySelector('.modal-close').addEventListener('click', closeModal);

// Toast
export function showToast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast${isError ? ' error' : ''}`;
  setTimeout(() => t.classList.add('hidden'), 3000);
}

// CSV export: масив об'єктів → завантаження файлу (поточний відфільтрований вигляд)
export function downloadCSV(rows, filename = 'export.csv') {
  if (!rows || !rows.length) { showToast('Немає даних для експорту', true); return; }
  const headers = Object.keys(rows[0]);
  const escape = (v) => {
    if (v == null) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [
    headers.join(','),
    ...rows.map(r => headers.map(h => escape(r[h])).join(',')),
  ].join('\r\n');
  // BOM для коректної кирилиці в Excel
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Date-range пресети → { from, to } у форматі YYYY-MM-DD (to включно — кінець дня)
export function datePreset(key) {
  const today = new Date();
  const iso = (d) => d.toISOString().split('T')[0];
  const start = new Date(today); start.setHours(0, 0, 0, 0);
  const end = new Date(today); end.setHours(23, 59, 59, 999);
  switch (key) {
    case 'today':   return { from: iso(start), to: iso(end) };
    case 'last7':   { const f = new Date(start); f.setDate(f.getDate() - 6); return { from: iso(f), to: iso(end) }; }
    case 'month':   { const f = new Date(today.getFullYear(), today.getMonth(), 1); return { from: iso(f), to: iso(end) }; }
    case 'ytd':     { const f = new Date(today.getFullYear(), 0, 1); return { from: iso(f), to: iso(end) }; }
    default:        return { from: '', to: '' };
  }
}

// Пресети для <select> (ключ → підпис)
export const DATE_PRESETS = [
  ['', 'Весь час'],
  ['today', 'Сьогодні'],
  ['last7', 'Останні 7 днів'],
  ['month', 'Поточний місяць'],
  ['ytd', 'З початку року'],
];

// Empty state з закликом до дії (Call to Action)
export function emptyState({ icon = '📭', title = 'Поки що порожньо', hint = '', actionLabel = '', actionId = '' } = {}) {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">${icon}</div>
      <div class="empty-state-title">${title}</div>
      ${hint ? `<div class="empty-state-hint">${hint}</div>` : ''}
      ${actionLabel ? `<button class="btn btn-primary btn-sm" id="${actionId}" style="margin-top:12px">${actionLabel}</button>` : ''}
    </div>`;
}

// API helpers
export async function api(path, opts = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Error'), { status: res.status });
  return data;
}

const initPage = location.hash.slice(1).split('?')[0];
navigate(PAGES[initPage] ? initPage : 'dashboard', true);
