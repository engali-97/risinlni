CREATE SEQUENCE IF NOT EXISTS public.user_numeric_id_seq START WITH 10000001 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  numeric_id BIGINT UNIQUE NOT NULL DEFAULT nextval('public.user_numeric_id_seq'),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 2 AND 100),
  username TEXT NOT NULL CHECK (username ~ '^[a-zA-Z0-9_]{3,30}$'),
  email TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  bio TEXT NOT NULL DEFAULT '',
  status_text TEXT NOT NULL DEFAULT 'متاح',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'moderator')),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  terms_accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower ON public.profiles (lower(username));
CREATE INDEX IF NOT EXISTS idx_profiles_numeric_id ON public.profiles (numeric_id);

CREATE TABLE IF NOT EXISTS public.privacy_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_seen_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (last_seen_visibility IN ('everyone', 'contacts', 'nobody')),
  online_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (online_visibility IN ('everyone', 'contacts', 'nobody')),
  avatar_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (avatar_visibility IN ('everyone', 'contacts', 'nobody')),
  status_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (status_visibility IN ('everyone', 'contacts', 'nobody')),
  group_add_permission TEXT NOT NULL DEFAULT 'everyone' CHECK (group_add_permission IN ('everyone', 'contacts', 'nobody')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_fingerprint TEXT NOT NULL,
  device_name TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'ipados', 'android', 'web', 'windows', 'macos')),
  fcm_token TEXT,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, device_fingerprint)
);
CREATE INDEX IF NOT EXISTS idx_user_devices_user_id ON public.user_devices (user_id);

CREATE TABLE IF NOT EXISTS public.contacts (
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nickname TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_id, contact_id),
  CHECK (owner_id <> contact_id)
);

CREATE TABLE IF NOT EXISTS public.blocked_users (
  blocker_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_privacy_updated_at ON public.privacy_settings;
CREATE TRIGGER trg_privacy_updated_at BEFORE UPDATE ON public.privacy_settings FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_full_name TEXT;
  v_username TEXT;
BEGIN
  v_full_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), 'مستخدم راسلني');
  v_username := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'username'), ''), 'user_' || substr(replace(NEW.id::text, '-', ''), 1, 10));
  INSERT INTO public.profiles (id, full_name, username, email, is_verified)
  VALUES (NEW.id, v_full_name, v_username, lower(NEW.email), (NEW.email_confirmed_at IS NOT NULL))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.privacy_settings (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.handle_user_verified()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    UPDATE public.profiles SET is_verified = TRUE, updated_at = NOW() WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_verified ON auth.users;
CREATE TRIGGER on_auth_user_verified AFTER UPDATE OF email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_user_verified();

CREATE OR REPLACE FUNCTION public.get_public_profile(target_user_id UUID)
RETURNS TABLE (
  id UUID, numeric_id BIGINT, full_name TEXT, username TEXT, avatar_url TEXT,
  bio TEXT, status_text TEXT, is_online BOOLEAN, last_seen_at TIMESTAMPTZ, created_at TIMESTAMPTZ
) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_viewer UUID := auth.uid();
  v_is_blocked BOOLEAN := FALSE;
  v_is_contact BOOLEAN := FALSE;
BEGIN
  IF v_viewer IS NULL THEN RETURN; END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.blocked_users
    WHERE (blocker_id = target_user_id AND blocked_id = v_viewer) OR (blocker_id = v_viewer AND blocked_id = target_user_id)
  ) INTO v_is_blocked;
  IF v_is_blocked THEN RETURN; END IF;
  SELECT EXISTS (SELECT 1 FROM public.contacts WHERE owner_id = target_user_id AND contact_id = v_viewer) INTO v_is_contact;

  RETURN QUERY
  SELECT p.id, p.numeric_id, p.full_name, p.username,
    CASE WHEN p.id = v_viewer OR ps.avatar_visibility = 'everyone' OR (ps.avatar_visibility = 'contacts' AND v_is_contact) THEN p.avatar_url ELSE NULL END,
    p.bio,
    CASE WHEN p.id = v_viewer OR ps.status_visibility = 'everyone' OR (ps.status_visibility = 'contacts' AND v_is_contact) THEN p.status_text ELSE NULL END,
    CASE WHEN p.id = v_viewer OR ps.online_visibility = 'everyone' OR (ps.online_visibility = 'contacts' AND v_is_contact) THEN p.is_online ELSE FALSE END,
    CASE WHEN p.id = v_viewer OR ps.last_seen_visibility = 'everyone' OR (ps.last_seen_visibility = 'contacts' AND v_is_contact) THEN p.last_seen_at ELSE NULL END,
    p.created_at
  FROM public.profiles p
  JOIN public.privacy_settings ps ON ps.user_id = p.id
  WHERE p.id = target_user_id AND p.is_active = TRUE AND p.is_verified = TRUE;
END;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()));
CREATE POLICY "Users manage own privacy" ON public.privacy_settings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own devices" ON public.user_devices FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage own contacts" ON public.contacts FOR ALL TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Users manage own blocks" ON public.blocked_users FOR ALL TO authenticated USING (auth.uid() = blocker_id) WITH CHECK (auth.uid() = blocker_id);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Avatar public read" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Avatar user insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Avatar user update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Avatar user delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
