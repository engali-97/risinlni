import { createClient } from "@/lib/supabase/client";
import {
  generateIdentityKeyPair,
  deriveSharedAesKey,
  encryptMessage,
  decryptMessage,
} from "./e2ee";

const SHARED_KEY_CACHE = new Map<string, CryptoKey>();

export async function ensureMyE2EEKeys(userId: string): Promise<JsonWebKey | null> {
  if (typeof window === "undefined" || !window.crypto?.subtle) return null;

  const privStorageKey = `raselni_priv_jwk_${userId}`;
  const pubStorageKey = `raselni_pub_jwk_${userId}`;

  let privRaw = localStorage.getItem(privStorageKey);
  let pubRaw = localStorage.getItem(pubStorageKey);

  if (!privRaw || !pubRaw) {
    const { publicJwk, privateJwk } = await generateIdentityKeyPair();
    privRaw = JSON.stringify(privateJwk);
    pubRaw = JSON.stringify(publicJwk);
    localStorage.setItem(privStorageKey, privRaw);
    localStorage.setItem(pubStorageKey, pubRaw);
  }

  const supabase = createClient();
  await supabase
    .from("profiles")
    .update({ public_identity_key: pubRaw })
    .eq("id", userId);

  return JSON.parse(privRaw) as JsonWebKey;
}

async function getAesKeyForPeer(myUserId: string, peerUserId: string): Promise<CryptoKey | null> {
  const cacheKey = `${myUserId}:${peerUserId}`;
  if (SHARED_KEY_CACHE.has(cacheKey)) return SHARED_KEY_CACHE.get(cacheKey)!;

  const privRaw = localStorage.getItem(`raselni_priv_jwk_${myUserId}`);
  if (!privRaw) return null;

  const supabase = createClient();
  const { data: pub } = await supabase.rpc("get_public_profile", { target_user_id: peerUserId });
  const peerPubStr = pub?.[0]?.public_identity_key;
  if (!peerPubStr) return null;

  const aesKey = await deriveSharedAesKey(JSON.parse(privRaw), JSON.parse(peerPubStr));
  SHARED_KEY_CACHE.set(cacheKey, aesKey);
  return aesKey;
}

export async function encryptForPeer(myUserId: string, peerUserId: string, plaintext: string) {
  const key = await getAesKeyForPeer(myUserId, peerUserId);
  if (!key) throw new Error("E2EE key unavailable; refusing to send plaintext");
  const cipher = await encryptMessage(key, plaintext);
  return { content: cipher, is_encrypted: true };
}

export async function decryptFromPeer(myUserId: string, peerUserId: string, content: string, isEncrypted: boolean) {
  if (!isEncrypted) return content;
  try {
    const key = await getAesKeyForPeer(myUserId, peerUserId);
    if (!key) return "رسالة مشفرة (يتعذر فك التشفير على هذا الجهاز)";
    return await decryptMessage(key, content);
  } catch {
    return "رسالة مشفرة";
  }
}
