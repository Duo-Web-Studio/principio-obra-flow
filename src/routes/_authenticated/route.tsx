import { createFileRoute, Outlet, redirect, getRouteApi } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { AUTH_DISABLED } from "@/lib/auth-config";

export type AppRole = "admin" | "compras";

export interface SessionInfo {
  userId: string;
  email: string;
  nome: string;
  role: AppRole | null;
  ativo: boolean;
}

const COMPRAS_ALLOWED = ["/compras", "/configuracoes"];

// Só em `bun run dev`: entra sozinho com a conta de DEV_LOGIN_EMAIL/DEV_LOGIN_SENHA (.env local),
// pulando a tela de login. No build __DEV_LOGIN__ é null (vite.config.ts) e o login continua obrigatório.
declare const __DEV_LOGIN__: { email: string; senha: string } | null;
async function loginAutomaticoDev() {
  if (!import.meta.env.DEV || !__DEV_LOGIN__) return false;
  const { error } = await supabase.auth.signInWithPassword({ email: __DEV_LOGIN__.email, password: __DEV_LOGIN__.senha });
  if (error) console.warn("Login automático de desenvolvimento falhou:", error.message);
  return !error;
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    if (AUTH_DISABLED) {
      const session: SessionInfo = { userId: "", email: "", nome: "Visitante", role: "admin", ativo: true };
      return { session };
    }
    let { data, error } = await supabase.auth.getUser();
    if ((error || !data.user) && (await loginAutomaticoDev())) ({ data, error } = await supabase.auth.getUser());
    if (error || !data.user) throw redirect({ to: "/auth" });
    const user = data.user;

    const loadRoles = async () => {
      const { data: rows } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
      return (rows ?? []).map((r) => r.role as AppRole);
    };
    // Sem papel → tela "Acesso pendente". O admin inicial é definido no banco (db/banco-novo/README.md).
    const roles = await loadRoles();
    const { data: profile } = await supabase.from("profiles").select("nome, email, ativo").eq("id", user.id).maybeSingle();
    const role: AppRole | null = roles.includes("admin") ? "admin" : roles.includes("compras") ? "compras" : null;
    const session: SessionInfo = {
      userId: user.id,
      email: user.email ?? profile?.email ?? "",
      nome: profile?.nome || (user.user_metadata?.["nome"] as string | undefined) || (user.email ?? "").split("@")[0] || "",
      role,
      ativo: profile?.ativo ?? true,
    };

    if (role === "compras" && !COMPRAS_ALLOWED.some((p) => location.pathname.startsWith(p))) {
      throw redirect({ to: "/compras-notas" });
    }
    return { session };
  },
  component: Layout,
});

const api = getRouteApi("/_authenticated");

export function useSession(): SessionInfo {
  return api.useRouteContext().session;
}

function Layout() {
  const session = useSession();
  if (!session.role || !session.ativo) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="surface max-w-md p-8 text-center">
          <h1 className="font-display text-3xl font-bold">Acesso pendente</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {session.ativo
              ? "Sua conta ainda não recebeu um perfil de acesso. Peça ao administrador para liberar seu acesso."
              : "Sua conta foi desativada. Fale com o administrador."}
          </p>
          <Button
            className="mt-6 rounded-xl"
            onClick={async () => {
              await supabase.auth.signOut();
              window.location.href = "/auth";
            }}
          >
            Sair
          </Button>
        </div>
      </div>
    );
  }
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
