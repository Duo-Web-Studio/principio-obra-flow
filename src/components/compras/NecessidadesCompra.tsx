import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueries } from "@tanstack/react-query";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useCompras } from "@/lib/compras-store";
import { necessidadesCompra, planejarMateriais, STATUS_COMPRA_EM_ANDAMENTO, type Necessidade } from "@/lib/estoque";
import { fmtDate, materiaisObraQuery, movimentosObraQuery, todayISO } from "@/lib/obras-api";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const VISIVEIS = 8;
/** Primeiro o que dá para comprar, depois o que precisa de especificação, por fim o que já foi pedido. */
const ordem = (n: Necessidade) => (n.falta <= 0 ? 2 : n.especificacaoPendente ? 1 : 0);

export type ItemSolicitacao = { description: string; quantity: number; unit: string };

/**
 * O que comprar: previstos da obra (levantamento manual e Análise IA vinculada) menos estoque
 * e menos compras em andamento. Gera a solicitação já preenchida.
 */
export function NecessidadesCompra({ obraId, onGerar }: { obraId?: string; onGerar: (obraId: string, itens: ItemSolicitacao[], etapas: string[]) => void }) {
  const { projects, purchases, items } = useCompras();
  const obras = obraId ? projects.filter((p) => p.id === obraId) : projects;
  const previstos = useQueries({ queries: obras.map((o) => materiaisObraQuery(o.id)) });
  const movimentos = useQueries({ queries: obras.map((o) => movimentosObraQuery(o.id)) });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [todas, setTodas] = useState(false);

  const linhas = (() => {
    const andamento = new Set(purchases.filter((p) => (STATUS_COMPRA_EM_ANDAMENTO as readonly string[]).includes(p.status)).map((p) => p.id));
    const hoje = todayISO();
    return obras.flatMap((o, i) => {
      const abertas = new Set(purchases.filter((p) => p.projectId === o.id && andamento.has(p.id)).map((p) => p.id));
      const pedidos = items.filter((it) => abertas.has(it.purchaseId)).map((it) => ({ descricao: it.description, unidade: it.unit, quantidade: it.quantity }));
      const plano = planejarMateriais(previstos[i]?.data ?? [], movimentos[i]?.data ?? [], hoje);
      return necessidadesCompra(plano, pedidos).map((n) => ({ ...n, obraId: o.id, obraNome: o.name, id: `${o.id}|${n.chave}` }));
    }).sort((a, b) => ordem(a) - ordem(b) || (a.diasParaNecessidade ?? 1e9) - (b.diasParaNecessidade ?? 1e9) || a.material.localeCompare(b.material));
  })();

  const carregando = previstos.some((q) => q.isLoading) || movimentos.some((q) => q.isLoading);
  const escolhidas = linhas.filter((l) => sel.has(l.id));
  const obrasEscolhidas = new Set(escolhidas.map((l) => l.obraId));
  const faltando = linhas.filter((l) => l.falta > 0);
  const mostradas = todas ? linhas : linhas.slice(0, VISIVEIS);

  const alternar = (id: string) => setSel((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const gerar = () => {
    const o = escolhidas[0];
    if (!o || obrasEscolhidas.size !== 1) return;
    onGerar(o.obraId, escolhidas.map((l) => ({ description: l.material, quantity: l.falta || l.comprar, unit: l.unidade })), [...new Set(escolhidas.flatMap((l) => l.etapas))]);
    setSel(new Set());
  };

  if (carregando) return null;

  return (
    <section className="surface mb-6 min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <ShoppingCart className="size-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">O que comprar</h2>
          <p className="text-xs text-muted-foreground">
            Do levantamento de materiais e da Análise IA vinculada à obra, descontando estoque e compras em andamento. {faltando.length} material(is) ainda sem pedido.
          </p>
        </div>
        <Button className="rounded-xl" disabled={!escolhidas.length || obrasEscolhidas.size !== 1} onClick={gerar}>
          Gerar solicitação{escolhidas.length ? ` (${escolhidas.length})` : ""}
        </Button>
        {obrasEscolhidas.size > 1 && <p className="w-full text-xs text-warning">Escolha materiais de uma obra por vez: cada solicitação pertence a uma obra.</p>}
      </div>

      {!linhas.length ? (
        <p className="p-6 text-center text-sm text-muted-foreground">
          Nada a comprar agora. As necessidades aparecem aqui quando a obra tem materiais previstos — pelo <Link to="/materiais" className="underline">levantamento de materiais</Link> ou por uma <Link to="/analise-ia" className="underline">Análise IA</Link> vinculada.
        </p>
      ) : (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="bg-concrete/70 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="w-10 px-4 py-3" />
                <th className="px-4 py-3">Material</th>
                {!obraId && <th className="px-4 py-3">Obra</th>}
                <th className="px-4 py-3">Etapa</th>
                <th className="px-4 py-3">Comprar até</th>
                <th className="px-4 py-3 text-right">Falta pedir</th>
                <th className="px-4 py-3 text-right">Já pedido</th>
                <th className="px-4 py-3">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {mostradas.map((l) => <Linha key={l.id} l={l} mostrarObra={!obraId} marcado={sel.has(l.id)} onMarcar={() => alternar(l.id)} />)}
            </tbody>
          </table>
          {linhas.length > VISIVEIS && (
            <button className="w-full border-t border-line py-2.5 text-xs font-medium text-muted-foreground hover:bg-concrete/40" onClick={() => setTodas(!todas)}>
              {todas ? "Mostrar menos" : `Ver todos (${linhas.length})`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Linha({ l, mostrarObra, marcado, onMarcar }: { l: Necessidade & { obraNome: string }; mostrarObra: boolean; marcado: boolean; onMarcar: () => void }) {
  const situacao = l.falta <= 0 ? "Pedido" : l.especificacaoPendente ? "Definir especificação" : l.status === "Crítico" ? "Crítico" : "Comprar";
  return (
    <tr className={cn("transition-colors hover:bg-concrete/40", l.falta <= 0 && "opacity-60")}>
      <td className="px-4 py-3"><Checkbox checked={marcado} onCheckedChange={onMarcar} aria-label={`Selecionar ${l.material}`} /></td>
      <td className="px-4 py-3 font-medium">{l.material}</td>
      {mostrarObra && <td className="px-4 py-3 text-muted-foreground">{l.obraNome}</td>}
      <td className="px-4 py-3 text-muted-foreground">{l.etapas.join(", ") || "—"}</td>
      <td className={cn("px-4 py-3 tabular-nums", l.status === "Crítico" && l.falta > 0 && "font-semibold text-primary")}>{l.comprarAte ? fmtDate(l.comprarAte) : "—"}</td>
      <td className="px-4 py-3 text-right font-semibold tabular-nums">{num(l.falta)} {l.unidade}</td>
      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{num(l.pedido)} {l.unidade}</td>
      <td className="px-4 py-3">
        <span className={cn("rounded-lg px-2 py-0.5 text-xs font-semibold",
          situacao === "Crítico" ? "bg-primary/10 text-primary" : situacao === "Comprar" ? "bg-warning/15 text-foreground" : situacao === "Definir especificação" ? "bg-concrete text-muted-foreground" : "bg-success/10 text-success")}>
          {situacao}
        </span>
      </td>
    </tr>
  );
}
