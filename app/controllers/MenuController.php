<?php
require_once 'app/models/Menu.php';
require_once 'app/core/View.php';

class MenuController {
    public function index() {
        if (!isset($_SESSION['admin_id'])) {
            header("Location: index.php?page=login");
            exit;
        }

        $model = new Menu();

        if ($_SERVER["REQUEST_METHOD"] == "POST") {
            $gambar = null;

            if (isset($_FILES['gambar']) && $_FILES['gambar']['error'] === UPLOAD_ERR_OK) {
                $gambar = $model->uploadGambar($_FILES['gambar']);
                if ($gambar === null && $model->getLastError()) {
                    $_SESSION['flash_error'] = "Menu tidak tersimpan: " . $model->getLastError();
                    header("Location: index.php?page=dashboard");
                    exit;
                }
            }

            $ok = $model->tambahMenu(
                $_POST['nama_menu'],
                $_POST['kategori'],
                $_POST['harga'],
                $_POST['stok'],
                $gambar
            );

            if (!$ok) {
                $_SESSION['flash_error'] = $model->getLastError() ?: "Gagal menambah menu ke Supabase.";
            }

            header("Location: index.php?page=dashboard");
            exit;
        }

        $flashError = isset($_SESSION['flash_error']) ? $_SESSION['flash_error'] : null;
        unset($_SESSION['flash_error']);

        $menus = $model->getAllMenus();
        $error = $flashError ?: $model->getLastError();

        View::render('menu/index', [
            'menus' => $menus,
            'error' => $error,
        ]);
    }

    public function edit() {
        if (!isset($_SESSION['admin_id'])) {
            header("Location: index.php?page=login");
            exit;
        }

        if ($_SERVER["REQUEST_METHOD"] == "POST") {
            $model = new Menu();
            $gambarBaru = null;

            if (isset($_FILES['gambar']) && $_FILES['gambar']['error'] === UPLOAD_ERR_OK) {
                $gambarBaru = $model->uploadGambar($_FILES['gambar']);
                if ($gambarBaru === null && $model->getLastError()) {
                    $_SESSION['flash_error'] = "Gagal mengunggah foto baru: " . $model->getLastError();
                    header("Location: index.php?page=dashboard");
                    exit;
                }
            }

            $ok = $model->updateMenu(
                $_POST['id'],
                $_POST['nama_menu'],
                $_POST['kategori'],
                $_POST['harga'],
                $_POST['stok'],
                $gambarBaru
            );

            if (!$ok) {
                $_SESSION['flash_error'] = $model->getLastError() ?: "Gagal memperbarui menu.";
            }
        }

        header("Location: index.php?page=dashboard");
        exit;
    }

    public function hapus() {
        if (!isset($_SESSION['admin_id'])) {
            header("Location: index.php?page=login");
            exit;
        }

        if (isset($_GET['id'])) {
            $model = new Menu();
            if (!$model->hapusMenu($_GET['id'])) {
                $_SESSION['flash_error'] = $model->getLastError() ?: "Gagal menghapus menu.";
            }
        }

        header("Location: index.php?page=dashboard");
        exit;
    }
}
?>
