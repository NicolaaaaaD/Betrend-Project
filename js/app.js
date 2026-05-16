// ── EmailJS configurazione ─────────────────────────────────────
// 1. Registrati su https://www.emailjs.com/
// 2. Crea un servizio (Gmail, Outlook ecc.)
// 3. Crea un template con le variabili sotto
// 4. Sostituisci i valori qui:
const EMAILJS_PUBLIC_KEY  = "gpelpxv1unvVT6v2K";
const EMAILJS_SERVICE_ID  = "service_83swlno";
const EMAILJS_TEMPLATE_ID = "template_9q5bdai";

// Template variables: {{customer_name}} {{service_name}} {{barber_name}}
//                     {{booking_date}} {{booking_time}} {{price}} {{to_email}}

const EMAIL_ENABLED = EMAILJS_PUBLIC_KEY !== "YOUR_PUBLIC_KEY";
if (EMAIL_ENABLED) emailjs.init(EMAILJS_PUBLIC_KEY);

// ── State ──────────────────────────────────────────────────────
const state = {
  step: 1,
  barberId: null,
  serviceId: null,
  date: null,
  time: null,
  calYear:  new Date().getFullYear(),
  calMonth: new Date().getMonth(),
  customer: { nome:'', cognome:'', email:'' }
};

// ── Init ───────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderServicesGrid();
});

function renderServicesGrid() {
  const grid = document.getElementById('servicesGrid');
  if (!grid) return;
  grid.innerHTML = getServices().map(s => `
    <div class="service-item">
      <div class="service-item-name">${s.name}</div>
      <div class="service-item-desc">${s.description}</div>
      <div class="service-item-dur">⏱ ${s.duration} min</div>
      <div class="service-item-price">€${s.price}</div>
    </div>
  `).join('');
}

// ── Modal ──────────────────────────────────────────────────────
function openBooking() {
  state.step = 1;
  state.barberId = null; state.serviceId = null;
  state.date = null; state.time = null;
  state.calYear = new Date().getFullYear();
  state.calMonth = new Date().getMonth();
  state.customer = { nome:'', cognome:'', email:'' };
  document.getElementById('modalOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  renderStep();
}

function closeBooking() {
  document.getElementById('modalOverlay').classList.remove('open');
  document.body.style.overflow = '';
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('modalOverlay')) closeBooking();
}

// ── Step rendering ─────────────────────────────────────────────
const STEP_LABELS = ['Barbiere','Servizio','Data & Ora','Dettagli'];

function renderStep() {
  const subtitles = [
    'Scegli il barbiere',
    'Scegli il servizio',
    'Scegli data e orario',
    'Inserisci i tuoi dati'
  ];
  document.getElementById('modalSubtitle').textContent = subtitles[state.step - 1];

  const body = document.getElementById('modalBody');
  body.innerHTML = renderStepIndicator() + getStepContent() + renderNavButtons();

  // Attach slot events after render
  if (state.step === 3) attachCalendarAndSlotEvents();
}

function renderStepIndicator() {
  let dots = '', lines = '', labels = '';
  for (let i = 1; i <= 4; i++) {
    const cls = i < state.step ? 'done' : i === state.step ? 'active' : '';
    const icon = i < state.step ? '✓' : i;
    dots += `<div class="step-dot ${cls}">${icon}</div>`;
    if (i < 4) lines += `<div class="step-line ${i < state.step ? 'done' : ''}"></div>`;
    labels += `<span class="${i === state.step ? 'active' : ''}">${STEP_LABELS[i-1]}</span>`;
  }
  return `<div class="step-indicator">${dots}${lines}</div>
          <div class="step-label-row">${labels}</div>`;
}

function renderNavButtons() {
  const back = state.step > 1
    ? `<button class="btn btn-outline" onclick="prevStep()">← Indietro</button>`
    : '';
  const next = state.step < 4
    ? `<button class="btn btn-primary" onclick="nextStep()">Continua →</button>`
    : `<button class="btn btn-primary" id="submitBtn" onclick="submitBooking()">Conferma Prenotazione</button>`;
  return `<div class="step-nav">${back}${next}</div>`;
}

