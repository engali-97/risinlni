"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

export function PresenceTracker() {
  useEffect(() => {
    const supabase = createClient();
    let uid = "";
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let disposed = false;

    const setOnline = async (online: boolean) => {
      if (!uid || disposed) return;
      await supabase.from("profiles").update({
        is_online: online,
        last_seen_at: new Date().toISOString(),
      }).eq("id", uid);
    };

    const onVisibility = () => { void setOnline(!document.hidden); };
    const onUnload = () => { void setOnline(false); };

    void supabase.auth.getUser().then(async ({ data, error }) => {
      if (error || !data.user || disposed) return;
      uid = data.user.id;
      await setOnline(!document.hidden);
      channel = supabase.channel("raselni-presence", {
        config: { presence: { key: uid } },
      });
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel?.track({ user_id: uid, online_at: new Date().toISOString() });
        }
      });
    });

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onUnload);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onUnload);
      if (channel) void supabase.removeChannel(channel);
      if (uid) void supabase.from("profiles").update({
        is_online: false,
        last_seen_at: new Date().toISOString(),
      }).eq("id", uid);
    };
  }, []);

  return null;
}
