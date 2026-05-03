// ============================================
//  Gezinsboodschappen — app.js
//  Firebase Realtime Database voor gedeelde opslag
//
//  STAP: Vervang de waarden hieronder met jouw
//  Firebase config (zie handleiding)
// ============================================

const FIREBASE_CONFIG = {
  apiKey:            "JOUW_API_KEY",
  authDomain:        "JOUW_PROJECT.firebaseapp.com",
  databaseURL:       "https://JOUW_PROJECT-default-rtdb.europe-west1.firebasedatabase.app",
  projectId:         "JOUW_PROJECT",
  storageBucket:     "JOUW_PROJECT.appspot.com",
  messagingSenderId: "JOUW_SENDER_ID",
  appId:             "JOUW_APP_ID"
};

firebase.initializeApp(FIREBASE_CONFIG);
const db  = firebase.database();
const ref = db.ref('boodschappen');

const CATS = [
  { name: 'Groente & fruit', dot: '#1D9E75', bg: '#E1F5EE', color: '#085041' },
  { name: 'Zuivel',          dot: '#378ADD', bg: '#E6F1FB', color: '#0C447C' },
  { name: 'Vlees & vis',     dot: '#D85A30', bg: '#FAECE7', color: '#712B13' },
  { name: 'Brood & bakkerij',dot: '#BA7517', bg: '#FAEEDA', color: '#633806' },
  { name: 'Diepvries',       dot: '#7F77DD', bg: '#EEEDFE', color: '#3C3489' },
  { name: 'Dranken',         dot: '#639922', bg: '#EAF3DE', color: '#27500A' },
  { name: 'Verzorging',      dot: '#D4537E', bg: '#FBEAF0', color: '#72243E' },
  { name: 'Overig',          dot: '#888780', bg: '#F1EFE8', color: '#444441' },
];

let items     = [];
let activeCat = CATS[0].name;
let activeTab = 'lijst';

function getCat(name) {
  return CATS.find(c => c.name === name) || CATS[CATS.length - 1];
}

function escHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[m]));
}

function startListening() {
  showSaving('Verbinden...', 0);
  ref.on('value', snapshot => {
    const data = snapshot.val();
    items = data ? Object.values(data) : [];
    showSaving('Verbonden');
    setTimeout(() => {
      const el = document.getElementById('savingMsg');
      if (el && el.textContent === 'Verbonden') el.textContent = '';
    }, 2000);
    render();
  }, err => {
    showSaving('Verbindingsfout — controleer je config');
    console.error(err);
  });
}

function addItem() {
  const inp  = document.getElementById('newItem');
  const name = inp.value.trim();
  if (!name) return;
  const newRef = ref.push();
  newRef.set({ id: newRef.key, name, cat: activeCat, done: false });
  inp.value = '';
  inp.focus();
}

function toggleItem(id) {
  const item = items.find(x => x.id === id);
  if (!item) return;
  ref.child(id).update({ done: !item.done });
}

function deleteItem(id) {
  ref.child(id).remove();
}

function clearDone() {
  items.filter(i => i.done).forEach(i => ref.child(i.id).remove());
}

let savingTimer = null;
function showSaving(msg, dur = 2000) {
  const el = document.getElementById('savingMsg');
  if (!el) return;
  el.textContent = msg;
  clearTimeout(savingTimer);
  if (dur) savingTimer = setTimeout(() => {
    if (el.textContent === msg) el.textContent = '';
  }, dur);
}

function renderCatPills() {
  const el = document.getElementById('catPills');
  if (!el) return;
  el.innerHTML = CATS.map(c => `
    <div class="cat-pill${activeCat === c.name ? ' selected' : ''}" data-cat="${escHtml(c.name)}">
      ${escHtml(c.name)}
    </div>
  `).join('');
  el.querySelectorAll('.cat-pill').forEach(pill => {
    pill.addEventListener('click', () => selectCat(pill.dataset.cat));
  });
}

function selectCat(name) {
  activeCat = name;
  renderCatPills();
}

function showTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab').forEach((t, i) => {
    t.classList.toggle('active', (i === 0 && tab === 'lijst') || (i === 1 && tab === 'overzicht'));
  });
  document.getElementById('tab-lijst').style.display     = tab === 'lijst'     ? '' : 'none';
  document.getElementById('tab-overzicht').style.display = tab === 'overzicht' ? '' : 'none';
  if (tab === 'overzicht') renderOverview();
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const id = el.dataset.id;
  if (el.dataset.action === 'toggle') toggleItem(id);
  if (el.dataset.action === 'delete') deleteItem(id);
});

function render() {
  const pending = items.filter(i => !i.done);
  const done    = items.filter(i =>  i.done);
  const groups  = {};
  pending.forEach(i => { if (!groups[i.cat]) groups[i.cat] = []; groups[i.cat].push(i); });

  let html = '';

  if (items.length === 0) {
    html = `<div class="empty"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg></div>Lijst is leeg<br><span style="font-size:12px;">Voeg je eerste boodschap toe hierboven</span></div>`;
  } else {
    Object.keys(groups).forEach(cat => {
      html += `<div class="section-label"><div class="section-line"></div>${escHtml(cat)}<div class="section-line"></div></div>`;
      groups[cat].forEach(item => html += itemHTML(item, false));
    });
    if (done.length > 0) {
      html += `<div class="section-label" style="margin-top:1.5rem;"><div class="section-line"></div>Afgevinkt (${done.length})<div class="section-line"></div></div>`;
      done.forEach(item => html += itemHTML(item, true, getCat(item.cat)));
    }
  }

  const el = document.getElementById('lijst-content');
  if (el) el.innerHTML = html;
  if (activeTab === 'overzicht') renderOverview();
}

function itemHTML(item, showBadge, cat) {
  const c = cat || {};
  return `<div class="item${item.done ? ' done' : ''}">
    <div class="check${item.done ? ' on' : ''}" data-action="toggle" data-id="${item.id}">
      <svg viewBox="0 0 12 12" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1.5,6 4.5,9 10.5,3"/></svg>
    </div>
    <span class="item-name">${escHtml(item.name)}</span>
    ${showBadge ? `<span class="badge" style="background:${c.bg};color:${c.color};">${escHtml(item.cat)}</span>` : ''}
    <button class="del" data-action="delete" data-id="${item.id}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
  </div>`;
}

function renderOverview() {
  const total   = items.length;
  const done    = items.filter(i => i.done).length;
  const pending = items.filter(i => !i.done);
  const pct     = total > 0 ? Math.round((done / total) * 100) : 0;

  document.getElementById('st-total').textContent = total;
  document.getElementById('st-open').textContent  = pending.length;
  document.getElementById('st-done').textContent  = done;
  document.getElementById('progBar').style.width  = pct + '%';

  const groups = {};
  pending.forEach(i => { if (!groups[i.cat]) groups[i.cat] = []; groups[i.cat].push(i); });

  let html = '';
  if (pending.length === 0) {
    html = `<div class="empty" style="grid-column:1/-1;"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>Alles afgevinkt!<br><span style="font-size:12px;">Goed gedaan</span></div>`;
  } else {
    Object.keys(groups).forEach(cat => {
      const c = getCat(cat);
      html += `<div class="ov-card"><div class="ov-card-head"><div class="ov-dot" style="background:${c.dot};"></div><span class="ov-cat">${escHtml(cat)}</span></div>${groups[cat].map(i => `<div class="ov-item">${escHtml(i.name)}</div>`).join('')}</div>`;
    });
  }

  const el = document.getElementById('overzicht-content');
  if (el) el.innerHTML = html;
}

renderCatPills();
startListening();
