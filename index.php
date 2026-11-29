<?php
session_start();

require_once 'config/database.php';
require_once 'app/controllers/AuthController.php';
require_once 'app/controllers/MenuController.php';
require_once 'app/controllers/HomeController.php';

$page = isset($_GET['page']) ? $_GET['page'] : 'home';

$authController = new AuthController();
$menuController = new MenuController();
$homeController = new HomeController();

switch ($page) {
    case 'home':
        $homeController->index();
        break;
    case 'login':
        $authController->login();
        break;
    case 'register':
        $authController->register();
        break;
    case 'logout':
        $authController->logout();
        break;
    case 'dashboard':
        $menuController->index();
        break;
    case 'edit_menu':
        $menuController->edit();
        break;
    case 'hapus_menu':
        $menuController->hapus();
        break;
    default:
        echo "404 - Halaman tidak ditemukan!";
        break;
}
?>
