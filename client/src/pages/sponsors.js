import { api, openModal, closeModal, showToast, downloadCSV, emptyState } from '../main.js';
import { statusBadge, fmtDate, esc } from './dashboard.js';

let state = { page: 1, limit: 16, company_name: '' };

function debounce(fn, ms = 350) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export async function renderSponsors(container) {
  container.innerHTML = `
    <div class="filter-bar" style="flex-wrap:wrap;gap:8px">
      <input class="form-input" style="width:240px" id="fName" placeholder="Пошук за компанією..." value="${esc(state.company_name)}">
      <button class="btn btn-outline" id="btnExport">⤓ CSV</button>
      <button class="btn btn-outline" id="btnAdd">+ Додати спонсора</button>
    </div>
    <div id="sponsorsGrid" class="card-grid"></div>
    <div id="sponsorsPagination" class="pagination"></div>
  `;

  const applyFilters = () => {
    state.company_name = container.querySelector('#fName').value;
    state.page = 1;
    loadSponsors(container);
  };
  container.querySelector('#fName').oninput = debounce(applyFilters);
  container.querySelector('#btnAdd').onclick = () => showSponsorForm(null, container);
  container.querySelector('#btnExport').onclick = async () => {
    try {
      const data = await api(`/sponsors?limit=1000${state.company_name ? '&company_name=' + encodeURIComponent(state.company_name) : ''}`);
      const rows = (data.data || []).map(s => ({
        sponsor_id: s.sponsor_id, company_name: s.company_name, industry: s.industry || '',
        contact_person: s.contact_person || '', contact_email: s.contact_email || '',
      }));
      downloadCSV(rows, 'sponsors.csv');
    } catch (e) { showToast(e.message, true); }
  };

  loadSponsors(container);
}

async function loadSponsors(container) {
  const grid = container.querySelector('#sponsorsGrid');
  grid.innerHTML = '<div class="spinner"></div>';
  try {
    const q = new URLSearchParams({ page: state.page, limit: state.limit });
    if (state.company_name) q.set('company_name', state.company_name);
    const data = await api(`/sponsors?${q}`);

    if (!data.data.length) {
      grid.innerHTML = emptyState({
        icon: '🤝',
        title: state.company_name ? 'Спонсорів не знайдено' : 'Список спонсорів порожній',
        hint: state.company_name ? 'Спробуйте інший запит пошуку.' : 'Додайте першого спонсора клубу.',
        actionLabel: state.company_name ? '' : '+ Додати спонсора',
        actionId: 'emptyAddSponsor',
      });
      const b = grid.querySelector('#emptyAddSponsor');
      if (b) b.onclick = () => showSponsorForm(null, container);
    } else {
      const activeContracts = s => (s.sponsor_contracts || []).filter(c => c.status === 'active');
      grid.innerHTML = `<div class="table-wrapper"><table>
        <thead><tr>
          <th>Компанія</th><th>Галузь</th><th>Контакт</th><th>Email</th><th>Активних контрактів</th>
        </tr></thead>
        <tbody>
          ${data.data.map(s => `
            <tr data-id="${s.sponsor_id}" style="cursor:pointer">
              <td style="font-weight:600">${esc(s.company_name)}</td>
              <td>${esc(s.industry || '—')}</td>
              <td>${esc(s.contact_person || '—')}</td>
              <td style="font-size:12px">${s.contact_email ? `<a href="mailto:${esc(s.contact_email)}" onclick="event.stopPropagation()">${esc(s.contact_email)}</a>` : '—'}</td>
              <td>${activeContracts(s).length ? `<span class="badge badge-green">${activeContracts(s).length}</span>` : '—'}</td>
            </tr>`).join('')}
        </tbody>
      </table></div>`;
      grid.querySelectorAll('tr[data-id]').forEach(row => {
        row.onclick = () => showSponsorDetail(row.dataset.id, container);
      });
    }

    renderPagination(container.querySelector('#sponsorsPagination'), data.total, data.page, state.limit, (p) => {
      state.page = p;
      loadSponsors(container);
    });
  } catch (err) {
    grid.innerHTML = `<div class="error-box">${err.message}</div>`;
  }
}

