import { createClient } from "@supabase/supabase-js";
import { getRequestHeader } from "@tanstack/react-start/server";
import type { Database } from "@/integrations/supabase/types";

/** Cliente do banco no servidor agindo como quem chamou (RLS aplicada). */
export function dbDoChamador() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const auth = getRequestHeader("authorization");
  const userBearer = auth && auth !== `Bearer ${key}` ? auth : undefined;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        h.delete("Authorization");
        if (userBearer) h.set("Authorization", userBearer);
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
export type Db = ReturnType<typeof dbDoChamador>;
