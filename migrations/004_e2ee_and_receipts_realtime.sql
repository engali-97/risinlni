ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS public_identity_key TEXT;

DROP FUNCTION IF EXISTS public.get_public_profile(UUID);

CREATE FUNCTION public.get_public_profile(target_user_id UUID)
RETURNS TABLE (
  id UUID, numeric_id BIGINT, full_name TEXT, username TEXT, avatar_url TEXT,
  bio TEXT, status_text TEXT, is_online BOOLEAN, last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ, public_identity_key TEXT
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
    p.created_at,
    p.public_identity_key
  FROM public.profiles p
  JOIN public.privacy_settings ps ON ps.user_id = p.id
  WHERE p.id = target_user_id AND p.is_active = TRUE AND p.is_verified = TRUE;
END;
$$;

DROP POLICY IF EXISTS "Members view conversation receipts" ON public.message_receipts;
CREATE POLICY "Members view conversation receipts"
  ON public.message_receipts FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND public.is_conversation_member(m.conversation_id, auth.uid())));

DROP POLICY IF EXISTS "Group admins upload group avatar" ON storage.objects;
CREATE POLICY "Group admins upload group avatar"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = 'groups');
