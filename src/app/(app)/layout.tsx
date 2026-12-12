import React from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppNavbar } from "@/components/AppNavbar";
import { IncomingCallListener } from "@/components/calls/IncomingCallListener";
import { PushInit } from "@/components/notifications/PushInit";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import { PresenceTracker } from "@/components/PresenceTracker";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();

  return (
    <div className="flex min-h-screen flex-col">
      <AppNavbar isAdmin={profile?.role === "admin"} />
      <IncomingCallListener />
      <PushInit />
      <PresenceTracker />
      <PwaInstallBanner />
      <div className="flex-1">{children}</div>
    </div>
  );
}
