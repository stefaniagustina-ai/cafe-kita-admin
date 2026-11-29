<?php
require_once 'app/models/User.php';
require_once 'app/core/View.php';

class AuthController {
    public function login() {
        if (isset($_SESSION['admin_id'])) {
            header("Location: index.php?page=dashboard");
            exit;
        }

        $error = null;
        if ($_SERVER["REQUEST_METHOD"] == "POST") {
            $userModel = new User();
            $username = isset($_POST['username']) ? $_POST['username'] : '';
            $password = isset($_POST['password']) ? $_POST['password'] : '';
            $admin = $userModel->login($username, $password);

            if ($admin) {
                $_SESSION['admin_id'] = $admin['id'];
                $_SESSION['admin_username'] = $admin['username'];
                header("Location: index.php?page=dashboard");
                exit;
            } else {
                $dbError = $userModel->getLastError();
                $error = $dbError ? $dbError : "Username atau password salah!";
            }
        }
        View::render('auth/login', ['error' => $error]);
    }

    public function register() {
        if (isset($_SESSION['admin_id'])) {
            header("Location: index.php?page=dashboard");
            exit;
        }

        $error = null;
        if ($_SERVER["REQUEST_METHOD"] == "POST") {
            $userModel = new User();
            $username = isset($_POST['username']) ? $_POST['username'] : '';
            $password = isset($_POST['password']) ? $_POST['password'] : '';

            if ($userModel->register($username, $password)) {
                echo "<script>alert('Registrasi berhasil! Silakan login.'); window.location='index.php?page=login';</script>";
                exit;
            } else {
                $dbError = $userModel->getLastError();
                $error = $dbError ? $dbError : "Registrasi gagal. Periksa username atau koneksi Supabase.";
            }
        }
        View::render('auth/register', ['error' => $error]);
    }

    public function logout() {
        session_destroy();
        header("Location: index.php?page=home");
        exit;
    }
}
?>
