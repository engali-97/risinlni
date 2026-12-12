"use client";

import { useEffect } from "react";
import { registerPushToken } from "@/lib/notifications/fcm";

export function PushInit() {
  useEffect(() => {
    registerPushToken().catch(() => {});
  }, []);
  return null;
}
