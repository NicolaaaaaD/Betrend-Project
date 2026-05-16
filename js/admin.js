// ── Auth ───────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  if (sessionStorage.getItem('bt_admin') === '1') showPanel();
});

function doLogin() {
  const pwd = document.getElementById('loginPwd').value;
  if (pwd === ADMIN_PASSWORD) {
    sessionStorage.setItem('bt_admin', '1');
    showPanel();
  } else {
    document.getElementById('loginErr').textContent = 'Password errata.';
    document.getElementById('loginPwd').value = '';
  }
}

function doLogout() {
  sessionStorage.removeItem('bt_admin');
  document.getElementById('adminPanel').style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('loginPwd').value = '';
}

function showPanel() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('adminPanel').style.display = 'flex';
  switchTab('bookings');
}

// ── Tabs ───────────────────────────────────────────────────────
let currentTab = 'bookings';

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.admin-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  const renders = { bookings: renderBookingsTab, barbers: renderBarbersTab, services: renderServicesTab, closures: renderClosuresTab };
  renders[tab]();
}

// ── Bookings tab ───────────────────────────────────────────────
let bookingFilter = 'today';

function renderBookingsTab() {
  const bookings = getBookings();
  const today = todayStr();

  const startOfWeek = (() => {
    const d = new Date(); const day = d.getDay();
    d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
    return d.toISOString().slice(0,10);
  })();
  const endOfWeek = (() => {
    const d = new Date(startOfWeek); d.setDate(d.getDate() + 6);
    return d.toISOString().slice(0,10);
  })();

  let filtered;
  if (bookingFilter === 'today')  filtered = bookings.filter(b => b.date === today);
  else if (bookingFilter === 'week') filtered = bookings.filter(b => b.date >= startOfWeek && b.date <= endOfWeek);
  else filtered = [...bookings];

  filtered.sort((a, b) => (a.date + a.time) < (b.date + b.time) ? -1 : 1);

  const confirmed  = bookings.filter(b => b.status === 'confirmed').length;
  const todayCount = bookings.filter(b => b.date === today && b.status === 'confirmed').length;
  const revenue    = bookings.filter(b => b.status === 'confirmed').reduce((s,b) => s + (b.servicePrice||0), 0);

  const content = document.getElementById('adminContent');
  content.innerHTML = `
    <div class="admin-stats">
      <div class="stat-card"><div class="stat-val">${todayCount}</div><div class="stat-label">Oggi</div></div>
      <div class="stat-card"><div class="stat-val">${confirmed}</div><div class="stat-label">Totale attive</div></div>
      <div class="stat-card"><div class="stat-val">€${revenue}</div><div class="stat-label">Fatturato stimato</div></div>
    </div>
    <div class="filter-row">
      <button class="filter-btn ${bookingFilter==='today'?'active':''}" onclick="setBookingFilter('today')">Oggi</button>
      <button class="filter-btn ${bookingFilter==='week'?'active':''}"  onclick="setBookingFilter('week')">Questa settimana</button>
      <button class="filter-btn ${bookingFilter==='all'?'active':''}"   onclick="setBookingFilter('all')">Tutte</button>
    </div>
    <div class="bookings-list" id="bookingsList">
      ${filtered.length ? filtered.map(renderBookingCard).join('') : emptyState('Nessuna prenotazione trovata.')}
    </div>`;
}

function setBookingFilter(f) { bookingFilter = f; renderBookingsTab(); }

function renderBookingCard(b) {
  const isCancelled = b.status === 'cancelled';
  return `
    <div class="booking-card ${isCancelled ? 'cancelled' : ''}" id="bc-${b.id}">
      <div class="booking-info">
        <div class="booking-name">${b.customerName}</div>
        <div class="booking-meta">
          ${b.barberName} · ${b.serviceName} · ${formatDate(b.date)} alle ${b.time}
          <br><span style="font-size:.72rem;color:var(--muted);">${b.customerEmail}</span>
        </div>
      </div>
      <span class="booking-badge ${isCancelled ? 'badge-cancelled' : 'badge-confirmed'}">
        ${isCancelled ? 'Cancellata' : 'Confermata'}
      </span>
      <div class="booking-price">€${b.servicePrice || 0}</div>
      <div class="booking-actions">
        ${!isCancelled ? `
          <button class="btn btn-sm btn-outline" onclick="editBookingForm(${b.id})">✎</button>
          <button class="btn btn-sm btn-danger"  onclick="doCancelBooking(${b.id})">✕</button>
        ` : ''}
      </div>
    </div>
    <div id="edit-${b.id}" style="display:none;"></div>`;
}

