-- RASELNI: per-account notification preferences (additive; preserves existing user data)
CREATE TABLE IF NOT EXISTS public.user_notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{"all_enabled":true,"messages":true,"calls":true,"groups":true,"mentions":true,"contacts":true,"security":true,"sound":true,"preview":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.user_notification_preferences;
CREATE POLICY "Users manage own notification preferences"
  ON public.user_notification_preferences FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Split the previous broad admin policy so a group owner cannot accidentally leave
-- the group without transferring ownership first.
DROP POLICY IF EXISTS "Admins manage group members" ON public.conversation_members;
CREATE POLICY "Admins add group members" ON public.conversation_members
  FOR INSERT TO authenticated
  WITH CHECK (public.is_conversation_admin(conversation_id, auth.uid()));
CREATE POLICY "Admins update group members" ON public.conversation_members
  FOR UPDATE TO authenticated
  USING (public.is_conversation_admin(conversation_id, auth.uid()))
  WITH CHECK (public.is_conversation_admin(conversation_id, auth.uid()));
CREATE POLICY "Admins remove group members" ON public.conversation_members
  FOR DELETE TO authenticated
  USING (
    public.is_conversation_admin(conversation_id, auth.uid())
    AND NOT (user_id = auth.uid() AND role = 'owner')
  );

-- A user may leave/remove only their own membership row; this never deletes messages.
DROP POLICY IF EXISTS "Users leave own conversations" ON public.conversation_members;
CREATE POLICY "Users leave own conversations"
  ON public.conversation_members FOR DELETE TO authenticated
  USING (auth.uid() = user_id AND role <> 'owner');
