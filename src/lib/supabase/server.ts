
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient(options?: { rememberMe?: boolean }) {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options?: any;
          }[]
        ) {
          try {
            cookiesToSet.forEach(({ name, value, options: cookieOpts }) => {
              const finalOptions =
                options?.rememberMe === false
                  ? { ...cookieOpts, maxAge: undefined, expires: undefined }
                  : cookieOpts;

              cookieStore.set(name, value, finalOptions);
            });
          } catch {}
        },
      },
    }
  );
}
