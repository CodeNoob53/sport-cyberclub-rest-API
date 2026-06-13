import './style.css';
import { renderDashboard } from './pages/dashboard.js';
import { renderPlayers } from './pages/players.js';
import { renderTeams } from './pages/teams.js';
import { renderMatches } from './pages/matches.js';
import { renderTournaments } from './pages/tournaments.js';
import { renderStaff } from './pages/staff.js';
import { renderSponsors } from './pages/sponsors.js';
import { renderReports } from './pages/reports.js';

const PAGES = {
  dashboard:   { title: 'Дашборд',  render: renderDashboard },
  players:     { title: 'Гравці',   render: renderPlayers },
  teams:       { title: 'Команди',  render: renderTeams },
  matches:     { title: 'Матчі',    render: renderMatches },
  tournaments: { title: 'Турніри', render: renderTournaments },
  staff:       { title: 'Персонал', render: renderStaff },
  sponsors:    { title: 'Спонсори', render: renderSponsors },
  reports:     { title: 'Звіти',    render: renderReports },
};

function navigate(page) {
  const cfg = PAGES[page] || PAGES.dashboard;
  document.getElementById('pageTitle').textContent = cfg.title;
  const content = document.getElementById('pageContent');
  content.innerHTML = '<div class="spinner"></div>';
  cfg.render(content);
  location.hash = page;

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

const initPage = location.hash.slice(1);
navigate(PAGES[initPage] ? initPage : 'dashboard');
