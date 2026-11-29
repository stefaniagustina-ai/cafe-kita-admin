const SUPABASE_URL = 'https://qsdfqcmfniqtciyjtdld.supabase.co';
const SUPABASE_KEY = 'sb_publishable_4iPbHHB_4E3jjecSg5cjHA_qA0vpOkO';
const SUPABASE_BUCKET = 'menu-images';
const ADMIN_STORAGE_KEY = 'kafe_kita_admin';
const FALLBACK_IMG = 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let allMenus = [];
let selectedCategory = 'Semua';
let searchKeyword = '';
let currentAdmin = loadAdminSession();
let editModalInstance = null;

function loadAdminSession() {
    try {
        const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function saveAdminSession(admin) {
    currentAdmin = admin;
    if (admin) {
        localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(admin));
    } else {
        localStorage.removeItem(ADMIN_STORAGE_KEY);
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
}

function formatRupiah(angka) {
    return 'Rp ' + Number(angka || 0).toLocaleString('id-ID');
}

function resolveMenuImageUrl(gambar) {
    const val = (gambar || '').trim();
    if (!val) return FALLBACK_IMG;
    if (/^https?:\/\//i.test(val)) return val;
    return `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${encodeURIComponent(val)}`;
}

function showGlobalAlert(message, type = 'danger') {
    const box = document.getElementById('global-alert');
    const textEl = document.getElementById('global-alert-text');
    box.className = `alert alert-${type} alert-dismissible fade show border-0 shadow-sm`;
    textEl.textContent = message;
}

function hideGlobalAlert() {
    document.getElementById('global-alert').classList.add('d-none');
}

function updateNavbar() {
    const adminBadge = document.getElementById('nav-admin-badge');
    const btnHome = document.getElementById('btn-nav-home');
    const btnDash = document.getElementById('btn-nav-dashboard');
    const btnLogin = document.getElementById('btn-nav-login');
    const btnLogout = document.getElementById('btn-nav-logout');

    if (currentAdmin) {
        adminBadge.textContent = `Admin: ${currentAdmin.username}`;
        adminBadge.classList.remove('d-none');
        btnHome.classList.remove('d-none');
        btnDash.classList.remove('d-none');
        btnLogin.classList.add('d-none');
        btnLogout.classList.remove('d-none');
    } else {
        adminBadge.classList.add('d-none');
        btnHome.classList.add('d-none');
        btnDash.classList.add('d-none');
        btnLogin.classList.remove('d-none');
        btnLogout.classList.add('d-none');
    }
}

function navigateTo(route) {
    hideGlobalAlert();
    let target = route.replace(/^#/, '') || 'home';

    if (target === 'dashboard' && !currentAdmin) {
        target = 'login';
    }
    if ((target === 'login' || target === 'register') && currentAdmin) {
        target = 'dashboard';
    }

    ['home', 'login', 'register', 'dashboard'].forEach((name) => {
        const el = document.getElementById(`view-${name}`);
        if (el) el.classList.toggle('d-none', name !== target);
    });

    updateNavbar();

    if (window.location.hash !== `#${target}`) {
        history.replaceState(null, '', `#${target}`);
    }
}

function renderPublicMenus() {
    const grid = document.getElementById('public-menu-grid');
    const filtered = allMenus.filter((m) => {
        const matchKat = selectedCategory === 'Semua' || m.kategori === selectedCategory;
        const matchSearch = !searchKeyword || (m.nama_menu || '').toLowerCase().includes(searchKeyword);
        return matchKat && matchSearch;
    });

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div class="col-12">
                <div class="alert alert-warning text-center rounded-3 border-0 shadow-sm">
                    Belum ada menu yang sesuai. Silakan login sebagai admin untuk menambah menu!
                </div>
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered.map((m) => {
        const foto = escapeHtml(resolveMenuImageUrl(m.gambar));
        const nama = escapeHtml(m.nama_menu);
        const kat = escapeHtml(m.kategori);
        const stok = Number(m.stok || 0);
        const badgeStok = stok > 0
            ? `<span class="badge bg-success-subtle text-success rounded-pill px-3 py-2">Tersedia: ${stok}</span>`
            : `<span class="badge bg-danger-subtle text-danger rounded-pill px-3 py-2">Habis</span>`;

        return `
            <div class="col-md-4 mb-4">
                <div class="card card-menu shadow-sm border-0 h-100 overflow-hidden rounded-4">
                    <img src="${foto}" class="card-img-top menu-img" alt="${nama}" onerror="this.src='${FALLBACK_IMG}'">
                    <div class="card-body p-4 d-flex flex-column">
                        <div class="d-flex justify-content-between align-items-center mb-2">
                            <span class="badge badge-kategori px-3 py-2 rounded-pill">${kat}</span>
                            ${badgeStok}
                        </div>
                        <h5 class="card-title fw-bold mt-2 mb-1">${nama}</h5>
                        <p class="card-text harga-text fw-bold fs-5 mt-auto pt-3 mb-0">${formatRupiah(m.harga)}</p>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function renderAdminTable() {
    const tbody = document.getElementById('admin-menu-tbody');
    if (allMenus.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="py-4 text-muted">Belum ada menu di inventaris.</td></tr>';
        return;
    }

    tbody.innerHTML = allMenus.map((m, idx) => {
        const nama = escapeHtml(m.nama_menu);
        const kat = escapeHtml(m.kategori);
        const stok = Number(m.stok || 0);
        const fotoHtml = m.gambar
            ? `<img src="${escapeHtml(resolveMenuImageUrl(m.gambar))}" alt="Foto" width="50" height="50" class="rounded object-fit-cover shadow-sm" onerror="this.style.display='none'">`
            : '<span class="text-muted small">-</span>';

        const stokHtml = `
            <div class="d-inline-flex align-items-center gap-1">
                <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2 btn-stok-minus" data-id="${m.id}" data-stok="${stok}" ${stok <= 0 ? 'disabled' : ''}>-</button>
                <span class="badge ${stok > 0 ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'} px-2 py-1">${stok > 0 ? stok : 'Habis (0)'}</span>
                <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2 btn-stok-plus" data-id="${m.id}" data-stok="${stok}">+</button>
            </div>
        `;

        return `
            <tr>
                <td>${idx + 1}</td>
                <td>${fotoHtml}</td>
                <td class="text-start fw-semibold">${nama}</td>
                <td><span class="badge bg-warning text-dark">${kat}</span></td>
                <td>${formatRupiah(m.harga)}</td>
                <td>${stokHtml}</td>
                <td>
                    <div class="d-flex justify-content-center gap-1">
                        <button type="button" class="btn btn-sm btn-outline-primary btn-edit" data-id="${m.id}">Edit</button>
                        <button type="button" class="btn btn-sm btn-outline-danger btn-delete" data-id="${m.id}">Hapus</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function fetchMenus() {
    const { data, error } = await db
        .from('menus')
        .select('*')
        .order('id', { ascending: false });

    if (error) {
        showGlobalAlert('Gagal memuat data menu dari Supabase: ' + error.message);
        return;
    }

    allMenus = data || [];
    renderPublicMenus();
    renderAdminTable();
}

async function uploadImageToStorage(file) {
    if (!file) return null;
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const allowed = ['jpg', 'jpeg', 'png', 'webp'];
    if (!allowed.includes(ext)) {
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

async function deleteOldStorageImage(gambarUrl) {
    if (!gambarUrl) return;
    const marker = `/storage/v1/object/public/${SUPABASE_BUCKET}/`;
    const idx = gambarUrl.indexOf(marker);
    if (idx < 0) return;

    const objectPath = decodeURIComponent(gambarUrl.slice(idx + marker.length).split('?')[0]);
    if (!objectPath) return;

    await db.storage.from(SUPABASE_BUCKET).remove([objectPath]).catch(() => {});
}

function setupRealtime() {
    const dot = document.getElementById('realtime-dot');
    const text = document.getElementById('realtime-text');

    db.channel('web-menus-realtime')
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'menus' },
            () => {
                fetchMenus();
            }
        )
        .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                dot.classList.remove('offline');
                text.textContent = 'Live Realtime';
            } else {
                dot.classList.add('offline');
                text.textContent = status === 'CHANNEL_ERROR' ? 'Mode Refresh Manual' : 'Menghubungkan...';
            }
        });
}

function bindEvents() {
    window.addEventListener('hashchange', () => navigateTo(window.location.hash));

    document.getElementById('btn-nav-home').addEventListener('click', () => navigateTo('home'));
    document.getElementById('btn-nav-dashboard').addEventListener('click', () => navigateTo('dashboard'));
    document.getElementById('btn-nav-login').addEventListener('click', () => navigateTo('login'));
    document.getElementById('btn-nav-logout').addEventListener('click', () => {
        saveAdminSession(null);
        navigateTo('home');
    });
    document.getElementById('btn-refresh-admin').addEventListener('click', fetchMenus);

    document.getElementById('public-search').addEventListener('input', (e) => {
        searchKeyword = e.target.value.trim().toLowerCase();
        renderPublicMenus();
    });

    document.querySelectorAll('.filter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            selectedCategory = btn.dataset.kat;
            document.querySelectorAll('.filter-btn').forEach((b) => {
                b.classList.toggle('btn-dark', b === btn);
                b.classList.toggle('btn-outline-dark', b !== btn);
            });
            renderPublicMenus();
        });
    });

    document.getElementById('form-login').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('login-error');
        const submitBtn = document.getElementById('btn-login-submit');
        errBox.classList.add('d-none');
        submitBtn.disabled = true;

        try {
            const username = document.getElementById('login-username').value.trim();
            const password = document.getElementById('login-password').value;

            const { data, error } = await db.rpc('login_admin', {
                p_username: username,
                p_password: password,
            });

            if (error) throw error;
            if (!data || data.length === 0) {
                errBox.textContent = 'Username atau password salah!';
                errBox.classList.remove('d-none');
                return;
            }

            saveAdminSession(data[0]);
            document.getElementById('form-login').reset();
            navigateTo('dashboard');
        } catch (err) {
            errBox.textContent = err.message || 'Gagal login ke Supabase.';
            errBox.classList.remove('d-none');
        } finally {
            submitBtn.disabled = false;
        }
    });

    document.getElementById('form-register').addEventListener('submit', async (e) => {
        e.preventDefault();
        const errBox = document.getElementById('register-error');
        const submitBtn = document.getElementById('btn-register-submit');
        errBox.classList.add('d-none');
        submitBtn.disabled = true;

        try {
            const username = document.getElementById('register-username').value.trim();
            const password = document.getElementById('register-password').value;

            const { error } = await db.rpc('register_admin', {
                p_username: username,
                p_password: password,
            });

            if (error) throw error;

            document.getElementById('form-register').reset();
            navigateTo('login');
            showGlobalAlert('Registrasi berhasil! Silakan login dengan akun baru Anda.', 'success');
        } catch (err) {
            errBox.textContent = err.message || 'Registrasi gagal.';
            errBox.classList.remove('d-none');
        } finally {
            submitBtn.disabled = false;
        }
    });

    document.getElementById('form-add-menu').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-add-submit');
        submitBtn.disabled = true;

        try {
            const file = document.getElementById('add-gambar').files[0];
            const gambarUrl = file ? await uploadImageToStorage(file) : null;

            const payload = {
                nama_menu: document.getElementById('add-nama').value.trim(),
                kategori: document.getElementById('add-kategori').value,
                harga: parseInt(document.getElementById('add-harga').value, 10),
                stok: parseInt(document.getElementById('add-stok').value, 10),
                gambar: gambarUrl,
            };

            const { error } = await db.from('menus').insert(payload);
            if (error) throw error;

            document.getElementById('form-add-menu').reset();
            await fetchMenus();
            showGlobalAlert(`Menu "${payload.nama_menu}" berhasil ditambahkan.`, 'success');
        } catch (err) {
            showGlobalAlert('Gagal menambah menu: ' + err.message);
        } finally {
            submitBtn.disabled = false;
        }
    });

    document.getElementById('admin-menu-tbody').addEventListener('click', async (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const id = Number(btn.dataset.id);

        if (btn.classList.contains('btn-stok-minus') || btn.classList.contains('btn-stok-plus')) {
            const currentStok = Number(btn.dataset.stok);
            const nextStok = btn.classList.contains('btn-stok-plus') ? currentStok + 1 : currentStok - 1;
            if (nextStok < 0) return;

            const { error } = await db.from('menus').update({ stok: nextStok }).eq('id', id);
            if (error) {
                showGlobalAlert('Gagal update stok: ' + error.message);
            } else {
                await fetchMenus();
            }
            return;
        }

        if (btn.classList.contains('btn-edit')) {
            const menu = allMenus.find((m) => Number(m.id) === id);
            if (!menu) return;
            document.getElementById('edit-id').value = menu.id;
            document.getElementById('edit-old-gambar').value = menu.gambar || '';
            document.getElementById('edit-nama').value = menu.nama_menu;
            document.getElementById('edit-kategori').value = menu.kategori;
            document.getElementById('edit-harga').value = menu.harga;
            document.getElementById('edit-stok').value = menu.stok;
            document.getElementById('edit-gambar').value = '';
            editModalInstance.show();
            return;
        }

        if (btn.classList.contains('btn-delete')) {
            const menu = allMenus.find((m) => Number(m.id) === id);
            if (!menu) return;
            if (!confirm(`Yakin ingin menghapus menu "${menu.nama_menu}"?`)) return;

            await deleteOldStorageImage(menu.gambar);
            const { error } = await db.from('menus').delete().eq('id', id);
            if (error) {
                showGlobalAlert('Gagal menghapus menu: ' + error.message);
            } else {
                await fetchMenus();
                showGlobalAlert(`Menu "${menu.nama_menu}" berhasil dihapus.`, 'success');
            }
        }
    });

    document.getElementById('form-edit-menu').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('btn-edit-submit');
        submitBtn.disabled = true;

        try {
            const id = Number(document.getElementById('edit-id').value);
            const oldGambar = document.getElementById('edit-old-gambar').value;
            const file = document.getElementById('edit-gambar').files[0];

            const payload = {
                nama_menu: document.getElementById('edit-nama').value.trim(),
                kategori: document.getElementById('edit-kategori').value,
                harga: parseInt(document.getElementById('edit-harga').value, 10),
                stok: parseInt(document.getElementById('edit-stok').value, 10),
            };

            if (file) {
                const newUrl = await uploadImageToStorage(file);
                if (oldGambar) await deleteOldStorageImage(oldGambar);
                payload.gambar = newUrl;
            }

            const { error } = await db.from('menus').update(payload).eq('id', id);
            if (error) throw error;

            editModalInstance.hide();
            await fetchMenus();
            showGlobalAlert(`Menu "${payload.nama_menu}" berhasil diperbarui.`, 'success');
        } catch (err) {
            showGlobalAlert('Gagal memperbarui menu: ' + err.message);
        } finally {
            submitBtn.disabled = false;
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    editModalInstance = new bootstrap.Modal(document.getElementById('modalEdit'));
    bindEvents();
    navigateTo(window.location.hash || 'home');
    fetchMenus();
    setupRealtime();
});
