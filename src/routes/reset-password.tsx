import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nova senha — Princípio Gestão de Obras" },
      { name: "description", content: "Defina uma nova senha para acessar o sistema da Princípio Construtora." },
      { property: "og:title", content: "Nova senha — Princípio" },
      { property: "og:description", content: "Redefinição de senha da equipe." },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Senha atualizada.");
    navigate({ to: "/", replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <form onSubmit={submit} className="surface grid w-full max-w-sm gap-4 p-6">
        <h1 className="font-display text-3xl font-bold">Nova senha</h1>
        <div className="grid gap-1.5">
          <Label>Nova senha</Label>
          <Input type="password" required minLength={8} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} className="h-10 rounded-xl" />
        </div>
        <Button type="submit" className="h-10 rounded-xl" disabled={loading}>{loading ? "Salvando..." : "Salvar senha"}</Button>
      </form>
      <Toaster position="bottom-right" richColors />
    </div>
  );
}
