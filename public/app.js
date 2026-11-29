/* ============================================================================
   ARUNDARY CAFEA AND SPACE — Customer Ordering & Admin Operations (Supabase)
   ============================================================================ */

const SUPABASE_URL = 'https://qsdfqcmfniqtciyjtdld.supabase.co';
const SUPABASE_KEY = 'sb_publishable_4iPbHHB_4E3jjecSg5cjHA_qA0vpOkO';
const SUPABASE_BUCKET = 'menu-images';

const ADMIN_SESSION_KEY = 'arundary_admin_session';
const CART_STORAGE_KEY = 'arundary_cart_items';
const RECENT_ORDERS_KEY = 'arundary_recent_orders';
const FALLBACK_MENU_IMG = 'assets/arundary-interior-2.jpg';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const STATUS_FLOW = ['baru', 'diterima', 'disiapkan', 'siap', 'selesai'];
const STATUS_LABELS = {
  baru: 'Baru',
  diterima: 'Diterima',
  disiapkan: 'Disiapkan',
  siap: 'Siap Ambil/Antar',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

const state = {
  route: 'home',
  menus: [],
  orders: [],
  orderItemsMap: {},
  cart: loadJson(CART_STORAGE_KEY, []),
  recentOrders: loadJson(RECENT_ORDERS_KEY, []),
  admin: loadJson(ADMIN_SESSION_KEY, null),

  customerCategory: 'Semua',
  customerSearch: '',
  serviceType: 'dine_in',
  paymentType: 'kasir',

  adminTab: 'orders',
  adminOrderFilter: 'aktif',
  adminMenuSearch: '',
  soundEnabled: true,

  trackedOrderCode: null,
  trackedOrderData: null,
};

/* ── STORAGE HELPERS ──────────────────────────────────────── */
function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  if (value === null || value === undefined) {
    localStorage.removeItem(key);
  } else {
    localStorage.setItem(key, JSON.stringify(value));
  }
}

/* ── FORMATTERS & SANITIZATION ────────────────────────────── */
function esc(val) {
  const div = document.createElement('div');
  div.textContent = val == null ? '' : String(val);
  return div.innerHTML;
}

function formatRupiah(amount) {
  return 'Rp ' + Number(amount || 0).toLocaleString('id-ID');
}

function resolveImageUrl(gambar) {
  const val = (gambar || '').trim();
  if (!val) return FALLBACK_MENU_IMG;
  if (/^https?:\/\//i.test(val)) return val;
  return `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${encodeURIComponent(val)}`;
}

function formatRelativeTime(isoString) {
  if (!isoString) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} menit lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} jam lalu`;
  return new Date(isoString).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function formatServiceLabel(tipe, meja) {
  if (tipe === 'takeaway') return 'Takeaway';
  const m = (meja || '').trim();
  return m ? `Dine-in • Meja ${m}` : 'Dine-in';
}

function formatPaymentLabel(metode) {
  return metode === 'qris_kasir' ? 'QRIS di Kasir' : 'Bayar di Kasir';
}

/* ── TOAST & AUDIO CHIME ──────────────────────────────────── */
function showToast(message, type = 'info') {
  const region = document.getElementById('toast-region');
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'is-error' : type === 'success' ? 'is-success' : ''}`;
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function playNewOrderChime() {
  if (!state.soundEnabled || !state.admin) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  } catch {
    // Ignore autoplay restriction
  }
}