function doCancelBooking(id) {
  if (!confirm('Cancellare questa prenotazione?')) return;
  cancelBooking(id);
  renderBookingsTab();
  showToast('Prenotazione cancellata.', 'success');
}

function editBookingForm(id) {
  const b = getBookings().find(b => b.id === id);
  if (!b) return;
  const el = document.getElementById(`edit-${id}`);
  if (el.style.display === 'block') { el.style.display = 'none'; return; }

  const barbers  = getBarbers().filter(b => b.active);
  const services = getServices();

  el.style.display = 'block';
  el.innerHTML = `
    <div class="inline-form">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Data</label>
          <input class="form-input" id="eb-date-${id}" type="date" value="${b.date}">
        </div>
        <div class="form-group">
          <label class="form-label">Orario</label>
          <input class="form-input" id="eb-time-${id}" type="time" value="${b.time}">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Barbiere</label>
          <select class="form-input" id="eb-barber-${id}">
            ${barbers.map(bar => `<option value="${bar.id}" ${bar.id===b.barberId?'selected':''}>${bar.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Servizio</label>
          <select class="form-input" id="eb-service-${id}">
            ${services.map(s => `<option value="${s.id}" ${s.id===b.serviceId?'selected':''}>${s.name} – €${s.price}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="display:flex;gap:.6rem;">
        <button class="btn btn-primary btn-sm" onclick="saveEditBooking(${id})">Salva</button>
        <button class="btn btn-ghost btn-sm" onclick="document.getElementById('edit-${id}').style.display='none'">Annulla</button>
      </div>
    </div>`;
}

function saveEditBooking(id) {
  const date    = document.getElementById(`eb-date-${id}`).value;
  const time    = document.getElementById(`eb-time-${id}`).value;
  const barberId = parseInt(document.getElementById(`eb-barber-${id}`).value);
  const serviceId= parseInt(document.getElementById(`eb-service-${id}`).value);
  if (!date || !time) { showToast('Data e orario obbligatori.', 'error'); return; }
  const barber  = getBarbers().find(b => b.id === barberId);
  const service = getServices().find(s => s.id === serviceId);
  updateBooking(id, { date, time, barberId, barberName: barber.name, serviceId, serviceName: service.name, servicePrice: service.price });
  renderBookingsTab();
  showToast('Prenotazione aggiornata.', 'success');
}

// ── Barbers tab ────────────────────────────────────────────────
const DAYS_IT = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];

function renderBarbersTab() {
  const barbers = getBarbers();
  document.getElementById('adminContent').innerHTML = `
    <div class="mgmt-header">
      <h2 style="font-size:1.3rem;">Barbieri</h2>
      <button class="btn btn-primary btn-sm" onclick="newBarberForm()">+ Aggiungi</button>
    </div>
    <div id="newBarberSlot"></div>
    <div class="mgmt-list">${barbers.map(renderBarberCard).join('')}</div>`;
}

function renderBarberCard(b) {
  const days = b.days.map(d => DAYS_IT[d]).join(', ');
  return `
    <div class="mgmt-card">
      <div class="mgmt-avatar">${b.name.charAt(0)}</div>
      <div class="mgmt-info">
        <div class="mgmt-name">${b.name} ${b.active ? '' : '<span style="color:var(--muted);font-size:.75rem;">(inattivo)</span>'}</div>
        <div class="mgmt-sub">${b.role} · ${days} · ${b.startTime}–${b.endTime}</div>
      </div>
      <div class="mgmt-actions">
        <button class="btn btn-sm btn-outline" onclick="editBarberForm(${b.id})">✎</button>
        <button class="btn btn-sm btn-danger"  onclick="deleteBarber(${b.id})">🗑</button>
      </div>
    </div>
    <div id="ebarber-${b.id}" style="display:none;"></div>`;
}

function newBarberForm() {
  const slot = document.getElementById('newBarberSlot');
  if (slot.innerHTML) { slot.innerHTML = ''; return; }
  slot.innerHTML = barberFormHTML(null);
}

function editBarberForm(id) {
  const b = getBarbers().find(b => b.id === id);
  const el = document.getElementById(`ebarber-${id}`);
  if (el.style.display === 'block') { el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.innerHTML = barberFormHTML(b);
}

function barberFormHTML(b) {
  const isEdit = !!b;
  const id = b?.id || 'new';
  const days = b?.days || [1,2,3,4,5,6];
  return `
    <div class="inline-form">
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Nome completo</label>
          <input class="form-input" id="bf-name-${id}" type="text" placeholder="Mario Rossi" value="${b?.name||''}">
        </div>
        <div class="form-group">
          <label class="form-label">Ruolo</label>
          <input class="form-input" id="bf-role-${id}" type="text" placeholder="Senior Barber" value="${b?.role||''}">
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Giorni lavorativi</label>
        <div class="days-toggle" id="bf-days-${id}">
          ${[0,1,2,3,4,5,6].map(d => `
            <span class="day-chip ${days.includes(d)?'active':''}" data-day="${d}"
                  onclick="toggleDay('bf-days-${id}',${d})">${DAYS_IT[d]}</span>
          `).join('')}
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Inizio turno</label>
          <input class="form-input" id="bf-start-${id}" type="time" value="${b?.startTime||'09:00'}">
        </div>
        <div class="form-group">
          <label class="form-label">Fine turno</label>
          <input class="form-input" id="bf-end-${id}" type="time" value="${b?.endTime||'19:00'}">
        </div>
        <div class="form-group">
          <label class="form-label">Pausa inizio</label>
          <input class="form-input" id="bf-brks-${id}" type="time" value="${b?.breakStart||'13:00'}">
        </div>
        <div class="form-group">
          <label class="form-label">Pausa fine</label>
          <input class="form-input" id="bf-brke-${id}" type="time" value="${b?.breakEnd||'14:00'}">
        </div>
      </div>
      <div class="form-group" style="display:flex;align-items:center;gap:.6rem;">
        <input type="checkbox" id="bf-active-${id}" ${(!isEdit||b.active)?'checked':''} style="width:16px;height:16px;accent-color:var(--gold);">
        <label class="form-label" for="bf-active-${id}" style="margin:0;cursor:pointer;">Attivo</label>
      </div>
      <div style="display:flex;gap:.6rem;">
        <button class="btn btn-primary btn-sm" onclick="saveBarberForm('${id}',${isEdit})">Salva</button>
        <button class="btn btn-ghost btn-sm"   onclick="renderBarbersTab()">Annulla</button>
      </div>
    </div>`;
}

function toggleDay(containerId, day) {
  const el = document.querySelector(`#${containerId} [data-day="${day}"]`);
  el.classList.toggle('active');
}

function getSelectedDays(containerId) {
  return Array.from(document.querySelectorAll(`#${containerId} .day-chip.active`))
    .map(el => parseInt(el.dataset.day));
}

function saveBarberForm(id, isEdit) {
  const name = document.getElementById(`bf-name-${id}`).value.trim();
  const role = document.getElementById(`bf-role-${id}`).value.trim();
  if (!name) { showToast('Inserisci il nome.', 'error'); return; }
  const barberData = {
    name, role,
    days:       getSelectedDays(`bf-days-${id}`),
    startTime:  document.getElementById(`bf-start-${id}`).value,
    endTime:    document.getElementById(`bf-end-${id}`).value,
    breakStart: document.getElementById(`bf-brks-${id}`).value,
    breakEnd:   document.getElementById(`bf-brke-${id}`).value,
    active:     document.getElementById(`bf-active-${id}`).checked
  };
  const barbers = getBarbers();
  if (isEdit) {
    const idx = barbers.findIndex(b => b.id === parseInt(id));
    if (idx !== -1) barbers[idx] = { ...barbers[idx], ...barberData };
  } else {
    barberData.id = Date.now();
    barbers.push(barberData);
  }
  saveBarbers(barbers);
  renderBarbersTab();
  showToast('Barbiere salvato.', 'success');
}

function deleteBarber(id) {
  if (!confirm('Eliminare questo barbiere?')) return;
  saveBarbers(getBarbers().filter(b => b.id !== id));
  renderBarbersTab();
  showToast('Barbiere eliminato.', 'success');
}

// ── Services tab ───────────────────────────────────────────────
function renderServicesTab() {
  const services = getServices();
  document.getElementById('adminContent').innerHTML = `
    <div class="mgmt-header">
      <h2 style="font-size:1.3rem;">Servizi</h2>
      <button class="btn btn-primary btn-sm" onclick="newServiceForm()">+ Aggiungi</button>
    </div>
    <div id="newServiceSlot"></div>
    <div class="mgmt-list">${services.map(renderServiceCard).join('')}</div>`;
}

function renderServiceCard(s) {
  return `
    <div class="mgmt-card">
      <div class="mgmt-info">
        <div class="mgmt-name">${s.name}</div>
        <div class="mgmt-sub">${s.description} · ⏱ ${s.duration} min</div>
      </div>
      <div style="font-size:1.1rem;font-weight:700;color:var(--gold);margin-right:.5rem;">€${s.price}</div>
      <div class="mgmt-actions">
        <button class="btn btn-sm btn-outline" onclick="editServiceForm(${s.id})">✎</button>
        <button class="btn btn-sm btn-danger"  onclick="deleteService(${s.id})">🗑</button>
      </div>
    </div>
    <div id="eservice-${s.id}" style="display:none;"></div>`;
}

function newServiceForm() {
  const slot = document.getElementById('newServiceSlot');
  if (slot.innerHTML) { slot.innerHTML = ''; return; }
  slot.innerHTML = serviceFormHTML(null);
}

function editServiceForm(id) {
  const s = getServices().find(s => s.id === id);
  const el = document.getElementById(`eservice-${id}`);
  if (el.style.display === 'block') { el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.innerHTML = serviceFormHTML(s);
}

function serviceFormHTML(s) {
  const id = s?.id || 'new';
  return `
    <div class="inline-form">
      <div class="form-group">
        <label class="form-label">Nome servizio</label>
        <input class="form-input" id="sf-name-${id}" type="text" placeholder="Taglio Capelli" value="${s?.name||''}">
      </div>
      <div class="form-group">
        <label class="form-label">Descrizione</label>
        <input class="form-input" id="sf-desc-${id}" type="text" placeholder="Breve descrizione" value="${s?.description||''}">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Prezzo (€)</label>
          <input class="form-input" id="sf-price-${id}" type="number" min="0" step="0.5" placeholder="15" value="${s?.price||''}">
        </div>
        <div class="form-group">
          <label class="form-label">Durata (min)</label>
          <input class="form-input" id="sf-dur-${id}" type="number" min="10" step="5" placeholder="30" value="${s?.duration||''}">
        </div>
      </div>
      <div style="display:flex;gap:.6rem;">
        <button class="btn btn-primary btn-sm" onclick="saveServiceForm('${id}',${!!s})">Salva</button>
        <button class="btn btn-ghost btn-sm"   onclick="renderServicesTab()">Annulla</button>
      </div>
    </div>`;
}

function saveServiceForm(id, isEdit) {
  const name  = document.getElementById(`sf-name-${id}`).value.trim();
  const desc  = document.getElementById(`sf-desc-${id}`).value.trim();
  const price = parseFloat(document.getElementById(`sf-price-${id}`).value);
  const dur   = parseInt(document.getElementById(`sf-dur-${id}`).value);
  if (!name || isNaN(price) || isNaN(dur)) { showToast('Compila tutti i campi.', 'error'); return; }
  const services = getServices();
  const data = { name, description: desc, price, duration: dur };
  if (isEdit) {
    const idx = services.findIndex(s => s.id === parseInt(id));
    if (idx !== -1) services[idx] = { ...services[idx], ...data };
  } else {
    data.id = Date.now();
    services.push(data);
  }
  saveServices(services);
  renderServicesTab();
  showToast('Servizio salvato.', 'success');
}

function deleteService(id) {
  if (!confirm('Eliminare questo servizio?')) return;
  saveServices(getServices().filter(s => s.id !== id));
  renderServicesTab();
  showToast('Servizio eliminato.', 'success');
}

// ── Closures tab ───────────────────────────────────────────────
function renderClosuresTab() {
  const closed = getClosedDates();
  const today  = todayStr();
  const upcoming = closed.filter(d => d.date >= today);
  const past     = closed.filter(d => d.date < today);

  document.getElementById('adminContent').innerHTML = `
    <div class="mgmt-header">
      <h2 style="font-size:1.3rem;">Gestione Chiusure</h2>
    </div>

    <!-- Add closure form -->
    <div class="inline-form" style="margin-bottom:1.5rem;">
      <div style="font-size:.8rem;color:var(--gold);letter-spacing:.1em;text-transform:uppercase;margin-bottom:1rem;">
        Blocca una data
      </div>
      <div class="form-row">
        <div class="form-group">
          <label class="form-label">Data da bloccare</label>
          <input class="form-input" id="cl-date" type="date" min="${today}">
        </div>
        <div class="form-group">
          <label class="form-label">Motivo (opzionale)</label>
          <input class="form-input" id="cl-reason" type="text" placeholder="es. Ferie estive, Festività…"
                 onkeydown="if(event.key==='Enter') addClosure()">
        </div>
      </div>
      <button class="btn btn-primary btn-sm" onclick="addClosure()">+ Blocca data</button>
    </div>

    <!-- Upcoming closures -->
    <div style="font-size:.78rem;color:var(--gold);letter-spacing:.1em;text-transform:uppercase;margin-bottom:.8rem;">
      Date bloccate${upcoming.length ? ` (${upcoming.length})` : ''}
    </div>
    <div class="mgmt-list" style="margin-bottom:1.5rem;">
      ${upcoming.length
        ? upcoming.map(c => renderClosureCard(c)).join('')
        : `<div class="empty-state" style="padding:1.5rem;"><p>Nessuna chiusura programmata.</p></div>`}
    </div>

    ${past.length ? `
    <div style="font-size:.78rem;color:var(--muted);letter-spacing:.1em;text-transform:uppercase;margin-bottom:.8rem;">
      Passate (${past.length})
    </div>
    <div class="mgmt-list">
      ${past.map(c => renderClosureCard(c, true)).join('')}
    </div>` : ''}`;
}

function renderClosureCard(c, isPast = false) {
  return `
    <div class="closure-card" style="${isPast ? 'opacity:.5;' : ''}">
      <div>
        <div class="closure-date">${formatDateLong(c.date)}</div>
        ${c.reason ? `<div class="closure-reason">${c.reason}</div>` : ''}
      </div>
      <span class="closure-badge">${isPast ? 'Passata' : 'Bloccata'}</span>
      <button class="btn btn-sm btn-danger" onclick="doRemoveClosure('${c.date}')">Sblocca</button>
    </div>`;
}

function addClosure() {
  const date   = document.getElementById('cl-date').value;
  const reason = document.getElementById('cl-reason').value;
  if (!date) { showToast('Seleziona una data.', 'error'); return; }
  if (!addClosedDate(date, reason)) {
    showToast('Questa data è già bloccata.', 'error'); return;
  }
  showToast(`${formatDate(date)} bloccata.`, 'success');
  renderClosuresTab();
}

function doRemoveClosure(date) {
  removeClosedDate(date);
  showToast(`${formatDate(date)} sbloccata.`, 'success');
  renderClosuresTab();
}

// ── Toast ──────────────────────────────────────────────────────
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => { t.className = `toast ${type}`; }, 2800);
}

// ── Shared helpers ─────────────────────────────────────────────
function emptyState(msg) {
  return `<div class="empty-state"><h3>Nessun dato</h3><p>${msg}</p></div>`;
}