async function showSponsorDetail(id, container) {
  try {
    const [s, contractsData, teamsData] = await Promise.all([
      api(`/sponsors/${id}`),
      api(`/sponsor-contracts?sponsor_id=${id}&limit=50`).catch(() => ({ data: [] })),
      api('/teams?limit=100').catch(() => ({ data: [] })),
    ]);
    const contracts = contractsData.data || [];
    const teamMap = {};
    (teamsData.data || []).forEach(t => { teamMap[t.team_id] = t.name; });

    openModal(`
      <div class="modal-title">&#127970; ${esc(s.company_name)}</div>
      <div style="display:grid;grid-template-columns:auto 1fr;gap:8px 16px;font-size:13px;margin-bottom:16px">
        <span style="color:var(--text-muted)">Галузь:</span><span>${esc(s.industry||'—')}</span>
        <span style="color:var(--text-muted)">Контакт:</span><span>${esc(s.contact_person||'—')}</span>
        <span style="color:var(--text-muted)">Email:</span><span>${esc(s.contact_email||'—')}</span>
      </div>
      ${contracts.length ? `
        <div class="section-title" style="font-size:11px;margin-bottom:8px">КОНТРАКТИ</div>
        <div class="table-wrapper" style="margin-bottom:16px"><table>
          <thead><tr><th>Команда</th><th>Сума</th><th>Період</th><th>Статус</th></tr></thead>
          <tbody>
            ${contracts.map(c => `
              <tr>
                <td>${esc(teamMap[c.team_id] || 'Команда #' + c.team_id)}</td>
                <td>$${Number(c.amount).toLocaleString()}</td>
                <td>${fmtDate(c.start_date)} – ${fmtDate(c.end_date)}</td>
                <td>${statusBadge(c.status)}</td>
              </tr>`).join('')}
          </tbody>
        </table></div>` : '<div style="color:var(--text-muted);font-size:12px;margin-bottom:16px">Контрактів немає</div>'}
      <div style="display:flex;gap:8px">
        <button class="btn btn-outline btn-sm" id="modalEdit">Редагувати</button>
        <button class="btn btn-danger btn-sm" id="modalDelete">Видалити</button>
      </div>
    `);
    document.getElementById('modalEdit').onclick = () => { closeModal(); showSponsorForm(s, container); };
    document.getElementById('modalDelete').onclick = async () => {
      if (!confirm(`Видалити спонсора ${s.company_name}?`)) return;
      try {
        await api(`/sponsors/${id}`, { method: 'DELETE' });
        closeModal(); showToast('Спонсора видалено'); loadSponsors(container);
      } catch (e) { showToast(e.message, true); }
    };
  } catch (err) { showToast(err.message, true); }
}

function showSponsorForm(sponsor, container) {
  const isEdit = !!sponsor;
  openModal(`
    <div class="modal-title">${isEdit ? 'Редагувати спонсора' : 'Новий спонсор'}</div>
    <div id="formError" class="error-box" style="display:none"></div>
    <div class="form-group">
      <label class="form-label">Назва компанії *</label>
      <input class="form-input" id="fcName" value="${esc(sponsor?.company_name||'')}">
    </div>
    <div class="form-group">
      <label class="form-label">Галузь</label>
      <input class="form-input" id="fcIndustry" value="${esc(sponsor?.industry||'')}" placeholder="напр. Gaming peripherals">
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Контактна особа</label>
        <input class="form-input" id="fcPerson" value="${esc(sponsor?.contact_person||'')}">
      </div>
      <div class="form-group">
        <label class="form-label">Email</label>
        <input class="form-input" id="fcEmail" value="${esc(sponsor?.contact_email||'')}">
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:4px">
      <button class="btn btn-primary" id="btnSave">${isEdit ? 'Зберегти' : 'Створити'}</button>
      <button class="btn btn-outline" onclick="document.querySelector('.modal-close').click()">Скасувати</button>
    </div>
  `);
  document.getElementById('btnSave').onclick = async () => {
    const body = {
      company_name: document.getElementById('fcName').value.trim(),
      industry: document.getElementById('fcIndustry').value.trim() || undefined,
      contact_person: document.getElementById('fcPerson').value.trim() || undefined,
      contact_email: document.getElementById('fcEmail').value.trim() || undefined,
    };
    const errEl = document.getElementById('formError');
    try {
      if (isEdit) {
        await api(`/sponsors/${sponsor.sponsor_id}`, { method: 'PATCH', body });
        showToast('Спонсора оновлено');
      } else {
        await api('/sponsors', { method: 'POST', body });
        showToast('Спонсора створено');
      }
      closeModal(); loadSponsors(container);
    } catch (e) { errEl.textContent = e.message; errEl.style.display = 'block'; }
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
