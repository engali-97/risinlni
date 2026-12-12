import { createClient } from "@/lib/supabase/client";

export async function compressImageFile(file: File, maxWidth = 1280, quality = 0.8): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          resolve(new File([blob], file.name.replace(/\.\w+$/, ".webp"), { type: "image/webp" }));
        },
        "image/webp",
        quality
      );
    };
    img.onerror = () => resolve(file);
    img.src = url;
  });
}

const signedCache = new Map<string, { url: string; exp: number }>();

export async function getSignedMediaUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const cached = signedCache.get(path);
  if (cached && cached.exp > Date.now()) return cached.url;
  const supabase = createClient();
  const { data } = await supabase.storage.from("chat-media").createSignedUrl(path, 3600);
  if (data?.signedUrl) {
    signedCache.set(path, { url: data.signedUrl, exp: Date.now() + 3500 * 1000 });
    return data.signedUrl;
  }
  return null;
}
