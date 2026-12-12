CREATE POLICY "View join requests" ON public.group_join_requests FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_conversation_admin(conversation_id, auth.uid()));
CREATE POLICY "Insert join request" ON public.group_join_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Update join request" ON public.group_join_requests FOR UPDATE TO authenticated USING (public.is_conversation_admin(conversation_id, auth.uid()));

CREATE POLICY "Join open group" ON public.conversation_members FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND c.type = 'group' AND c.join_requires_approval = FALSE)
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'closed')),
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own support tickets" ON public.support_tickets FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_my_conversations_summary()
RETURNS TABLE (
  conversation_id UUID, conv_type TEXT, group_numeric_id BIGINT, title TEXT, avatar_url TEXT,
  invite_code TEXT, is_muted BOOLEAN, is_archived BOOLEAN, is_pinned BOOLEAN, my_role TEXT,
  last_read_at TIMESTAMPTZ, last_message_at TIMESTAMPTZ, last_message_content TEXT,
  last_message_type TEXT, last_message_sender_id UUID, unread_count BIGINT, peer_id UUID, peer_online BOOLEAN
) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_me UUID := auth.uid();
BEGIN
  IF v_me IS NULL THEN RETURN; END IF;
  RETURN QUERY
  SELECT c.id, c.type, c.group_numeric_id,
    COALESCE(CASE WHEN c.type = 'group' THEN c.title ELSE peer_prof.full_name END, 'مستخدم راسلني'),
    CASE WHEN c.type = 'group' THEN c.avatar_url ELSE peer_prof.avatar_url END,
    c.invite_code, cm.is_muted, cm.is_archived, cm.is_pinned, cm.role, cm.last_read_at, c.last_message_at,
    lm.content, lm.message_type, lm.sender_id,
    (SELECT COUNT(*) FROM public.messages m WHERE m.conversation_id = c.id AND m.sender_id <> v_me AND m.created_at > cm.last_read_at AND NOT (v_me = ANY(m.deleted_for_users))),
    peer_cm.user_id, COALESCE(peer_prof.is_online, FALSE)
  FROM public.conversation_members cm
  JOIN public.conversations c ON c.id = cm.conversation_id
  LEFT JOIN LATERAL (
    SELECT m.content, m.message_type, m.sender_id FROM public.messages m
    WHERE m.conversation_id = c.id AND NOT (v_me = ANY(m.deleted_for_users))
    ORDER BY m.created_at DESC LIMIT 1
  ) lm ON TRUE
  LEFT JOIN LATERAL (
    SELECT m2.user_id FROM public.conversation_members m2 WHERE m2.conversation_id = c.id AND m2.user_id <> v_me LIMIT 1
  ) peer_cm ON c.type = 'direct'
  LEFT JOIN public.profiles peer_prof ON peer_prof.id = peer_cm.user_id
  WHERE cm.user_id = v_me
  ORDER BY cm.is_pinned DESC, c.last_message_at DESC NULLS LAST;
END;
$$;
