-- ============================================================================
-- Migrasi Database Kafe Kita: XAMPP (MySQL) -> Supabase (PostgreSQL + Storage)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> Run
-- Aman dijalankan meski tabel users, menus, dan bucket menu-images sudah ada.
-- ============================================================================

-- 1. Aktifkan ekstensi pgcrypto untuk hashing password (bcrypt)
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 2. Tabel users (Admin web & mobile)
CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    nama_lengkap VARCHAR(100) DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS nama_lengkap VARCHAR(100) DEFAULT '';
ALTER TABLE public.users ALTER COLUMN nama_lengkap DROP NOT NULL;
ALTER TABLE public.users ALTER COLUMN nama_lengkap SET DEFAULT '';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Enkripsi password lama yang masih plain-text (mis. akun 'admin' -> 'admin123')
UPDATE public.users
SET password = extensions.crypt(password, extensions.gen_salt('bf'))
WHERE password IS NOT NULL
  AND password NOT LIKE '$2%';

-- 3. Tabel menus (Inventaris menu kafe)
CREATE TABLE IF NOT EXISTS public.menus (
    id SERIAL PRIMARY KEY,
    nama_menu VARCHAR(100) NOT NULL,
    kategori VARCHAR(50) NOT NULL,
    harga INTEGER NOT NULL DEFAULT 0,
    stok INTEGER NOT NULL DEFAULT 0,
    gambar TEXT DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.menus ADD COLUMN IF NOT EXISTS gambar TEXT DEFAULT NULL;
ALTER TABLE public.menus ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 4. Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menus ENABLE ROW LEVEL SECURITY;

-- Hapus policy lama pada tabel users agar hash password tidak bisa dibaca langsung via API
DROP POLICY IF EXISTS "Akses penuh users" ON public.users;

-- Rapikan policy pada tabel menus
DROP POLICY IF EXISTS "Akses penuh menus" ON public.menus;
DROP POLICY IF EXISTS "Allow public read menus" ON public.menus;
CREATE POLICY "Allow public read menus"
    ON public.menus FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "Allow public insert menus" ON public.menus;
CREATE POLICY "Allow public insert menus"
    ON public.menus FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update menus" ON public.menus;
CREATE POLICY "Allow public update menus"
    ON public.menus FOR UPDATE
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public delete menus" ON public.menus;
CREATE POLICY "Allow public delete menus"
    ON public.menus FOR DELETE
    TO anon, authenticated
    USING (true);

-- 5. Fungsi RPC register_admin & login_admin (dipakai bersama oleh Web PHP & Flutter)
CREATE OR REPLACE FUNCTION public.register_admin(
    p_username TEXT,
    p_password TEXT
)
RETURNS TABLE(id BIGINT, username TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_username TEXT := TRIM(p_username);
BEGIN
    IF v_username IS NULL OR LENGTH(v_username) < 3 THEN
        RAISE EXCEPTION 'Username minimal 3 karakter.';
    END IF;

    IF p_password IS NULL OR LENGTH(p_password) < 4 THEN
        RAISE EXCEPTION 'Password minimal 4 karakter.';
    END IF;

    IF EXISTS (SELECT 1 FROM public.users u WHERE LOWER(u.username) = LOWER(v_username)) THEN
        RAISE EXCEPTION 'Username "%" sudah terdaftar.', v_username;
    END IF;

    RETURN QUERY
    INSERT INTO public.users (username, password, nama_lengkap)
    VALUES (v_username, crypt(p_password, gen_salt('bf')), v_username)
    RETURNING users.id::BIGINT, users.username::TEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.login_admin(
    p_username TEXT,
    p_password TEXT
)
RETURNS TABLE(id BIGINT, username TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_username TEXT := TRIM(p_username);
BEGIN
    IF v_username IS NULL OR p_password IS NULL THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT u.id::BIGINT, u.username::TEXT
    FROM public.users u
    WHERE LOWER(u.username) = LOWER(v_username)
      AND crypt(
            p_password,
            CASE
                WHEN LEFT(u.password, 4) = '$2y$' THEN '$2a$' || SUBSTR(u.password, 5)
                ELSE u.password
            END
          ) = CASE
                WHEN LEFT(u.password, 4) = '$2y$' THEN '$2a$' || SUBSTR(u.password, 5)
                ELSE u.password
              END
    LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.register_admin(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_admin(TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.login_admin(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.login_admin(TEXT, TEXT) TO anon, authenticated;

-- 6. Supabase Storage bucket untuk foto menu
INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Akses publik gambar menu" ON storage.objects;
DROP POLICY IF EXISTS "Public read menu-images" ON storage.objects;
CREATE POLICY "Public read menu-images"
    ON storage.objects FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Public upload menu-images" ON storage.objects;
CREATE POLICY "Public upload menu-images"
    ON storage.objects FOR INSERT
    TO anon, authenticated
    WITH CHECK (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Public update menu-images" ON storage.objects;
CREATE POLICY "Public update menu-images"
    ON storage.objects FOR UPDATE
    TO anon, authenticated
    USING (bucket_id = 'menu-images')
    WITH CHECK (bucket_id = 'menu-images');

DROP POLICY IF EXISTS "Public delete menu-images" ON storage.objects;
CREATE POLICY "Public delete menu-images"
    ON storage.objects FOR DELETE
    TO anon, authenticated
    USING (bucket_id = 'menu-images');

-- 7. Tabel orders & order_items (Pesanan Pelanggan Arundary Cafea and Space)
CREATE TABLE IF NOT EXISTS public.orders (
    id BIGSERIAL PRIMARY KEY,
    kode_pesanan VARCHAR(32) NOT NULL UNIQUE,
    nama_pelanggan VARCHAR(100) NOT NULL,
    no_hp VARCHAR(30) DEFAULT '',
    tipe_pesanan VARCHAR(20) NOT NULL DEFAULT 'dine_in'
        CHECK (tipe_pesanan IN ('dine_in', 'takeaway')),
    nomor_meja VARCHAR(20) DEFAULT '',
    metode_pembayaran VARCHAR(30) NOT NULL DEFAULT 'kasir'
        CHECK (metode_pembayaran IN ('kasir', 'qris_kasir')),
    catatan TEXT DEFAULT '',
    total_harga INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'baru'
        CHECK (status IN ('baru', 'diterima', 'disiapkan', 'siap', 'selesai', 'dibatalkan')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    menu_id INTEGER REFERENCES public.menus(id) ON DELETE SET NULL,
    nama_menu VARCHAR(100) NOT NULL,
    harga_satuan INTEGER NOT NULL DEFAULT 0,
    qty INTEGER NOT NULL CHECK (qty > 0),
    subtotal INTEGER NOT NULL DEFAULT 0,
    catatan_item TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_status_created ON public.orders (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);

-- RLS untuk orders & order_items
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read orders" ON public.orders;
CREATE POLICY "Allow public read orders"
    ON public.orders FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "Allow public read order_items" ON public.order_items;
CREATE POLICY "Allow public read order_items"
    ON public.order_items FOR SELECT
    TO anon, authenticated
    USING (true);

-- 8. RPC Atomik Pemesanan Pelanggan & Manajemen Status + Stok Otomatis
CREATE OR REPLACE FUNCTION public.create_customer_order(
    p_nama_pelanggan TEXT,
    p_no_hp TEXT DEFAULT '',
    p_tipe_pesanan TEXT DEFAULT 'dine_in',
    p_nomor_meja TEXT DEFAULT '',
    p_metode_pembayaran TEXT DEFAULT 'kasir',
    p_catatan TEXT DEFAULT '',
    p_items JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_nama TEXT := TRIM(COALESCE(p_nama_pelanggan, ''));
    v_hp TEXT := TRIM(COALESCE(p_no_hp, ''));
    v_tipe TEXT := LOWER(TRIM(COALESCE(p_tipe_pesanan, 'dine_in')));
    v_meja TEXT := TRIM(COALESCE(p_nomor_meja, ''));
    v_metode TEXT := LOWER(TRIM(COALESCE(p_metode_pembayaran, 'kasir')));
    v_catatan TEXT := TRIM(COALESCE(p_catatan, ''));
    v_order_id BIGINT;
    v_kode TEXT;
    v_total INTEGER := 0;
    v_item JSONB;
    v_menu RECORD;
    v_menu_id INTEGER;
    v_qty INTEGER;
    v_item_note TEXT;
    v_subtotal INTEGER;
    v_result JSONB;
BEGIN
    IF LENGTH(v_nama) < 2 THEN
        RAISE EXCEPTION 'Nama pemesan wajib diisi (minimal 2 karakter).';
    END IF;

    IF v_tipe NOT IN ('dine_in', 'takeaway') THEN
        RAISE EXCEPTION 'Tipe pesanan tidak valid.';
    END IF;

    IF v_tipe = 'dine_in' AND LENGTH(v_meja) = 0 THEN
        RAISE EXCEPTION 'Nomor meja wajib diisi untuk pesanan Dine In.';
    END IF;

    IF v_tipe = 'takeaway' THEN
        v_meja := '';
    END IF;

    IF v_metode NOT IN ('kasir', 'qris_kasir') THEN
        v_metode := 'kasir';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Keranjang pesanan tidak boleh kosong.';
    END IF;

    v_kode := 'ARU-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYMMDD') || '-' ||
              UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));

    INSERT INTO public.orders (
        kode_pesanan, nama_pelanggan, no_hp, tipe_pesanan, nomor_meja,
        metode_pembayaran, catatan, total_harga, status
    )
    VALUES (
        v_kode, v_nama, v_hp, v_tipe, v_meja,
        v_metode, v_catatan, 0, 'baru'
    )
    RETURNING id INTO v_order_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_menu_id := (v_item->>'menu_id')::INTEGER;
        v_qty := COALESCE((v_item->>'qty')::INTEGER, 0);
        v_item_note := TRIM(COALESCE(v_item->>'catatan', ''));

        IF v_menu_id IS NULL OR v_qty <= 0 THEN
            RAISE EXCEPTION 'Item pesanan tidak valid.';
        END IF;

        SELECT id, nama_menu, harga, stok
        INTO v_menu
        FROM public.menus
        WHERE id = v_menu_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Menu dengan ID % tidak ditemukan.', v_menu_id;
        END IF;

        IF v_menu.stok < v_qty THEN
            RAISE EXCEPTION 'Stok "%" tidak mencukupi (tersisa %).', v_menu.nama_menu, v_menu.stok;
        END IF;

        UPDATE public.menus
        SET stok = stok - v_qty
        WHERE id = v_menu_id;

        v_subtotal := v_menu.harga * v_qty;
        v_total := v_total + v_subtotal;

        INSERT INTO public.order_items (
            order_id, menu_id, nama_menu, harga_satuan, qty, subtotal, catatan_item
        )
        VALUES (
            v_order_id, v_menu.id, v_menu.nama_menu, v_menu.harga, v_qty, v_subtotal, v_item_note
        );
    END LOOP;

    UPDATE public.orders
    SET total_harga = v_total, updated_at = NOW()
    WHERE id = v_order_id;

    SELECT jsonb_build_object(
        'id', o.id,
        'kode_pesanan', o.kode_pesanan,
        'nama_pelanggan', o.nama_pelanggan,
        'no_hp', o.no_hp,
        'tipe_pesanan', o.tipe_pesanan,
        'nomor_meja', o.nomor_meja,
        'metode_pembayaran', o.metode_pembayaran,
        'catatan', o.catatan,
        'total_harga', o.total_harga,
        'status', o.status,
        'created_at', o.created_at,
        'items', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', oi.id,
                'menu_id', oi.menu_id,
                'nama_menu', oi.nama_menu,
                'harga_satuan', oi.harga_satuan,
                'qty', oi.qty,
                'subtotal', oi.subtotal,
                'catatan_item', oi.catatan_item
            ) ORDER BY oi.id)
            FROM public.order_items oi WHERE oi.order_id = o.id
        ), '[]'::JSONB)
    )
    INTO v_result
    FROM public.orders o
    WHERE o.id = v_order_id;

    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_order_status(
    p_order_id BIGINT,
    p_new_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_status TEXT := LOWER(TRIM(COALESCE(p_new_status, '')));
    v_order RECORD;
    v_item RECORD;
    v_result JSONB;
BEGIN
    IF v_status NOT IN ('baru', 'diterima', 'disiapkan', 'siap', 'selesai', 'dibatalkan') THEN
        RAISE EXCEPTION 'Status pesanan "%" tidak valid.', p_new_status;
    END IF;

    SELECT * INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pesanan tidak ditemukan.';
    END IF;

    IF v_order.status = 'dibatalkan' AND v_status <> 'dibatalkan' THEN
        RAISE EXCEPTION 'Pesanan yang sudah dibatalkan tidak dapat diaktifkan kembali.';
    END IF;

    -- Kembalikan stok otomatis jika pesanan dibatalkan dari status aktif
    IF v_status = 'dibatalkan' AND v_order.status <> 'dibatalkan' THEN
        FOR v_item IN
            SELECT menu_id, qty
            FROM public.order_items
            WHERE order_id = p_order_id AND menu_id IS NOT NULL
        LOOP
            UPDATE public.menus
            SET stok = stok + v_item.qty
            WHERE id = v_item.menu_id;
        END LOOP;
    END IF;

    UPDATE public.orders
    SET status = v_status, updated_at = NOW()
    WHERE id = p_order_id;

    SELECT to_jsonb(o.*) INTO v_result
    FROM public.orders o
    WHERE o.id = p_order_id;

    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_order_detail(p_kode_pesanan TEXT)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT jsonb_build_object(
        'id', o.id,
        'kode_pesanan', o.kode_pesanan,
        'nama_pelanggan', o.nama_pelanggan,
        'no_hp', o.no_hp,
        'tipe_pesanan', o.tipe_pesanan,
        'nomor_meja', o.nomor_meja,
        'metode_pembayaran', o.metode_pembayaran,
        'catatan', o.catatan,
        'total_harga', o.total_harga,
        'status', o.status,
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'items', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', oi.id,
                'menu_id', oi.menu_id,
                'nama_menu', oi.nama_menu,
                'harga_satuan', oi.harga_satuan,
                'qty', oi.qty,
                'subtotal', oi.subtotal,
                'catatan_item', oi.catatan_item
            ) ORDER BY oi.id)
            FROM public.order_items oi WHERE oi.order_id = o.id
        ), '[]'::JSONB)
    )
    FROM public.orders o
    WHERE UPPER(o.kode_pesanan) = UPPER(TRIM(COALESCE(p_kode_pesanan, '')))
    LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.create_customer_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_customer_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.update_order_status(BIGINT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_order_status(BIGINT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.get_order_detail(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_order_detail(TEXT) TO anon, authenticated;

-- 9. Aktifkan Realtime pada tabel menus, orders, dan order_items
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.menus;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
