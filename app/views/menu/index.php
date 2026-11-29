<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard Inventaris Cafe</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body style="background-color: #FAF7F2;">
    <nav class="navbar navbar-expand-lg navbar-dark mb-4 shadow-sm" style="background-color: #2C1E16;">
        <div class="container">
            <a class="navbar-brand fw-bold" href="#">☕ Dashboard Admin Cafe</a>
            <div class="d-flex align-items-center gap-2">
                <?php if(!empty($_SESSION['admin_username'])): ?>
                    <span class="badge bg-secondary-subtle text-dark px-2 py-1">Admin: <?= e($_SESSION['admin_username']) ?></span>
                <?php endif; ?>
                <a href="index.php?page=home" class="btn btn-outline-warning btn-sm">Lihat Web Pelanggan</a>
                <a href="index.php?page=logout" class="btn btn-danger btn-sm">Logout</a>
            </div>
        </div>
    </nav>

    <div class="container">
        <?php if(isset($error) && $error): ?>
            <div class="alert alert-danger alert-dismissible fade show shadow-sm border-0" role="alert">
                <?= e($error) ?>
                <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
            </div>
        <?php endif; ?>

        <div class="row">
            <!-- Form Tambah Menu -->
            <div class="col-md-4 mb-4">
                <div class="card shadow-sm border-0 rounded-3">
                    <div class="card-header text-white fw-semibold" style="background-color: #4A3222;">Tambah Menu Baru</div>
                    <div class="card-body">
                        <form method="POST" action="index.php?page=dashboard" enctype="multipart/form-data">
                            <div class="mb-3">
                                <label class="form-label">Nama Menu</label>
                                <input type="text" name="nama_menu" class="form-control" placeholder="Contoh: Es Kopi Susu" required>
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Kategori</label>
                                <select name="kategori" class="form-select" required>
                                    <option value="Makanan">Makanan</option>
                                    <option value="Minuman">Minuman</option>
                                    <option value="Snack">Snack</option>
                                </select>
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Harga (Rp)</label>
                                <input type="number" name="harga" class="form-control" placeholder="Contoh: 18000" required>
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Stok Awal</label>
                                <input type="number" name="stok" class="form-control" placeholder="Contoh: 25" required>
                            </div>
                            <div class="mb-4">
                                <label class="form-label">Foto Menu (JPG/PNG/WEBP)</label>
                                <input type="file" name="gambar" class="form-control" accept="image/*">
                            </div>
                            <button type="submit" class="btn text-white w-100 fw-semibold" style="background-color: #C88A55;">Simpan ke Supabase</button>
                        </form>
                    </div>
                </div>
            </div>

            <!-- Tabel Inventaris -->
            <div class="col-md-8">
                <div class="card shadow-sm border-0 rounded-3 overflow-hidden">
                    <div class="card-header text-white fw-semibold" style="background-color: #2C1E16;">Daftar Inventaris Menu</div>
                    <div class="card-body p-0">
                        <div class="table-responsive">
                            <table class="table table-hover mb-0 text-center align-middle">
                                <thead class="table-light">
                                    <tr>
                                        <th>No</th>
                                        <th>Foto</th>
                                        <th class="text-start">Nama Menu</th>
                                        <th>Kategori</th>
                                        <th>Harga</th>
                                        <th>Stok</th>
                                        <th>Aksi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <?php 
                                    $no = 1;
                                    if(is_array($menus) && count($menus) > 0):
                                        foreach($menus as $m): 
                                    ?>
                                    <tr>
                                        <td><?= $no++ ?></td>
                                        <td>
                                            <?php if(!empty($m['gambar'])): ?>
                                                <img src="<?= e(menu_image_url($m['gambar'])) ?>" alt="Foto" width="50" height="50" class="rounded object-fit-cover shadow-sm">
                                            <?php else: ?>
                                                <span class="text-muted small">-</span>
                                            <?php endif; ?>
                                        </td>
                                        <td class="text-start fw-semibold"><?= e($m['nama_menu']) ?></td>
                                        <td><span class="badge bg-warning text-dark"><?= e($m['kategori']) ?></span></td>
                                        <td>Rp <?= number_format($m['harga'], 0, ',', '.') ?></td>
                                        <td>
                                            <?php if($m['stok'] > 0): ?>
                                                <span class="badge bg-success-subtle text-success px-2 py-1"><?= e($m['stok']) ?></span>
                                            <?php else: ?>
                                                <span class="badge bg-danger-subtle text-danger px-2 py-1">Habis (0)</span>
                                            <?php endif; ?>
                                        </td>
                                        <td>
                                            <div class="d-flex justify-content-center gap-1">
                                                <button type="button" 
                                                    class="btn btn-sm btn-outline-primary btn-edit"
                                                    data-bs-toggle="modal" 
                                                    data-bs-target="#modalEdit"
                                                    data-id="<?= e($m['id']) ?>"
                                                    data-nama="<?= e($m['nama_menu']) ?>"
                                                    data-kategori="<?= e($m['kategori']) ?>"
                                                    data-harga="<?= e($m['harga']) ?>"
                                                    data-stok="<?= e($m['stok']) ?>">
                                                    Edit
                                                </button>
                                                <a href="index.php?page=hapus_menu&id=<?= e($m['id']) ?>" 
                                                   class="btn btn-sm btn-outline-danger"
                                                   onclick="return confirm('Yakin ingin menghapus menu <?= e($m['nama_menu']) ?>?')">
                                                   Hapus
                                                </a>
                                            </div>
                                        </td>
                                    </tr>
                                    <?php 
                                        endforeach;
                                    else:
                                    ?>
                                    <tr>
                                        <td colspan="7" class="py-4 text-muted">Belum ada menu di inventaris.</td>
                                    </tr>
                                    <?php endif; ?>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal Pop-up Edit Menu & Stok -->
    <div class="modal fade" id="modalEdit" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content border-0 shadow">
                <div class="modal-header text-white" style="background-color: #2C1E16;">
                    <h5 class="modal-title fw-bold">Edit Stok & Detail Menu</h5>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <form method="POST" action="index.php?page=edit_menu" enctype="multipart/form-data">
                    <div class="modal-body">
                        <input type="hidden" name="id" id="edit-id">
                        <div class="mb-3">
                            <label class="form-label fw-semibold">Update Stok Tersedia</label>
                            <input type="number" name="stok" id="edit-stok" class="form-control form-control-lg border-warning" required>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Nama Menu</label>
                            <input type="text" name="nama_menu" id="edit-nama" class="form-control" required>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Kategori</label>
                            <select name="kategori" id="edit-kategori" class="form-select" required>
                                <option value="Makanan">Makanan</option>
                                <option value="Minuman">Minuman</option>
                                <option value="Snack">Snack</option>
                            </select>
                        </div>
                        <div class="mb-3">
                            <label class="form-label">Harga (Rp)</label>
                            <input type="number" name="harga" id="edit-harga" class="form-control" required>
                        </div>
                        <div class="mb-2">
                            <label class="form-label">Ganti Foto Menu (Opsional)</label>
                            <input type="file" name="gambar" class="form-control" accept="image/*">
                        </div>
                    </div>
                    <div class="modal-footer bg-light">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Batal</button>
                        <button type="submit" class="btn text-white fw-semibold" style="background-color: #C88A55;">Simpan Perubahan</button>
                    </div>
                </form>
            </div>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
    <script>
        document.querySelectorAll('.btn-edit').forEach(button => {
            button.addEventListener('click', function () {
                document.getElementById('edit-id').value = this.dataset.id;
                document.getElementById('edit-nama').value = this.dataset.nama;
                document.getElementById('edit-kategori').value = this.dataset.kategori;
                document.getElementById('edit-harga').value = this.dataset.harga;
                document.getElementById('edit-stok').value = this.dataset.stok;
            });
        });
    </script>
</body>
</html>
