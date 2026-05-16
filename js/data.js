// ── Configurazione Admin ──────────────────────────────────────────
const ADMIN_PASSWORD = "betrend2025";

// ── Dati predefiniti ──────────────────────────────────────────────
const DEFAULT_BARBERS = [
  {
    id: 1,
    name: "Marco Rossi",
    role: "Senior Barber",
    active: true,
    days: [1, 2, 3, 4, 5, 6], // 0=Dom, 1=Lun … 6=Sab
    startTime: "09:00",
    endTime: "19:00",
    breakStart: "13:00",
    breakEnd: "14:00"
  },
  {
    id: 2,
    name: "Luca Ferrari",
    role: "Hair Stylist",
    active: true,
    days: [2, 3, 4, 5, 6],
    startTime: "09:30",
    endTime: "18:30",
    breakStart: "13:00",
    breakEnd: "14:00"
  }
];

const DEFAULT_SERVICES = [
  { id: 1, name: "Taglio Capelli",    duration: 30, price: 15, description: "Taglio classico o moderno su misura" },
  { id: 2, name: "Barba",             duration: 20, price: 10, description: "Rimodellamento e rifinitura barba" },
  { id: 3, name: "Taglio + Barba",    duration: 50, price: 22, description: "Servizio completo taglio e cura barba" },
  { id: 4, name: "Taglio Bambino",    duration: 20, price: 10, description: "Per i più piccoli, fino a 12 anni" },
  { id: 5, name: "Trattamento Capelli", duration: 45, price: 25, description: "Maschera nutriente e styling professionale" }
];

// ── Storage helpers ───────────────────────────────────────────────
function getBarbers() {
  try { const s = localStorage.getItem('bt_barbers'); return s ? JSON.parse(s) : DEFAULT_BARBERS; }
  catch { return DEFAULT_BARBERS; }
}
function saveBarbers(b) { localStorage.setItem('bt_barbers', JSON.stringify(b)); }

function getServices() {
  try { const s = localStorage.getItem('bt_services'); return s ? JSON.parse(s) : DEFAULT_SERVICES; }
  catch { return DEFAULT_SERVICES; }
}
function saveServices(s) { localStorage.setItem('bt_services', JSON.stringify(s)); }

function getBookings() {
  try { const s = localStorage.getItem('bt_bookings'); return s ? JSON.parse(s) : []; }
  catch { return []; }
}
function saveBookings(b) { localStorage.setItem('bt_bookings', JSON.stringify(b)); }

function addBooking(data) {
  const bookings = getBookings();
  const booking = { ...data, id: Date.now(), status: 'confirmed', createdAt: new Date().toISOString() };
  bookings.push(booking);
  saveBookings(bookings);
  return booking;
}

function cancelBooking(id) {
  const bookings = getBookings();
  const b = bookings.find(b => b.id === id);
  if (b) { b.status = 'cancelled'; saveBookings(bookings); return true; }
  return false;
}

function updateBooking(id, updates) {
  const bookings = getBookings();
  const idx = bookings.findIndex(b => b.id === id);
  if (idx !== -1) { bookings[idx] = { ...bookings[idx], ...updates }; saveBookings(bookings); return bookings[idx]; }
  return null;
}

function getBookingsForDate(date, barberId = null) {
  return getBookings().filter(b =>
    b.date === date &&
    b.status !== 'cancelled' &&
    (barberId === null || b.barberId === barberId)
  );
}

function isSlotAvailable(barberId, date, time) {
  return !getBookingsForDate(date, barberId).some(b => b.time === time);
}

// ── Chiusure ──────────────────────────────────────────────────────
function getClosedDates() {
  try { const s = localStorage.getItem('bt_closed'); return s ? JSON.parse(s) : []; }
  catch { return []; }
}
function saveClosedDates(dates) { localStorage.setItem('bt_closed', JSON.stringify(dates)); }

function addClosedDate(date, reason = '') {
  const dates = getClosedDates();
  if (dates.find(d => d.date === date)) return false;
  dates.push({ date, reason: reason.trim(), addedAt: new Date().toISOString() });
  dates.sort((a, b) => a.date.localeCompare(b.date));
  saveClosedDates(dates);
  return true;
}
function removeClosedDate(date) {
  saveClosedDates(getClosedDates().filter(d => d.date !== date));
}
function isDateClosed(date) {
  return getClosedDates().some(d => d.date === date);
}

// ── Date helpers ──────────────────────────────────────────────────
function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function formatDateLong(dateStr) {
  const date = new Date(dateStr + 'T12:00:00');
  const days   = ['Domenica','Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato'];
  const months = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
  return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function todayStr() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
}

function generateTimeSlots(barber, date, serviceDuration) {
  const slots = [];
  const toMin = t => { const [h,m] = t.split(':').map(Number); return h*60+m; };
  const toStr = m => `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;

  const start  = toMin(barber.startTime);
  const end    = toMin(barber.endTime) - serviceDuration;
  const brkS   = toMin(barber.breakStart);
  const brkE   = toMin(barber.breakEnd);

  let cur = start;
  while (cur <= end) {
    if (cur >= brkS && cur < brkE) { cur = brkE; continue; }
    const timeStr = toStr(cur);
    slots.push({ time: timeStr, available: isSlotAvailable(barber.id, date, timeStr) });
    cur += 30;
  }
  return slots;
}
