<?php
define('SUPABASE_URL', 'https://qsdfqcmfniqtciyjtdld.supabase.co');
// Gunakan Publishable/Anon key atau Secret/Service Role key dari Project Settings -> API
define('SUPABASE_KEY', 'sb_publishable_4iPbHHB_4E3jjecSg5cjHA_qA0vpOkO');
define('SUPABASE_STORAGE_BUCKET', 'menu-images');

function e($teks) {
    return htmlspecialchars((string) $teks, ENT_QUOTES, "UTF-8");
}

function menu_image_url($gambar) {
    $gambar = trim((string) $gambar);
    if ($gambar === '') {
        return 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80';
    }

    if (preg_match('#^https?://#i', $gambar)) {
        return $gambar;
    }

    if (file_exists('uploads/' . $gambar)) {
        return 'uploads/' . $gambar;
    }

    return rtrim(SUPABASE_URL, '/') . '/storage/v1/object/public/' . SUPABASE_STORAGE_BUCKET . '/' . rawurlencode($gambar);
}
?>
