import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { LogOut, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { alterarUsuario, criarUsuario } from "@/lib/equipe.functions";
import { useSignOut } from "@/lib/use-sign-out";
import { AUTH_DISABLED } from "@/lib/auth-config";
import { initialsOf, roleLabel } from "@/components/layout/Sidebar";
import { useSession, type AppRole } from "./route";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Princípio" },
      { name: "description", content: "Perfil, senha e gestão de usuários da plataforma Princípio." },
      { property: "og:title", content: "Configurações — Princípio" },
      { property: "og:description", content: "Perfil e usuários da equipe." },
    ],
  }),
  component: Page,
});

function Page() {
  const session = useSession();
  const signOut = useSignOut();
  const [nome, setNome] = useState(session.nome);
  const [senha, setSenha] = useState({ atual: "", nova: "" });

  const salvarNome = async () => {
    const { error } = await supabase.from("profiles").update({ nome: nome.trim() }).eq("id", session.userId);
    if (error) { toast.error(error.message); return; }
    toast.success("Perfil atualizado. Recarregue para ver no menu.");
  };
  const trocarSenha = async () => {
    if (senha.nova.length < 8) { toast.error("A nova senha deve ter ao menos 8 caracteres."); return; }
    const { error } = await supabase.auth.updateUser({ password: senha.nova, current_password: senha.atual } as never);
    if (error) { toast.error(error.message); return; }
    setSenha({ atual: "", nova: "" });
    toast.success("Senha alterada.");
  };

  return (
    <div>
      <PageHeader title="Configurações" description="Sua conta e, para administradores, a equipe com acesso ao sistema." />
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="surface p-6">
          <h3 className="mb-4 font-display text-lg font-bold">Perfil</h3>
          <div className="mb-5 flex items-center gap-4">
            <div className="grid size-14 place-items-center rounded-full bg-graphite font-display text-xl font-bold text-primary-foreground">{initialsOf(session.nome)}</div>
            <div>
              <p className="font-medium">{session.nome}</p>
              <p className="text-sm text-muted-foreground">{session.email} · {roleLabel(session.role)}</p>
            </div>
          </div>
          <div className="grid gap-1.5"><Label>Nome</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} className="h-10 rounded-xl" /></div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button className="rounded-xl" onClick={salvarNome}>Salvar</Button>
            {!AUTH_DISABLED && <Button variant="outline" className="rounded-xl" onClick={signOut}><LogOut /> Sair</Button>}
          </div>
        </section>
        {!AUTH_DISABLED && <section className="surface p-6">
          <h3 className="mb-4 font-display text-lg font-bold">Alterar senha</h3>
          <div className="grid gap-4">
            <div className="grid gap-1.5"><Label>Senha atual</Label><Input type="password" autoComplete="current-password" value={senha.atual} onChange={(e) => setSenha({ ...senha, atual: e.target.value })} className="h-10 rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>Nova senha</Label><Input type="password" autoComplete="new-password" value={senha.nova} onChange={(e) => setSenha({ ...senha, nova: e.target.value })} className="h-10 rounded-xl" /></div>
          </div>
          <Button className="mt-4 rounded-xl" onClick={trocarSenha}>Alterar senha</Button>
        </section>}
        {!AUTH_DISABLED && session.role === "admin" && <Usuarios selfId={session.userId} />}
      </div>
    </div>
  );
}

interface Membro { id: string; nome: string; email: string; ativo: boolean; role: AppRole | null }

function Usuarios({ selfId }: { selfId: string }) {
  const qc = useQueryClient();
  const criar = useServerFn(criarUsuario);
  const alterar = useServerFn(alterarUsuario);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ nome: "", email: "", senha: "", role: "compras" as AppRole });

  const { data: membros = [] } = useQuery({
    queryKey: ["equipe"],
    queryFn: async (): Promise<Membro[]> => {
      const [{ data: ps }, { data: rs }] = await Promise.all([
        supabase.from("profiles").select("id, nome, email, ativo").order("created_at"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      return (ps ?? []).map((p) => ({ ...p, role: (rs?.find((r) => r.user_id === p.id)?.role as AppRole | undefined) ?? null }));
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["equipe"] });

  const submit = async () => {
    setSaving(true);
    try {
      await criar({ data: form });
      toast.success("Usuário criado.", { description: `${form.email} já pode entrar com a senha definida.` });
      setOpen(false);
      setForm({ nome: "", email: "", senha: "", role: "compras" });
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar usuário.");
    } finally {
      setSaving(false);
    }
  };
  const change = async (userId: string, patch: { ativo?: boolean; role?: AppRole }) => {
    try {
      await alterar({ data: { userId, ...patch } });
      refresh();
      toast.success("Acesso atualizado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar.");
    }
  };

  return (
    <section className="surface p-6 lg:col-span-2">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold">Usuários</h3>
        <Button className="rounded-xl" onClick={() => setOpen(true)}><UserPlus /> Novo usuário</Button>
      </div>
      <div className="divide-y divide-line">
        {membros.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="grid size-9 place-items-center rounded-full bg-graphite text-xs font-semibold text-primary-foreground">{initialsOf(m.nome || m.email)}</div>
            <div className="min-w-0 flex-1 basis-40">
              <p className="truncate text-sm font-medium">{m.nome || "—"}{m.id === selfId && " (você)"}</p>
              <p className="truncate text-xs text-muted-foreground">{m.email}</p>
            </div>
            <Select value={m.role ?? ""} disabled={m.id === selfId} onValueChange={(v) => change(m.id, { role: v as AppRole })}>
              <SelectTrigger className="h-9 w-40 rounded-xl"><SelectValue placeholder="Sem perfil" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Administrador</SelectItem>
                <SelectItem value="compras">Compras</SelectItem>
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={m.ativo} disabled={m.id === selfId} onCheckedChange={(v) => change(m.id, { ativo: v })} /> {m.ativo ? "Ativo" : "Desativado"}
            </label>
          </div>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl sm:max-w-md">
          <DialogHeader><DialogTitle className="font-display text-2xl">Novo usuário</DialogTitle></DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-1.5"><Label>Nome</Label><Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className="h-10 rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>E-mail</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>Senha inicial</Label><Input type="text" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} className="h-10 rounded-xl" placeholder="Mínimo 8 caracteres" /></div>
            <div className="grid gap-1.5">
              <Label>Perfil</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as AppRole })}>
                <SelectTrigger className="h-10 rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Administrador — acesso total</SelectItem>
                  <SelectItem value="compras">Compras — só a área de compras</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="rounded-xl" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button className="rounded-xl" onClick={submit} disabled={saving}>{saving ? "Criando..." : "Criar usuário"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
