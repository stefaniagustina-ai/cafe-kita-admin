<?php
require_once 'app/core/Database.php';

class User {
    private $db;

    public function __construct() {
        $this->db = new Database();
    }

    public function getLastError() {
        return $this->db->getLastError();
    }

    public function register($username, $password) {
        $result = $this->db->rpc('register_admin', [
            'p_username' => trim((string) $username),
            'p_password' => (string) $password,
        ]);

        return is_array($result) && count($result) > 0;
    }

    public function login($username, $password) {
        $result = $this->db->rpc('login_admin', [
            'p_username' => trim((string) $username),
            'p_password' => (string) $password,
        ]);

        if (is_array($result) && count($result) > 0) {
            return $result[0];
        }

        return null;
    }
}
?>
