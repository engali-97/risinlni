-- RASELNI migration 006: optional 24-hour disappearing messages.
-- Additive migration: does not delete or rewrite existing conversations/messages.

ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS ephemeral_ttl_seconds INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.conversations'::regclass
      AND conname = 'conversations_ephemeral_ttl_seconds_check'
  ) THEN
    ALTER TABLE public.conversations
      ADD CONSTRAINT conversations_ephemeral_ttl_seconds_check
      CHECK (ephemeral_ttl_seconds IN (0, 86400));
  END IF;
END;
$$;

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_messages_expires_at
  ON public.messages (expires_at)
  WHERE expires_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.set_message_expiration()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ttl INTEGER;
BEGIN
  SELECT c.ephemeral_ttl_seconds INTO ttl
  FROM public.conversations c
  WHERE c.id = NEW.conversation_id;

  IF COALESCE(ttl, 0) > 0 THEN
    NEW.expires_at := COALESCE(NEW.expires_at, NEW.created_at, NOW())
                      + make_interval(secs => ttl);
  ELSE
    NEW.expires_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_set_message_expiration ON public.messages;
CREATE TRIGGER trg_set_message_expiration
BEFORE INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.set_message_expiration();

CREATE OR REPLACE FUNCTION public.set_conversation_ephemeral(
  p_conversation_id UUID,
  p_enabled BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type TEXT;
  v_is_member BOOLEAN;
  v_is_admin BOOLEAN;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT c.type INTO v_type
  FROM public.conversations c
  WHERE c.id = p_conversation_id;

  IF v_type IS NULL THEN
    RAISE EXCEPTION 'Conversation not found';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members cm
    WHERE cm.conversation_id = p_conversation_id
      AND cm.user_id = auth.uid()
  ) INTO v_is_member;

  IF NOT v_is_member THEN
    RAISE EXCEPTION 'Conversation membership required';
  END IF;

  IF v_type = 'group' THEN
    SELECT EXISTS (
      SELECT 1 FROM public.conversation_members cm
      WHERE cm.conversation_id = p_conversation_id
        AND cm.user_id = auth.uid()
        AND cm.role IN ('owner', 'admin')
    ) INTO v_is_admin;

    IF NOT v_is_admin THEN
      RAISE EXCEPTION 'Only group admins can change disappearing messages';
    END IF;
  END IF;

  UPDATE public.conversations
  SET ephemeral_ttl_seconds = CASE WHEN p_enabled THEN 86400 ELSE 0 END,
      updated_at = NOW()
  WHERE id = p_conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_conversation_ephemeral(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_conversation_ephemeral(UUID, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_expired_messages()
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count BIGINT;
BEGIN
  DELETE FROM public.messages
  WHERE expires_at IS NOT NULL AND expires_at <= NOW();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_messages() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_messages() TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'raselni-purge-expired-messages';

    PERFORM cron.schedule(
      'raselni-purge-expired-messages',
      '*/5 * * * *',
      'SELECT public.purge_expired_messages();'
    );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron scheduling skipped: %', SQLERRM;
END;
$$;
