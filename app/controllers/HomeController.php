<?php
require_once 'app/models/Menu.php';
require_once 'app/core/View.php';

class HomeController {
    public function index() {
        $model = new Menu();
        $menus = $model->getAllMenus();

        View::render('public/home', [
            'menus' => $menus,
            'error' => $model->getLastError(),
        ]);
    }
}
?>