/* ── NAVIGATION & ROUTING ─────────────────────────────────── */
function navigateTo(targetRoute) {
  let clean = (targetRoute || 'home').replace(/^#/, '');
  if (!['home', 'track', 'admin-login', 'admin'].includes(clean)) {
    clean = 'home';
  }
  if (clean === 'admin' && !state.admin) clean = 'admin-login';
  if (clean === 'admin-login' && state.admin) clean = 'admin';

  state.route = clean;

  ['home', 'track', 'admin-login', 'admin'].forEach((id) => {
    const el = document.getElementById(`view-${id}`);
    if (el) el.classList.toggle('hidden', id !== clean);
  });

  document.getElementById('nav-btn-menu').classList.toggle('is-active', clean === 'home');
  document.getElementById('nav-btn-track').classList.toggle('is-active', clean === 'track');
  document.getElementById('nav-btn-admin').classList.toggle('is-active', clean === 'admin' || clean === 'admin-login');

  document.getElementById('nav-admin-label').textContent = state.admin
    ? `Dashboard (${state.admin.username})`
    : 'Admin';

  if (window.location.hash !== `#${clean}`) {
    history.replaceState(null, '', `#${clean}`);
  }

  if (clean === 'track') {
    renderRecentOrderChips();
    if (state.trackedOrderCode) {
      fetchTrackedOrder(state.trackedOrderCode, true);
    } else if (state.recentOrders.length > 0) {
      fetchTrackedOrder(state.recentOrders[0], true);
    }
  }

  if (clean === 'admin') {
    document.getElementById('admin-username-display').textContent = state.admin.username;
    fetchAdminOrders();
    renderAdminMenuTable();
  }

  updateFloatingCartBar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ── DATA FETCHING (MENUS & ORDERS) ───────────────────────── */
async function fetchMenus() {
  const { data, error } = await db
    .from('menus')
    .select('*')
    .order('id', { ascending: false });

  if (error) {
    showToast('Gagal memuat daftar menu: ' + error.message, 'error');
    return;
  }

  state.menus = data || [];
  syncCartWithMenuStock();
  renderCustomerMenus();
  renderAdminMenuTable();
  renderCartDrawer();
}

async function fetchAdminOrders(silent = false) {
  if (!state.admin) return;
  const { data: ordersData, error: ordersErr } = await db
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(120);

  if (ordersErr) {
    if (!silent) showToast('Gagal memuat pesanan: ' + ordersErr.message, 'error');
    return;
  }

  const orders = ordersData || [];
  const orderIds = orders.map((o) => o.id);
  const itemsMap = {};

  if (orderIds.length > 0) {
    const { data: itemsData } = await db
      .from('order_items')
      .select('*')
      .in('order_id', orderIds)
      .order('id', { ascending: true });

    (itemsData || []).forEach((item) => {
      if (!itemsMap[item.order_id]) itemsMap[item.order_id] = [];
      itemsMap[item.order_id].push(item);
    });
  }

  state.orders = orders;
  state.orderItemsMap = itemsMap;
  renderAdminOrders();
}

async function fetchTrackedOrder(kode, silent = false) {
  const cleanCode = (kode || '').trim().toUpperCase();
  if (!cleanCode) return;

  state.trackedOrderCode = cleanCode;
  document.getElementById('track-code-input').value = cleanCode;
  const area = document.getElementById('track-result-area');

  if (!silent) {
    area.innerHTML = `<div class="loading-box"><div class="spinner"></div><p>Mencari pesanan ${esc(cleanCode)}...</p></div>`;
  }

  const { data, error } = await db.rpc('get_order_detail', {
    p_kode_pesanan: cleanCode,
  });

  if (error) {
    area.innerHTML = `<div class="alert-box">Gagal memeriksa pesanan: ${esc(error.message)}</div>`;
    return;
  }

  if (!data) {
    state.trackedOrderData = null;
    area.innerHTML = `
      <div class="panel" style="text-align:center">
        <strong>Pesanan "${esc(cleanCode)}" tidak ditemukan.</strong>
        <p class="section-sub">Pastikan kode pesanan sudah benar (contoh: ARU-261129-XXXXXX).</p>
      </div>
    `;
    return;
  }

  state.trackedOrderData = data;
  renderTrackedOrderCard(data);
}

/* ── CART LOGIC ───────────────────────────────────────────── */
function syncCartWithMenuStock() {
  let changed = false;
  const updated = [];

  for (const line of state.cart) {
    const liveMenu = state.menus.find((m) => Number(m.id) === Number(line.menu_id));
    if (!liveMenu || Number(liveMenu.stok) <= 0) {
      changed = true;
      continue;
    }
    const maxQty = Math.min(line.qty, Number(liveMenu.stok));
    if (maxQty !== line.qty || line.harga !== liveMenu.harga || line.nama_menu !== liveMenu.nama_menu) {
      changed = true;
    }
    updated.push({
      menu_id: liveMenu.id,
      nama_menu: liveMenu.nama_menu,
      harga: Number(liveMenu.harga),
      stok: Number(liveMenu.stok),
      qty: maxQty,
      catatan: line.catatan || '',
    });
  }

  if (changed) {
    state.cart = updated;
    saveJson(CART_STORAGE_KEY, state.cart);
  }
}

function getCartQty(menuId) {
  const line = state.cart.find((c) => Number(c.menu_id) === Number(menuId));
  return line ? line.qty : 0;
}

function adjustCartItem(menuId, delta) {
  const menu = state.menus.find((m) => Number(m.id) === Number(menuId));
  if (!menu) return;

  const maxStok = Number(menu.stok || 0);
  const idx = state.cart.findIndex((c) => Number(c.menu_id) === Number(menuId));

  if (idx === -1 && delta > 0) {
    if (maxStok <= 0) {
      showToast(`Stok "${menu.nama_menu}" sedang habis.`, 'error');
      return;
    }
    state.cart.push({
      menu_id: menu.id,
      nama_menu: menu.nama_menu,
      harga: Number(menu.harga),
      stok: maxStok,
      qty: 1,
      catatan: '',
    });
  } else if (idx >= 0) {
    const nextQty = state.cart[idx].qty + delta;
    if (nextQty <= 0) {
      state.cart.splice(idx, 1);
    } else if (nextQty > maxStok) {
      showToast(`Maksimal pesanan sesuai stok tersisa (${maxStok}).`, 'error');
      return;
    } else {
      state.cart[idx].qty = nextQty;
      state.cart[idx].stok = maxStok;
    }
  }

  saveJson(CART_STORAGE_KEY, state.cart);
  renderCustomerMenus();
  renderCartDrawer();
  updateFloatingCartBar();
}

function updateCartLineNote(menuId, note) {
  const line = state.cart.find((c) => Number(c.menu_id) === Number(menuId));
  if (!line) return;
  line.catatan = note;
  saveJson(CART_STORAGE_KEY, state.cart);
}

function getCartTotals() {
  return state.cart.reduce(
    (acc, item) => {
      acc.count += item.qty;
      acc.total += item.qty * item.harga;
      return acc;
    },
    { count: 0, total: 0 }
  );
}

function updateFloatingCartBar() {
  const { count, total } = getCartTotals();
  document.getElementById('nav-cart-count').textContent = count;

  const bar = document.getElementById('floating-cart-bar');
  const shouldShow = state.route === 'home' && count > 0;
  bar.classList.toggle('hidden', !shouldShow);

  if (shouldShow) {
    document.getElementById('float-cart-count').textContent = `${count} item di keranjang`;
    document.getElementById('float-cart-total').textContent = formatRupiah(total);
  }
}

function openCartDrawer() {
  renderCartDrawer();
  document.getElementById('cart-backdrop').classList.remove('hidden');
  document.getElementById('cart-drawer').classList.remove('hidden');
}

function closeCartDrawer() {
  document.getElementById('cart-backdrop').classList.add('hidden');
  document.getElementById('cart-drawer').classList.add('hidden');
}

/* ── RENDERING: CUSTOMER MENU & DRAWER ────────────────────── */
function renderCustomerMenus() {
  const grid = document.getElementById('customer-menu-grid');
  const infoEl = document.getElementById('menu-count-info');

  const filtered = state.menus.filter((m) => {
    const matchCat = state.customerCategory === 'Semua' || m.kategori === state.customerCategory;
    const matchSearch = !state.customerSearch || (m.nama_menu || '').toLowerCase().includes(state.customerSearch);
    return matchCat && matchSearch;
  });

  const availCount = filtered.filter((m) => Number(m.stok) > 0).length;
  infoEl.textContent = `${filtered.length} menu ditampilkan • ${availCount} tersedia saat ini`;

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="loading-box">
        <strong>Tidak ada menu yang cocok.</strong>
        <p class="section-sub">Coba kata kunci lain atau pilih kategori "Semua".</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map((m) => {
      const stok = Number(m.stok || 0);
      const qty = getCartQty(m.id);
      const isSoldOut = stok <= 0;
      const stockClass = isSoldOut ? 'stock-empty' : stok <= 5 ? 'stock-low' : 'stock-ok';
      const stockLabel = isSoldOut ? 'Habis' : stok <= 5 ? `Sisa ${stok}` : `Stok ${stok}`;

      const controlHtml = isSoldOut
        ? `<button type="button" class="btn btn-outline full-width" disabled>Stok Habis</button>`
        : qty > 0
          ? `
            <div class="qty-stepper">
              <button type="button" class="qty-btn" data-cart-dec="${m.id}" aria-label="Kurangi">−</button>
              <span class="qty-val">${qty} di keranjang</span>
              <button type="button" class="qty-btn" data-cart-inc="${m.id}" ${qty >= stok ? 'disabled' : ''} aria-label="Tambah">+</button>
            </div>
          `
          : `<button type="button" class="btn btn-botanical full-width" data-cart-inc="${m.id}">+ Tambah ke Pesanan</button>`;

      return `
        <article class="menu-card ${isSoldOut ? 'is-soldout' : ''}">
          <div class="menu-card-media">
            <img src="${esc(resolveImageUrl(m.gambar))}" alt="${esc(m.nama_menu)}" loading="lazy" onerror="this.src='${FALLBACK_MENU_IMG}'">
            <span class="menu-cat-tag">${esc(m.kategori)}</span>
            <span class="menu-stock-tag ${stockClass}">${stockLabel}</span>
          </div>
          <div class="menu-card-body">
            <h3 class="menu-card-title">${esc(m.nama_menu)}</h3>
            <div class="menu-card-price">${formatRupiah(m.harga)}</div>
            <div class="menu-card-actions">${controlHtml}</div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderCartDrawer() {
  const listEl = document.getElementById('cart-items-list');
  const formEl = document.getElementById('form-checkout');
  const footEl = document.getElementById('cart-drawer-footer');
  const { count, total } = getCartTotals();

  if (count === 0) {
    listEl.innerHTML = `
      <div class="cart-empty-box">
        <strong>Keranjang masih kosong</strong>
        <p class="section-sub">Pilih minuman atau makanan dari daftar menu untuk mulai memesan.</p>
      </div>
    `;
    formEl.classList.add('hidden');
    footEl.classList.add('hidden');
    return;
  }

  formEl.classList.remove('hidden');
  footEl.classList.remove('hidden');
  document.getElementById('drawer-total').textContent = formatRupiah(total);

  listEl.innerHTML = state.cart
    .map(
      (line) => `
      <div class="cart-line-card">
        <div class="cart-line-top">
          <div>
            <div class="cart-line-name">${esc(line.nama_menu)}</div>
            <div class="cart-line-price">${formatRupiah(line.harga)} × ${line.qty} = ${formatRupiah(line.harga * line.qty)}</div>
          </div>
          <div class="mini-stepper">
            <button type="button" data-cart-dec="${line.menu_id}" aria-label="Kurangi">−</button>
            <strong>${line.qty}</strong>
            <button type="button" data-cart-inc="${line.menu_id}" ${line.qty >= line.stok ? 'disabled' : ''} aria-label="Tambah">+</button>
          </div>
        </div>
        <input
          type="text"
          class="cart-note-input"
          data-cart-note="${line.menu_id}"
          value="${esc(line.catatan)}"
          placeholder="Catatan item (opsional, mis. less sugar)"
        >
      </div>
    `
    )
    .join('');
}

/* ── RENDERING: TRACK ORDER ───────────────────────────────── */
function renderRecentOrderChips() {
  const wrap = document.getElementById('recent-orders-chips');
  const badge = document.getElementById('recent-order-badge');

  badge.textContent = state.recentOrders.length;
  badge.classList.toggle('hidden', state.recentOrders.length === 0);

  if (state.recentOrders.length === 0) {
    wrap.classList.add('hidden');
    wrap.innerHTML = '';
    return;
  }

  wrap.classList.remove('hidden');
  wrap.innerHTML =
    '<span class="recent-label">Pesanan terakhir:</span>' +
    state.recentOrders
      .map((code) => `<button type="button" class="recent-chip" data-track-code="${esc(code)}">${esc(code)}</button>`)
      .join('');
}

function renderTrackedOrderCard(order) {
  const area = document.getElementById('track-result-area');
  const currentIdx = STATUS_FLOW.indexOf(order.status);
  const isCancelled = order.status === 'dibatalkan';

  const timelineHtml = isCancelled
    ? `<div class="alert-box" style="margin:16px 20px 0">Pesanan ini telah dibatalkan oleh admin dan stok menu telah dikembalikan.</div>`
    : `
      <div class="track-timeline">
        ${STATUS_FLOW.map((st, idx) => {
          const cls = idx < currentIdx ? 'done' : idx === currentIdx ? 'current' : '';
          return `
            <div class="tl-step ${cls}">
              <div class="tl-dot">${idx < currentIdx ? '✓' : idx + 1}</div>
              <div class="tl-label">${STATUS_LABELS[st]}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;

  const itemsHtml = (order.items || [])
    .map(
      (item) => `
      <tr>
        <td>
          <strong>${item.qty}×</strong> ${esc(item.nama_menu)}
          ${item.catatan_item ? `<div class="section-sub">Catatan: ${esc(item.catatan_item)}</div>` : ''}
        </td>
        <td class="text-right"><strong>${formatRupiah(item.subtotal)}</strong></td>
      </tr>
    `
    )
    .join('');

  area.innerHTML = `
    <div class="track-card">
      <div class="track-card-top">
        <div>
          <div style="font-size:0.75rem;color:#DFD5C8;text-transform:uppercase;letter-spacing:0.08em">Kode Pesanan</div>
          <div class="track-code">${esc(order.kode_pesanan)}</div>
        </div>
        <span class="status-badge st-${esc(order.status)}">${esc(STATUS_LABELS[order.status] || order.status)}</span>
      </div>

      ${timelineHtml}

      <div class="track-card-body">
        <div class="customer-strip">
          <div>
            <strong>${esc(order.nama_pelanggan)}</strong>
            ${order.no_hp ? `<span class="section-sub"> • ${esc(order.no_hp)}</span>` : ''}
          </div>
          <span class="service-pill">${esc(formatServiceLabel(order.tipe_pesanan, order.nomor_meja))}</span>
        </div>

        <table class="order-items-table">
          <tbody>${itemsHtml}</tbody>
        </table>

        ${order.catatan ? `<div class="order-note-box" style="margin-top:12px">Catatan: ${esc(order.catatan)}</div>` : ''}

        <div class="divider-line"></div>
        <div class="summary-row" style="margin-bottom:0">
          <span>${esc(formatPaymentLabel(order.metode_pembayaran))}</span>
          <strong>${formatRupiah(order.total_harga)}</strong>
        </div>
      </div>
    </div>
  `;
}

/* ── RENDERING: ADMIN ORDERS & MENU TABLE ─────────────────── */
function renderAdminOrders() {
  const baruCount = state.orders.filter((o) => o.status === 'baru').length;
  const prosesCount = state.orders.filter((o) => o.status === 'diterima' || o.status === 'disiapkan').length;
  const siapCount = state.orders.filter((o) => o.status === 'siap').length;

  const todayStr = new Date().toDateString();
  const omzetToday = state.orders
    .filter((o) => o.status !== 'dibatalkan' && new Date(o.created_at).toDateString() === todayStr)
    .reduce((sum, o) => sum + Number(o.total_harga || 0), 0);

  document.getElementById('kpi-baru').textContent = baruCount;
  document.getElementById('kpi-proses').textContent = prosesCount;
  document.getElementById('kpi-siap').textContent = siapCount;
  document.getElementById('kpi-omzet').textContent = formatRupiah(omzetToday);

  const badge = document.getElementById('badge-orders-baru');
  badge.textContent = baruCount;
  badge.classList.toggle('hidden', baruCount === 0);

  const grid = document.getElementById('admin-orders-grid');
  const filtered = state.orders.filter((o) => {
    if (state.adminOrderFilter === 'semua') return true;
    if (state.adminOrderFilter === 'aktif') {
      return ['baru', 'diterima', 'disiapkan', 'siap'].includes(o.status);
    }
    return o.status === state.adminOrderFilter;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="loading-box panel">
        <strong>Belum ada pesanan di kategori ini.</strong>
        <p class="section-sub">Pesanan baru dari pelanggan akan muncul otomatis secara real-time di sini.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map((order) => {
      const items = state.orderItemsMap[order.id] || [];
      const itemsHtml = items
        .map(
          (it) => `
          <li>
            <span>
              <span class="item-qty-pill">${it.qty}×</span>${esc(it.nama_menu)}
              ${it.catatan_item ? `<small style="display:block;color:var(--ink-muted)">Catatan: ${esc(it.catatan_item)}</small>` : ''}
            </span>
            <span>${formatRupiah(it.subtotal)}</span>
          </li>
        `
        )
        .join('');

      let actionButtons = '';
      if (order.status === 'baru') {
        actionButtons = `
          <button type="button" class="btn btn-danger-outline btn-sm" data-order-id="${order.id}" data-next-status="dibatalkan">Tolak</button>
          <button type="button" class="btn btn-botanical btn-sm" data-order-id="${order.id}" data-next-status="diterima">Terima Pesanan</button>
        `;
      } else if (order.status === 'diterima') {
        actionButtons = `
          <button type="button" class="btn btn-danger-outline btn-sm" data-order-id="${order.id}" data-next-status="dibatalkan">Batalkan</button>
          <button type="button" class="btn btn-teak btn-sm" data-order-id="${order.id}" data-next-status="disiapkan">Mulai Siapkan</button>
        `;
      } else if (order.status === 'disiapkan') {
        actionButtons = `
          <button type="button" class="btn btn-botanical btn-sm" data-order-id="${order.id}" data-next-status="siap">Tandai Siap</button>
        `;
      } else if (order.status === 'siap') {
        actionButtons = `
          <button type="button" class="btn btn-primary btn-sm" data-order-id="${order.id}" data-next-status="selesai">Selesaikan</button>
        `;
      }

      return `
        <article class="order-card status-${esc(order.status)}">
          <div class="order-card-head">
            <div>
              <div class="order-code">${esc(order.kode_pesanan)}</div>
              <div class="order-meta-time">${formatRelativeTime(order.created_at)}</div>
            </div>
            <span class="status-badge st-${esc(order.status)}">${esc(STATUS_LABELS[order.status] || order.status)}</span>
          </div>

          <div class="order-card-body">
            <div class="customer-strip">
              <div>
                <strong>${esc(order.nama_pelanggan)}</strong>
                ${order.no_hp ? `<div style="font-size:0.8rem;color:var(--ink-muted)">${esc(order.no_hp)}</div>` : ''}
              </div>
              <span class="service-pill">${esc(formatServiceLabel(order.tipe_pesanan, order.nomor_meja))}</span>
            </div>

            <ul class="order-items-list">${itemsHtml || '<li><span>Memuat item...</span></li>'}</ul>

            ${order.catatan ? `<div class="order-note-box"><strong>Catatan:</strong> ${esc(order.catatan)}</div>` : ''}
          </div>

          <div class="order-card-foot">
            <div>
              <div style="font-size:0.75rem;color:var(--ink-muted)">${esc(formatPaymentLabel(order.metode_pembayaran))}</div>
              <strong style="font-size:1.05rem;color:var(--teak)">${formatRupiah(order.total_harga)}</strong>
            </div>
            <div class="order-actions">${actionButtons}</div>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderAdminMenuTable() {
  const tbody = document.getElementById('admin-menu-tbody');
  if (!tbody) return;

  const filtered = state.menus.filter((m) =>
    !state.adminMenuSearch || (m.nama_menu || '').toLowerCase().includes(state.adminMenuSearch)
  );

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--ink-muted)">Belum ada data menu.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered
    .map((m) => {
      const stok = Number(m.stok || 0);
      return `
        <tr>
          <td>
            <img class="table-thumb" src="${esc(resolveImageUrl(m.gambar))}" alt="${esc(m.nama_menu)}" onerror="this.src='${FALLBACK_MENU_IMG}'">
          </td>
          <td><strong>${esc(m.nama_menu)}</strong></td>
          <td><span class="status-badge st-selesai">${esc(m.kategori)}</span></td>
          <td><strong>${formatRupiah(m.harga)}</strong></td>
          <td>
            <div class="mini-stepper">
              <button type="button" data-stok-dec="${m.id}" ${stok <= 0 ? 'disabled' : ''}>−</button>
              <strong>${stok}</strong>
              <button type="button" data-stok-inc="${m.id}">+</button>
            </div>
          </td>
          <td class="text-right">
            <div style="display:inline-flex;gap:6px">
              <button type="button" class="btn btn-outline btn-sm" data-menu-edit="${m.id}">Edit</button>
              <button type="button" class="btn btn-danger-outline btn-sm" data-menu-del="${m.id}">Hapus</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

/* ── STORAGE UPLOAD & DELETE ──────────────────────────────── */
async function uploadMenuImage(file) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  }
  const filePath = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await db.storage
    .from(SUPABASE_BUCKET)
    .upload(filePath, file, { contentType: file.type, upsert: true });

  if (error) throw error;
  const { data } = db.storage.from(SUPABASE_BUCKET).getPublicUrl(filePath);
  return data.publicUrl;
}

async function removeStorageImage(url) {
  if (!url) return;
  const marker = `/storage/v1/object/public/${SUPABASE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx < 0) return;
  const path = decodeURIComponent(url.slice(idx + marker.length).split('?')[0]);
  if (path) await db.storage.from(SUPABASE_BUCKET).remove([path]).catch(() => {});
}

/* ── MODAL MENU HANDLERS ──────────────────────────────────── */
function openMenuModal(menu = null) {
  document.getElementById('menu-modal-error').classList.add('hidden');
  document.getElementById('form-menu-item').reset();

  const previewWrap = document.getElementById('menu-img-preview-wrap');
  const previewImg = document.getElementById('menu-img-preview');

  if (menu) {
    document.getElementById('menu-modal-title').textContent = 'Edit Menu';
    document.getElementById('edit-menu-id').value = menu.id;
    document.getElementById('edit-menu-old-img').value = menu.gambar || '';
    document.getElementById('menu-nama').value = menu.nama_menu;
    document.getElementById('menu-kategori').value = menu.kategori;
    document.getElementById('menu-harga').value = menu.harga;
    document.getElementById('menu-stok').value = menu.stok;
    if (menu.gambar) {
      previewImg.src = resolveImageUrl(menu.gambar);
      previewWrap.classList.remove('hidden');
    } else {
      previewWrap.classList.add('hidden');
    }
  } else {
    document.getElementById('menu-modal-title').textContent = 'Tambah Menu Baru';
    document.getElementById('edit-menu-id').value = '';
    document.getElementById('edit-menu-old-img').value = '';
    previewWrap.classList.add('hidden');
  }

  document.getElementById('menu-modal').classList.remove('hidden');
}

function closeMenuModal() {
  document.getElementById('menu-modal').classList.add('hidden');
}

/* ── SUPABASE REALTIME ────────────────────────────────────── */
function initRealtime() {
  const dot = document.getElementById('live-dot');
  const label = document.getElementById('live-label');

  db.channel('arundary-live-sync')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'menus' }, () => {
      fetchMenus();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
      if (payload.eventType === 'INSERT' && state.admin) {
        playNewOrderChime();
        showToast(`Pesanan baru masuk: ${payload.new.kode_pesanan} (${payload.new.nama_pelanggan})`, 'success');
      }
      if (state.admin) {
        fetchAdminOrders(true);
      }
      if (state.route === 'track' && state.trackedOrderCode) {
        fetchTrackedOrder(state.trackedOrderCode, true);
      }
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        dot.classList.add('online');
        label.textContent = 'Live Realtime';
      } else {
        dot.classList.remove('online');
        label.textContent = status === 'CHANNEL_ERROR' ? 'Refresh Manual' : 'Menghubungkan';
      }
    });
}

/* ── EVENT BINDINGS ───────────────────────────────────────── */
function bindEvents() {
  window.addEventListener('hashchange', () => navigateTo(window.location.hash));

  document.addEventListener('click', (e) => {
    const navTarget = e.target.closest('[data-nav]');
    if (navTarget) {
      e.preventDefault();
      navigateTo(navTarget.dataset.nav);
      return;
    }

    const incBtn = e.target.closest('[data-cart-inc]');
    if (incBtn) {
      adjustCartItem(incBtn.dataset.cartInc, 1);
      return;
    }

    const decBtn = e.target.closest('[data-cart-dec]');
    if (decBtn) {
      adjustCartItem(decBtn.dataset.cartDec, -1);
      return;
    }

    const trackBtn = e.target.closest('[data-track-code]');
    if (trackBtn) {
      fetchTrackedOrder(trackBtn.dataset.trackCode);
      return;
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.matches('[data-cart-note]')) {
      updateCartLineNote(e.target.dataset.cartNote, e.target.value);
    }
  });

  document.getElementById('btn-scroll-menu').addEventListener('click', () => {
    document.getElementById('catalog-section').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('nav-btn-cart').addEventListener('click', openCartDrawer);
  document.getElementById('btn-float-checkout').addEventListener('click', openCartDrawer);
  document.getElementById('btn-close-cart').addEventListener('click', closeCartDrawer);
  document.getElementById('cart-backdrop').addEventListener('click', closeCartDrawer);

  document.getElementById('nav-btn-admin').addEventListener('click', () => {
    navigateTo(state.admin ? 'admin' : 'admin-login');
  });
  document.getElementById('footer-admin-link').addEventListener('click', () => {
    navigateTo(state.admin ? 'admin' : 'admin-login');
  });

  // Customer filter & search
  document.getElementById('customer-search').addEventListener('input', (e) => {
    state.customerSearch = e.target.value.trim().toLowerCase();
    renderCustomerMenus();
  });

  document.getElementById('customer-category-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.customerCategory = btn.dataset.cat;
    document.querySelectorAll('#customer-category-tabs .cat-chip').forEach((c) => c.classList.toggle('active', c === btn));
    renderCustomerMenus();
  });

  // Checkout service type & table chips
  document.getElementById('service-type-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tipe]');
    if (!btn) return;
    state.serviceType = btn.dataset.tipe;
    document.querySelectorAll('#service-type-toggle .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));

    const tableGroup = document.getElementById('table-number-group');
    const mejaInput = document.getElementById('order-meja');
    const isDineIn = state.serviceType === 'dine_in';
    tableGroup.classList.toggle('hidden', !isDineIn);
    mejaInput.required = isDineIn;
  });

  document.getElementById('table-quick-chips').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-meja]');
    if (!chip) return;
    document.getElementById('order-meja').value = chip.dataset.meja;
    document.querySelectorAll('#table-quick-chips .t-chip').forEach((c) => c.classList.toggle('active', c === chip));
  });

  document.getElementById('payment-type-toggle').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bayar]');
    if (!btn) return;
    state.paymentType = btn.dataset.bayar;
    document.querySelectorAll('#payment-type-toggle .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  // Submit Customer Order
  document.getElementById('form-checkout').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('checkout-error');
    const submitBtn = document.getElementById('btn-submit-order');
    errBox.classList.add('hidden');

    if (state.cart.length === 0) return;

    const nama = document.getElementById('order-nama').value.trim();
    const meja = state.serviceType === 'dine_in' ? document.getElementById('order-meja').value.trim() : '';
    const hp = document.getElementById('order-hp').value.trim();
    const catatan = document.getElementById('order-catatan').value.trim();

    if (nama.length < 2) {
      errBox.textContent = 'Nama pemesan wajib diisi.';
      errBox.classList.remove('hidden');
      return;
    }
    if (state.serviceType === 'dine_in' && !meja) {
      errBox.textContent = 'Pilih atau isi nomor meja untuk layanan Dine-in.';
      errBox.classList.remove('hidden');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Mengirim pesanan...';

    try {
      const itemsPayload = state.cart.map((line) => ({
        menu_id: line.menu_id,
        qty: line.qty,
        catatan: line.catatan || '',
      }));

      const { data, error } = await db.rpc('create_customer_order', {
        p_nama_pelanggan: nama,
        p_no_hp: hp,
        p_tipe_pesanan: state.serviceType,
        p_nomor_meja: meja,
        p_metode_pembayaran: state.paymentType,
        p_catatan: catatan,
        p_items: itemsPayload,
      });

      if (error) throw error;

      // Simpan kode ke riwayat browser & kosongkan keranjang
      state.recentOrders = [data.kode_pesanan, ...state.recentOrders.filter((c) => c !== data.kode_pesanan)].slice(0, 6);
      saveJson(RECENT_ORDERS_KEY, state.recentOrders);

      state.cart = [];
      saveJson(CART_STORAGE_KEY, state.cart);
      state.trackedOrderCode = data.kode_pesanan;
      state.trackedOrderData = data;

      document.getElementById('form-checkout').reset();
      document.querySelectorAll('#table-quick-chips .t-chip').forEach((c) => c.classList.remove('active'));
      closeCartDrawer();
      await fetchMenus();
      navigateTo('track');
      renderTrackedOrderCard(data);
      showToast(`Pesanan ${data.kode_pesanan} berhasil dikirim ke barista!`, 'success');
    } catch (err) {
      errBox.textContent = err.message || 'Gagal mengirim pesanan.';
      errBox.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Kirim Pesanan ke Barista →';
    }
  });

  // Track order form
  document.getElementById('form-track-order').addEventListener('submit', (e) => {
    e.preventDefault();
    fetchTrackedOrder(document.getElementById('track-code-input').value);
  });

  // Auth Switch Tabs
  document.querySelectorAll('[data-auth-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const isLogin = btn.dataset.authMode === 'login';
      document.querySelectorAll('[data-auth-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('form-admin-login').classList.toggle('hidden', !isLogin);
      document.getElementById('form-admin-register').classList.toggle('hidden', isLogin);
      document.getElementById('auth-alert').classList.add('hidden');
    });
  });

  // Admin Login
  document.getElementById('form-admin-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('auth-alert');
    const btn = document.getElementById('btn-login-submit');
    alertBox.classList.add('hidden');
    btn.disabled = true;

    try {
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      const { data, error } = await db.rpc('login_admin', { p_username: username, p_password: password });
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('Username atau password salah.');
      }
      state.admin = data[0];
      saveJson(ADMIN_SESSION_KEY, state.admin);
      document.getElementById('form-admin-login').reset();
      navigateTo('admin');
      showToast(`Selamat datang, ${state.admin.username}!`, 'success');
    } catch (err) {
      alertBox.className = 'alert-box';
      alertBox.textContent = err.message || 'Login gagal.';
    } finally {
      btn.disabled = false;
    }
  });

  // Admin Register
  document.getElementById('form-admin-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = document.getElementById('auth-alert');
    const btn = document.getElementById('btn-reg-submit');
    alertBox.classList.add('hidden');

    const username = document.getElementById('reg-username').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;

    if (password !== confirm) {
      alertBox.className = 'alert-box';
      alertBox.textContent = 'Konfirmasi password tidak cocok.';
      return;
    }

    btn.disabled = true;
    try {
      const { error } = await db.rpc('register_admin', { p_username: username, p_password: password });
      if (error) throw error;
      document.getElementById('form-admin-register').reset();
      document.querySelector('[data-auth-mode="login"]').click();
      alertBox.className = 'alert-box is-success';
      alertBox.textContent = 'Akun staf berhasil dibuat! Silakan masuk.';
    } catch (err) {
      alertBox.className = 'alert-box';
      alertBox.textContent = err.message || 'Registrasi gagal.';
    } finally {
      btn.disabled = false;
    }
  });

  // Admin Top Actions
  document.getElementById('btn-admin-logout').addEventListener('click', () => {
    state.admin = null;
    saveJson(ADMIN_SESSION_KEY, null);
    navigateTo('home');
    showToast('Anda telah keluar dari mode admin.');
  });

  document.getElementById('btn-admin-refresh').addEventListener('click', () => {
    fetchMenus();
    fetchAdminOrders();
    showToast('Data diperbarui.');
  });

  document.getElementById('btn-toggle-sound').addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    document.getElementById('sound-label').textContent = state.soundEnabled ? 'Suara: Aktif' : 'Suara: Mati';
  });

  // Admin Tabs
  document.querySelectorAll('[data-admin-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.adminTab = tab.dataset.adminTab;
      document.querySelectorAll('[data-admin-tab]').forEach((t) => t.classList.toggle('active', t === tab));
      document.getElementById('admin-tab-orders').classList.toggle('hidden', state.adminTab !== 'orders');
      document.getElementById('admin-tab-menus').classList.toggle('hidden', state.adminTab !== 'menus');
    });
  });

  // Admin Order Filters
  document.getElementById('admin-order-filters').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-order-filter]');
    if (!btn) return;
    state.adminOrderFilter = btn.dataset.orderFilter;
    document.querySelectorAll('#admin-order-filters .cat-chip').forEach((c) => c.classList.toggle('active', c === btn));
    renderAdminOrders();
  });

  // Admin Order Status Transition
  document.getElementById('admin-orders-grid').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-order-id][data-next-status]');
    if (!btn) return;

    const orderId = Number(btn.dataset.orderId);
    const nextStatus = btn.dataset.nextStatus;
    if (nextStatus === 'dibatalkan' && !confirm('Batalkan pesanan ini dan kembalikan stok menu?')) {
      return;
    }

    btn.disabled = true;
    try {
      const { error } = await db.rpc('update_order_status', {
        p_order_id: orderId,
        p_new_status: nextStatus,
      });
      if (error) throw error;
      await Promise.all([fetchAdminOrders(true), fetchMenus()]);
      showToast(`Status pesanan diubah menjadi "${STATUS_LABELS[nextStatus]}".`, 'success');
    } catch (err) {
      showToast('Gagal mengubah status: ' + err.message, 'error');
      btn.disabled = false;
    }
  });

  // Admin Menu Search & Table Actions
  document.getElementById('admin-menu-search').addEventListener('input', (e) => {
    state.adminMenuSearch = e.target.value.trim().toLowerCase();
    renderAdminMenuTable();
  });

  document.getElementById('btn-open-add-menu').addEventListener('click', () => openMenuModal());
  document.getElementById('btn-close-menu-modal').addEventListener('click', closeMenuModal);
  document.getElementById('btn-cancel-menu-modal').addEventListener('click', closeMenuModal);
  document.getElementById('menu-modal-backdrop').addEventListener('click', closeMenuModal);

  document.getElementById('menu-gambar').addEventListener('change', (e) => {
    const file = e.target.files[0];
    const wrap = document.getElementById('menu-img-preview-wrap');
    const img = document.getElementById('menu-img-preview');
    if (file) {
      img.src = URL.createObjectURL(file);
      wrap.classList.remove('hidden');
    }
  });

  document.getElementById('admin-menu-tbody').addEventListener('click', async (e) => {
    const dec = e.target.closest('[data-stok-dec]');
    const inc = e.target.closest('[data-stok-inc]');
    const edit = e.target.closest('[data-menu-edit]');
    const del = e.target.closest('[data-menu-del]');

    if (dec || inc) {
      const id = Number((dec || inc).dataset.stokDec || (dec || inc).dataset.stokInc);
      const menu = state.menus.find((m) => Number(m.id) === id);
      if (!menu) return;
      const nextStok = Number(menu.stok) + (inc ? 1 : -1);
      if (nextStok < 0) return;
      const { error } = await db.from('menus').update({ stok: nextStok }).eq('id', id);
      if (error) showToast('Gagal update stok: ' + error.message, 'error');
      else fetchMenus();
      return;
    }

    if (edit) {
      const id = Number(edit.dataset.menuEdit);
      const menu = state.menus.find((m) => Number(m.id) === id);
      if (menu) openMenuModal(menu);
      return;
    }

    if (del) {
      const id = Number(del.dataset.menuDel);
      const menu = state.menus.find((m) => Number(m.id) === id);
      if (!menu || !confirm(`Hapus menu "${menu.nama_menu}"?`)) return;
      await removeStorageImage(menu.gambar);
      const { error } = await db.from('menus').delete().eq('id', id);
      if (error) showToast('Gagal menghapus menu: ' + error.message, 'error');
      else {
        showToast(`Menu "${menu.nama_menu}" dihapus.`);
        fetchMenus();
      }
    }
  });

  document.getElementById('form-menu-item').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('menu-modal-error');
    const btn = document.getElementById('btn-save-menu-item');
    errBox.classList.add('hidden');
    btn.disabled = true;

    try {
      const id = document.getElementById('edit-menu-id').value;
      const oldImg = document.getElementById('edit-menu-old-img').value;
      const file = document.getElementById('menu-gambar').files[0];

      const payload = {
        nama_menu: document.getElementById('menu-nama').value.trim(),
        kategori: document.getElementById('menu-kategori').value,
        harga: parseInt(document.getElementById('menu-harga').value, 10) || 0,
        stok: parseInt(document.getElementById('menu-stok').value, 10) || 0,
      };

      if (file) {
        const uploadedUrl = await uploadMenuImage(file);
        if (oldImg) await removeStorageImage(oldImg);
        payload.gambar = uploadedUrl;
      }

      if (id) {
        const { error } = await db.from('menus').update(payload).eq('id', Number(id));
        if (error) throw error;
        showToast(`Menu "${payload.nama_menu}" diperbarui.`, 'success');
      } else {
        const { error } = await db.from('menus').insert(payload);
        if (error) throw error;
        showToast(`Menu "${payload.nama_menu}" ditambahkan.`, 'success');
      }

      closeMenuModal();
      await fetchMenus();
    } catch (err) {
      errBox.textContent = err.message || 'Gagal menyimpan menu.';
      errBox.classList.remove('hidden');
    } finally {
      btn.disabled = false;
    }
  });
}

/* ── INIT ─────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  renderRecentOrderChips();
  navigateTo(window.location.hash || 'home');
  fetchMenus();
  initRealtime();
});