// ── Step 1 – Barber ────────────────────────────────────────────
function getStepContent() {
  switch (state.step) {
    case 1: return renderStep1();
    case 2: return renderStep2();
    case 3: return renderStep3();
    case 4: return renderStep4();
  }
}

function renderStep1() {
  const barbers = getBarbers().filter(b => b.active);
  const cards = barbers.map(b => `
    <div class="pick-card ${state.barberId === b.id ? 'selected' : ''}"
         data-id="${b.id}" onclick="selectBarber(${b.id})">
      <div class="pick-card-avatar">${b.name.charAt(0)}</div>
      <div class="pick-card-name">${b.name}</div>
      <div class="pick-card-role">${b.role}</div>
    </div>
  `).join('');
  return `<div class="pick-grid">${cards}</div>`;
}

function selectBarber(id) {
  state.barberId = id;
  document.querySelectorAll('.pick-card').forEach(c =>
    c.classList.toggle('selected', parseInt(c.dataset.id) === id)
  );
}

// ── Step 2 – Service ───────────────────────────────────────────
function renderStep2() {
  const cards = getServices().map(s => `
    <div class="pick-card ${state.serviceId === s.id ? 'selected' : ''}"
         data-id="${s.id}" onclick="selectService(${s.id})" style="text-align:left;">
      <div class="pick-card-name">${s.name}</div>
      <div class="pick-card-role" style="margin-top:.2rem;">${s.description}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:.8rem;">
        <div class="pick-card-price">€${s.price}</div>
        <div class="pick-card-dur">⏱ ${s.duration} min</div>
      </div>
    </div>
  `).join('');
  return `<div class="pick-grid" style="grid-template-columns:1fr;">${cards}</div>`;
}

function selectService(id) {
  state.serviceId = id;
  document.querySelectorAll('.pick-card').forEach(c =>
    c.classList.toggle('selected', parseInt(c.dataset.id) === id)
  );
}

// ── Step 3 – Date & Time ───────────────────────────────────────
function renderStep3() {
  return `<div id="calendarContainer">${buildCalendar()}</div>
          <div id="slotsContainer">${state.date ? buildSlots() : ''}</div>`;
}

