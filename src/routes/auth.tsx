import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { AUTH_DISABLED } from "@/lib/auth-config";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Princípio Gestão de Obras" },
      { name: "description", content: "Acesso da equipe da Princípio Construtora ao sistema de gestão de obras." },
      { property: "og:title", content: "Entrar — Princípio Gestão de Obras" },
      { property: "og:description", content: "Acesso restrito à equipe interna." },
    ],
  }),
  component: AuthPage,
});

// Sem cadastro público: contas são criadas pelo admin (Configurações → Usuários) e o admin inicial
// é definido no banco (db/banco-novo/README.md).
type Mode = "login" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [form, setForm] = useState({ email: "", senha: "" });

  useEffect(() => {
    if (AUTH_DISABLED) { navigate({ to: "/", replace: true }); return; }
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/", replace: true });
    });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: form.email, password: form.senha });
        if (error) throw error;
        navigate({ to: "/", replace: true });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(form.email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro inesperado";
      toast.error(msg === "Invalid login credentials" ? "E-mail ou senha incorretos." : msg);
    } finally {
      setLoading(false);
    }
  };

  const title = mode === "login" ? "Entrar" : "Recuperar senha";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-graphite">
            <span className="font-display text-xl font-extrabold text-primary-foreground">P</span>
          </div>
          <span className="font-display text-2xl font-extrabold tracking-[0.18em]">PRINCÍPIO</span>
        </div>
        <div className="surface p-6">
          <h1 className="font-display text-3xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Informe seu e-mail para receber o link."
              : "Acesso restrito à equipe da Princípio Construtora."}
          </p>
          {sent ? (
            <div className="mt-6 space-y-4">
              <p className="rounded-xl bg-primary/5 p-3 text-sm">{sent}</p>
              <Button variant="outline" className="w-full rounded-xl" onClick={() => { setSent(null); setMode("login"); }}>
                Voltar para o login
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-6 grid gap-4">
              <div className="grid gap-1.5">
                <Label>E-mail</Label>
                <Input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 rounded-xl" />
              </div>
              {mode !== "forgot" && (
                <div className="grid gap-1.5">
                  <Label>Senha</Label>
                  <Input type="password" required minLength={8} autoComplete="current-password" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} className="h-10 rounded-xl" />
                </div>
              )}
              <Button type="submit" className="h-10 rounded-xl" disabled={loading}>
                {loading ? "Aguarde..." : mode === "login" ? "Entrar" : "Enviar link"}
              </Button>
              <div className="flex flex-col gap-1 text-center text-sm">
                {mode === "login" ? (
                  <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setMode("forgot")}>Esqueci minha senha</button>
                ) : (
                  <button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setMode("login")}>Voltar para o login</button>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
      <Toaster position="bottom-right" richColors />
    </div>
  );
}
