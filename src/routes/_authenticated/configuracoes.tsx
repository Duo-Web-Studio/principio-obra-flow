import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/PageHeader";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/data/mock";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Princípio" },
      { name: "description", content: "Preferências do usuário e notificações da plataforma Princípio." },
      { property: "og:title", content: "Configurações — Princípio" },
      { property: "og:description", content: "Preferências do usuário e notificações." },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <div>
      <PageHeader title="Configurações" description="Preferências da sua conta e da forma como a plataforma avisa você." />
      <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
        <section className="surface p-6">
          <h3 className="mb-4 font-display text-lg font-bold">Perfil</h3>
          <div className="mb-5 flex items-center gap-4">
            <div className="grid size-14 place-items-center rounded-full bg-graphite font-display text-xl font-bold text-primary-foreground">{currentUser.initials}</div>
            <div>
              <p className="font-medium">{currentUser.name}</p>
              <p className="text-sm text-muted-foreground">{currentUser.role}</p>
            </div>
          </div>
          <div className="grid gap-4">
            <div className="grid gap-1.5"><Label>Nome</Label><Input defaultValue={currentUser.name} className="h-10 rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>E-mail</Label><Input defaultValue="carlos.mendes@principio.eng.br" className="h-10 rounded-xl" /></div>
            <div className="grid gap-1.5"><Label>CREA</Label><Input defaultValue="GO-184522/D" className="h-10 rounded-xl" /></div>
          </div>
          <Button className="mt-5 rounded-xl" onClick={() => toast.success("Perfil atualizado.")}>Salvar alterações</Button>
        </section>
        <section className="surface p-6">
          <h3 className="mb-4 font-display text-lg font-bold">Notificações</h3>
          <div className="divide-y divide-line">
            {[
              ["Alertas de materiais críticos", "Avisar quando um material precisar ser comprado."],
              ["Início de etapas", "Avisar 7 dias antes do início de uma etapa."],
              ["Aprovações de compra", "Avisar quando um pedido for aprovado ou recebido."],
              ["Resumo semanal", "Receber um resumo do andamento toda segunda-feira."],
            ].map(([t, d], i) => (
              <div key={t} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <p className="text-sm font-medium">{t}</p>
                  <p className="text-xs text-muted-foreground">{d}</p>
                </div>
                <Switch defaultChecked={i < 3} />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
