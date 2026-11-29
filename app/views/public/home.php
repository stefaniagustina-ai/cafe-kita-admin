<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Katalog Menu - Kafe Kita</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body {
            background-color: #FAF7F2;
            font-family: 'Plus Jakarta Sans', sans-serif;
            color: #2C1E16;
        }
        h1, .brand-font {
            font-family: 'Playfair Display', serif;
        }
        .navbar-cafe {
            background-color: #2C1E16;
        }
        .hero-banner {
            background: linear-gradient(rgba(28, 18, 12, 0.72), rgba(28, 18, 12, 0.78)),
                        url('https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1400&q=80') center/cover no-repeat;
            padding: 95px 0;
        }
        .menu-img {
            height: 220px;
            object-fit: cover;
        }
        .card-menu {
            background-color: #FFFFFF;
            transition: transform 0.25s ease, box-shadow 0.25s ease;
        }
        .card-menu:hover {
            transform: translateY(-6px);
            box-shadow: 0 14px 28px rgba(44, 30, 22, 0.12) !important;
        }
        .badge-kategori {
            background-color: #F3E5D8;
            color: #7A4B2A;
            font-weight: 600;
        }
        .harga-text {
            color: #B46A34;
        }
    </style>
</head>
<body>
    <nav class="navbar navbar-expand-lg navbar-dark navbar-cafe shadow-sm py-3">
        <div class="container">
            <a class="navbar-brand brand-font fs-4 fw-bold" href="index.php?page=home">☕ Kafe Kita</a>
            <a href="index.php?page=login" class="btn btn-outline-warning btn-sm px-3 rounded-pill">Login Admin</a>
        </div>
    </nav>

    <div class="hero-banner text-white mb-5 shadow-sm">
        <div class="container text-center">
            <span class="text-uppercase small fw-semibold tracking-wider text-warning">Freshly Brewed & Homemade</span>
            <h1 class="display-4 fw-bold mt-2 mb-3">Selamat Datang di Kafe Kita</h1>
            <p class="lead text-light opacity-75 mb-0">Nikmati racikan kopi pilihan dan hidangan spesial yang disiapkan hangat hari ini</p>
        </div>
    </div>

    <div class="container mb-5">
        <?php if(isset($error) && $error): ?>
            <div class="alert alert-danger text-center rounded-3 border-0 shadow-sm mb-4">
                <?= e($error) ?>
            </div>
        <?php endif; ?>

        <div class="row">
            <?php if(is_array($menus) && count($menus) > 0): ?>
                <?php foreach($menus as $m): ?>
                <div class="col-md-4 mb-4">
                    <div class="card card-menu shadow-sm border-0 h-100 overflow-hidden rounded-4">
                        <?php $foto = menu_image_url($m['gambar'] ?? ''); ?>
                        <img src="<?= e($foto) ?>" class="card-img-top menu-img" alt="<?= e($m['nama_menu']) ?>">
                        
                        <div class="card-body p-4 d-flex flex-column">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <span class="badge badge-kategori px-3 py-2 rounded-pill"><?= e($m['kategori']) ?></span>
                                <?php if($m['stok'] > 0): ?>
                                    <span class="badge bg-success-subtle text-success rounded-pill px-3 py-2">Tersedia: <?= e($m['stok']) ?></span>
                                <?php else: ?>
                                    <span class="badge bg-danger-subtle text-danger rounded-pill px-3 py-2">Habis</span>
                                <?php endif; ?>
                            </div>
                            <h5 class="card-title fw-bold mt-2 mb-1"><?= e($m['nama_menu']) ?></h5>
                            <p class="card-text harga-text fw-bold fs-5 mt-auto pt-3 mb-0">
                                Rp <?= number_format($m['harga'], 0, ',', '.') ?>
                            </p>
                        </div>
                    </div>
                </div>
                <?php endforeach; ?>
            <?php else: ?>
                <div class="col-12">
                    <div class="alert alert-warning text-center rounded-3 border-0 shadow-sm">
                        Belum ada menu yang ditambahkan oleh admin. Silakan login sebagai admin untuk menambah menu pertama!
                    </div>
                </div>
            <?php endif; ?>
        </div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
