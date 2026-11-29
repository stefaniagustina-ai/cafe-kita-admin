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

-- 7. Aktifkan Realtime pada tabel menus agar perubahan web & Flutter sinkron otomatis
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.menus;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
