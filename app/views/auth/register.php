<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Daftar Admin - Kafe Kita</title>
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
                        url('https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=800&q=80') center/cover no-repeat;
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
        .btn-caramel {
            background-color: #C88A55;
            color: #FFFFFF;
            padding: 0.75rem;
            border-radius: 10px;
            font-weight: 600;
            transition: background-color 0.2s ease;
        }
        .btn-caramel:hover {
            background-color: #B46A34;
            color: #FFFFFF;
        }
        .link-espresso {
            color: #2C1E16;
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
                        <span class="badge bg-light text-dark px-3 py-2 rounded-pill fw-semibold">Registrasi Staf</span>
                    </div>
                    <div>
                        <h3 class="brand-font fw-bold mb-2">☕ Kafe Kita</h3>
                        <p class="small text-light opacity-75 mb-0">Buat akun pengelola baru untuk mulai menambahkan katalog minuman dan hidangan spesial.</p>
                    </div>
                </div>

                <!-- Sisi Kanan: Form Register -->
                <div class="col-md-6 bg-white p-4 p-md-5 d-flex flex-column justify-content-center">
                    <div class="mb-4">
                        <h3 class="brand-font fw-bold mb-1">Buat Akun Admin</h3>
                        <p class="text-muted small mb-0">Lengkapi data di bawah untuk mendaftarkan pengelola baru</p>
                    </div>

                    <?php if(isset($error) && $error): ?>
                        <div class="alert alert-danger py-2 small rounded-3 border-0"><?= e($error) ?></div>
                    <?php endif; ?>

                    <form method="POST" action="index.php?page=register">
                        <div class="mb-3">
                            <label class="form-label small fw-semibold">Username Baru</label>
                            <input type="text" name="username" class="form-control" placeholder="Ketik username baru" required>
                        </div>
                        <div class="mb-4">
                            <label class="form-label small fw-semibold">Password Baru</label>
                            <input type="password" name="password" class="form-control" placeholder="Buat password yang aman" required>
                        </div>
                        <button type="submit" class="btn btn-caramel w-100 mb-3">Daftar Sekarang</button>
                    </form>

                    <div class="text-center small mt-2">
                        <p class="text-muted mb-2">Sudah punya akun? <a href="index.php?page=login" class="link-espresso text-decoration-none">Login di sini</a></p>
                        <a href="index.php?page=home" class="text-secondary text-decoration-none">← Kembali ke Halaman Pelanggan</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</body>
</html>