function buildCalendar() {
  const barber = getBarbers().find(b => b.id === state.barberId);
  const today  = new Date(); today.setHours(0,0,0,0);
  const y = state.calYear, m = state.calMonth;
  const monthNames = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno',
                      'Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
  const weekDays = ['Lu','Ma','Me','Gi','Ve','Sa','Do'];

  const first = new Date(y, m, 1);
  const last  = new Date(y, m+1, 0);
  let startDow = first.getDay(); startDow = startDow === 0 ? 6 : startDow - 1;

  let cells = '';
  for (let i = 0; i < startDow; i++) cells += `<div class="cal-day empty"></div>`;
  for (let d = 1; d <= last.getDate(); d++) {
    const date = new Date(y, m, d);
    const dateStr = `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dow = date.getDay();
    const isPast   = date < today;
    const works    = barber && barber.days.includes(dow);
    const isClosed = !isPast && works && isDateClosed(dateStr);
    const isToday  = date.getTime() === today.getTime();
    const isSel    = dateStr === state.date;

    let cls = 'cal-day';
    if (isSel)               cls += ' selected';
    else if (isPast)         cls += ' past';
    else if (!works)         cls += ' closed';
    else if (isClosed)       cls += ' blocked';
    else                     cls += ' available' + (isToday ? ' today' : '');

    const onClick = (!isPast && works && !isClosed) ? `onclick="selectDate('${dateStr}')"` : '';
    cells += `<div class="${cls}" ${onClick}>${d}</div>`;
  }

  const canPrev = !(y === today.getFullYear() && m <= today.getMonth());
  return `
    <div class="calendar">
      <div class="cal-header">
        <button class="cal-nav" onclick="changeMonth(-1)" ${canPrev ? '' : 'disabled style="opacity:.3"'}>‹</button>
        <span class="cal-month">${monthNames[m]} ${y}</span>
        <button class="cal-nav" onclick="changeMonth(1)">›</button>
      </div>
      <div class="cal-weekdays">${weekDays.map(d=>`<div class="cal-weekday">${d}</div>`).join('')}</div>
      <div class="cal-days">${cells}</div>
    </div>`;
}

function buildSlots() {
  const barber  = getBarbers().find(b => b.id === state.barberId);
  const service = getServices().find(s => s.id === state.serviceId);
  if (!barber || !service || !state.date) return '';

  if (isDateClosed(state.date)) {
    const reason = getClosedDates().find(d => d.date === state.date)?.reason;
    return `<div style="margin-top:1rem;padding:1rem;background:rgba(224,85,85,.08);border:1px solid rgba(224,85,85,.25);border-radius:var(--radius);color:var(--error);font-size:.88rem;">
      🚫 <strong>Non disponibile</strong>${reason ? ` · ${reason}` : ''}<br>
      <span style="color:var(--muted);font-size:.8rem;">Scegli un'altra data.</span>
    </div>`;
  }

  const slots = generateTimeSlots(barber, state.date, service.duration);
  if (!slots.length) return `<p style="color:var(--dim);font-size:.85rem;margin-top:1rem;">Nessuno slot disponibile per questa data.</p>`;
  const btns = slots.map(sl => `
    <button class="slot-btn ${state.time === sl.time ? 'selected' : ''}"
            ${sl.available ? `onclick="selectTime('${sl.time}')"` : 'disabled'}>${sl.time}</button>
  `).join('');
  return `<div class="slots-title">Orari disponibili · ${formatDateLong(state.date)}</div>
          <div class="slots-grid">${btns}</div>`;
}

function attachCalendarAndSlotEvents() {}

function selectDate(dateStr) {
  if (isDateClosed(dateStr)) return;
  state.date = dateStr; state.time = null;
  document.getElementById('calendarContainer').innerHTML = buildCalendar();
  document.getElementById('slotsContainer').innerHTML = buildSlots();
  attachCalendarAndSlotEvents();
}

function selectTime(t) {
  state.time = t;
  document.querySelectorAll('.slot-btn').forEach(b => {
    b.classList.toggle('selected', b.textContent.trim() === t);
  });
}

function changeMonth(dir) {
  state.calMonth += dir;
  if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
  if (state.calMonth < 0)  { state.calMonth = 11; state.calYear--; }
  state.date = null; state.time = null;
  document.getElementById('calendarContainer').innerHTML = buildCalendar();
  document.getElementById('slotsContainer').innerHTML = '';
}

// ── Step 4 – Customer details ──────────────────────────────────
function renderStep4() {
  const barber  = getBarbers().find(b => b.id === state.barberId);
  const service = getServices().find(s => s.id === state.serviceId);
  return `
    <div class="summary-box">
      <span class="summary-label">Barbiere</span><span class="summary-val">${barber?.name}</span>
      <span class="summary-label">Servizio</span><span class="summary-val">${service?.name}</span>
      <span class="summary-label">Data</span><span class="summary-val">${formatDateLong(state.date)}</span>
      <span class="summary-label">Orario</span><span class="summary-val">${state.time}</span>
      <span class="summary-label">Prezzo</span><span class="summary-price">€${service?.price}</span>
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">Nome</label>
        <input class="form-input" id="fNome" type="text" placeholder="Mario" value="${state.customer.nome}" oninput="state.customer.nome=this.value">
      </div>
      <div class="form-group">
        <label class="form-label">Cognome</label>
        <input class="form-input" id="fCognome" type="text" placeholder="Rossi" value="${state.customer.cognome}" oninput="state.customer.cognome=this.value">
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">Email</label>
      <input class="form-input" id="fEmail" type="email" placeholder="mario@email.com" value="${state.customer.email}" oninput="state.customer.email=this.value">
    </div>`;
}

// ── Navigation ─────────────────────────────────────────────────
function nextStep() {
  if (!validateStep()) return;
  state.step++;
  renderStep();
  document.getElementById('modal').scrollTop = 0;
}

function prevStep() {
  state.step--;
  renderStep();
  document.getElementById('modal').scrollTop = 0;
}

function validateStep() {
  switch (state.step) {
    case 1:
      if (!state.barberId) { showToast('Scegli un barbiere per continuare.', 'error'); return false; }
      return true;
    case 2:
      if (!state.serviceId) { showToast('Scegli un servizio per continuare.', 'error'); return false; }
      return true;
    case 3:
      if (!state.date) { showToast('Seleziona una data.', 'error'); return false; }
      if (!state.time) { showToast('Seleziona un orario.', 'error'); return false; }
      return true;
    case 4:
      const { nome, cognome, email } = state.customer;
      if (!nome.trim() || !cognome.trim()) { showToast('Inserisci nome e cognome.', 'error'); return false; }
      if (!email.trim() || !email.includes('@')) { showToast('Inserisci un\'email valida.', 'error'); return false; }
      return true;
  }
  return true;
}

// ── Submit ─────────────────────────────────────────────────────
async function submitBooking() {
  if (!validateStep()) return;

  const barber  = getBarbers().find(b => b.id === state.barberId);
  const service = getServices().find(s => s.id === state.serviceId);

  const btn = document.getElementById('submitBtn');
  btn.innerHTML = '<span class="spinner"></span>';
  btn.disabled = true;

  const booking = addBooking({
    barberId:   state.barberId,
    barberName: barber.name,
    serviceId:  state.serviceId,
    serviceName: service.name,
    servicePrice: service.price,
    date: state.date,
    time: state.time,
    customerName:    `${state.customer.nome} ${state.customer.cognome}`,
    customerEmail:   state.customer.email
  });

  if (EMAIL_ENABLED) {
    try {
      await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
        to_email:      booking.customerEmail,
        customer_name: booking.customerName,
        service_name:  booking.serviceName,
        barber_name:   booking.barberName,
        booking_date:  formatDateLong(booking.date),
        booking_time:  booking.time,
        price:         booking.servicePrice,
        location:      'Via Cosenza 40, Gravina in P. (BA)'
      });
    } catch(e) {
      console.warn('EmailJS error:', e);
    }
  }

  renderConfirmation(booking);
}

function renderConfirmation(booking) {
  const body = document.getElementById('modalBody');
  document.getElementById('modalSubtitle').textContent = 'Prenotazione confermata!';
  body.innerHTML = `
    <div class="confirmation">
      <div class="confirm-check">✓</div>
      <h2 class="confirm-title">Prenotazione confermata!</h2>
      <p class="confirm-desc">Grazie ${booking.customerName.split(' ')[0]}, ti aspettiamo!</p>
      <div class="confirm-card">
        <div class="confirm-row"><span>Barbiere</span><span>${booking.barberName}</span></div>
        <div class="confirm-row"><span>Servizio</span><span>${booking.serviceName}</span></div>
        <div class="confirm-row"><span>Data</span><span>${formatDateLong(booking.date)}</span></div>
        <div class="confirm-row"><span>Orario</span><span>${booking.time}</span></div>
        <div class="confirm-row"><span>Prezzo</span><span style="color:var(--gold);">€${booking.servicePrice}</span></div>
        <div class="confirm-row"><span>Dove</span><span>Via Cosenza 40, Gravina (BA)</span></div>
      </div>
      ${EMAIL_ENABLED
        ? `<p class="confirm-email-note">📧 Riceverai una email di conferma a <strong>${booking.customerEmail}</strong></p>`
        : `<p class="confirm-email-note" style="color:var(--muted);">Mostra questa schermata all'arrivo.</p>`}
      <div style="margin-top:1.5rem;">
        <button class="btn btn-primary" onclick="closeBooking()">Chiudi</button>
      </div>
    </div>`;
}

// ── Toast ──────────────────────────────────────────────────────
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => { t.className = `toast ${type}`; }, 2800);
}
