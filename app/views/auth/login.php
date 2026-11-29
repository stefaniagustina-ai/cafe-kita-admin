<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login Admin - Kafe Kita</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body {
            background-color: #FAF7F2;
            font-family: 'Plus Jakarta Sans', sans-serif;
            color: #2C1E16;
        }
        .brand-font {
            font-family: 'Playfair Display', serif;
        }
        .auth-card {
            max-width: 880px;
            border-radius: 20px;
            overflow: hidden;
        }
        .auth-cover {
            background: linear-gradient(rgba(44, 30, 22, 0.55), rgba(44, 30, 22, 0.85)),
                        url('https://images.unsplash.com/photo-1497935586351-b67a49e012bf?auto=format&fit=crop&w=800&q=80') center/cover no-repeat;
            min-height: 460px;
        }
        .form-control {
            padding: 0.7rem 1rem;
            border-radius: 10px;
            border: 1px solid #E2D9CE;
        }
        .form-control:focus {
            border-color: #C88A55;
            box-shadow: 0 0 0 0.2rem rgba(200, 138, 85, 0.2);
        }
        .btn-espresso {
            background-color: #2C1E16;
            color: #FFFFFF;
            padding: 0.75rem;
            border-radius: 10px;
            font-weight: 600;
            transition: background-color 0.2s ease;
        }
        .btn-espresso:hover {
            background-color: #4A3222;
            color: #FFFFFF;
        }
        .link-caramel {
            color: #B46A34;
            font-weight: 600;
        }
    </style>
</head>
<body class="d-flex align-items-center min-vh-100 py-4">
    <div class="container">
        <div class="card auth-card shadow-lg border-0 mx-auto">
            <div class="row g-0">
                <!-- Sisi Kiri: Foto Estetik Kafe -->
                <div class="col-md-6 d-none d-md-flex auth-cover text-white p-5 flex-column justify-content-between">
                    <div>
                        <span class="badge bg-warning text-dark px-3 py-2 rounded-pill fw-semibold">Admin Portal</span>
                    </div>
                    <div>
                        <h3 class="brand-font fw-bold mb-2">☕ Kafe Kita</h3>
                        <p class="small text-light opacity-75 mb-0">Kelola daftar menu, stok harian, dan harga sajian terbaik dengan mudah dalam satu tempat.</p>
                    </div>
                </div>

                <!-- Sisi Kanan: Form Login -->
                <div class="col-md-6 bg-white p-4 p-md-5 d-flex flex-column justify-content-center">
                    <div class="mb-4">
                        <h3 class="brand-font fw-bold mb-1">Selamat Datang</h3>
                        <p class="text-muted small mb-0">Masuk ke akun admin untuk mengelola menu kafe</p>
                    </div>

                    <?php if(isset($error) && $error): ?>
                        <div class="alert alert-danger py-2 small rounded-3 border-0"><?= e($error) ?></div>
                    <?php endif; ?>

                    <form method="POST" action="index.php?page=login">
                        <div class="mb-3">
                            <label class="form-label small fw-semibold">Username</label>
                            <input type="text" name="username" class="form-control" placeholder="Masukkan username admin" autocomplete="username" required>
                        </div>
                        <div class="mb-4">
                            <label class="form-label small fw-semibold">Password</label>
                            <input type="password" name="password" class="form-control" placeholder="••••••••" required>
                        </div>
                        <button type="submit" class="btn btn-espresso w-100 mb-3">Masuk Dashboard</button>
                    </form>

                    <div class="text-center small mt-2">
                        <p class="text-muted mb-2">Belum punya akun admin? <a href="index.php?page=register" class="link-caramel text-decoration-none">Daftar di sini</a></p>
                        <a href="index.php?page=home" class="text-secondary text-decoration-none">← Kembali ke Halaman Pelanggan</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</body>
</html>
