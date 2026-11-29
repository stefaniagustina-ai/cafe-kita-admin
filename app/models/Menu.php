<?php
require_once 'app/core/Database.php';

class Menu {
    private $db;

    public function __construct() {
        $this->db = new Database();
    }

    public function getLastError() {
        return $this->db->getLastError();
    }

    public function getAllMenus() {
        return $this->db->select('menus', [
            'select' => '*',
            'order' => 'id.desc',
        ]);
    }

    public function getMenuById($id) {
        $rows = $this->db->select('menus', [
            'select' => '*',
            'id' => 'eq.' . (int) $id,
            'limit' => 1,
        ]);

        return count($rows) > 0 ? $rows[0] : null;
    }

    public function uploadGambar($file) {
        if (!isset($file['error']) || $file['error'] !== UPLOAD_ERR_OK) {
            return null;
        }

        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $mimeMap = [
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'webp' => 'image/webp',
        ];

        if (!isset($mimeMap[$ext])) {
            return null;
        }

        $namaFile = time() . '_' . uniqid() . '.' . $ext;
        return $this->db->uploadFile(
            SUPABASE_STORAGE_BUCKET,
            $namaFile,
            $file['tmp_name'],
            $mimeMap[$ext]
        );
    }

    public function tambahMenu($nama, $kategori, $harga, $stok, $gambar) {
        return $this->db->insert('menus', [
            'nama_menu' => trim((string) $nama),
            'kategori' => trim((string) $kategori),
            'harga' => (int) $harga,
            'stok' => (int) $stok,
            'gambar' => $gambar,
        ]);
    }

    public function updateMenu($id, $nama, $kategori, $harga, $stok, $gambar = null) {
        $payload = [
            'nama_menu' => trim((string) $nama),
            'kategori' => trim((string) $kategori),
            'harga' => (int) $harga,
            'stok' => (int) $stok,
        ];

        if ($gambar !== null) {
            $oldMenu = $this->getMenuById($id);
            if ($oldMenu && !empty($oldMenu['gambar'])) {
                $this->hapusGambarLama($oldMenu['gambar']);
            }
            $payload['gambar'] = $gambar;
        }

        return $this->db->update('menus', ['id' => 'eq.' . (int) $id], $payload);
    }

    public function hapusMenu($id) {
        $menu = $this->getMenuById($id);
        if ($menu && !empty($menu['gambar'])) {
            $this->hapusGambarLama($menu['gambar']);
        }

        return $this->db->delete('menus', ['id' => 'eq.' . (int) $id]);
    }

    private function hapusGambarLama($gambar) {
        $prefix = rtrim(SUPABASE_URL, '/') . '/storage/v1/object/public/' . SUPABASE_STORAGE_BUCKET . '/';
        if (strpos($gambar, $prefix) === 0) {
            $objectPath = rawurldecode(substr($gambar, strlen($prefix)));
            if ($objectPath !== '') {
                $this->db->deleteFile(SUPABASE_STORAGE_BUCKET, $objectPath);
            }
            return;
        }

        if (!preg_match('#^https?://#i', $gambar) && file_exists('uploads/' . $gambar)) {
            unlink('uploads/' . $gambar);
        }
    }
}
?>
