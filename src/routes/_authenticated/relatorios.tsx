import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye, FileText } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Reveal } from "@/components/shared/Reveal";
import { ObraSelect, pickObra } from "@/components/obras/ObraSelect";
import { formatBRL } from "@/data/mock";
import { fmtDate, materiaisObraQuery, movimentosObraQuery, obrasQuery, todayISO, type ObraView } from "@/lib/obras-api";
import { planejarMateriais, resumoConsumo, type LinhaMaterial } from "@/lib/estoque";
import { useCompras } from "@/lib/compras-store";
import type { Purchase, PurchaseItem } from "@/types/compras";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — Princípio" },
      { name: "description", content: "Relatórios de andamento, materiais, compras e financeiro da obra." },
      { property: "og:title", content: "Relatórios — Princípio" },
      { property: "og:description", content: "Relatórios de andamento, materiais, compras e financeiro." },
    ],
  }),
  component: Page,
});

interface Tabela { titulo: string; colunas: string[]; linhas: string[][]; vazio: string }
interface Relatorio { id: string; titulo: string; descricao: string; resumo: [string, string][]; tabelas: Tabela[] }

const num = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const pct = (n: number) => `${n > 0 ? "+" : ""}${n}%`;

type Mov = { material: string; unidade: string; tipo: string; quantidade: number; servico_id: string | null };
type Prev = { material: string; unidade: string; quantidade: number; servico_id: string | null };

function montarRelatorios(obra: ObraView, materiais: LinhaMaterial[], compras: Purchase[], itensDe: (id: string) => PurchaseItem[], fornecedor: (id: string) => string, movimentos: Mov[], previstos: Prev[]): Relatorio[] {
  const desvio = obra.progresso - obra.previsto;
  const ativas = compras.filter((c) => c.status !== "Cancelada");
  const soma = (cs: Purchase[]) => cs.reduce((s, c) => s + c.totalValue, 0);
  const comprometido = soma(ativas.filter((c) => c.status !== "Solicitada"));
  const pago = soma(ativas.filter((c) => c.status === "Pago"));
  const etapasLinhas = obra.etapas.map((e) => [e.nome, fmtDate(e.inicio), fmtDate(e.fim), `${e.previsto}%`, `${e.progresso}%`, pct(e.progresso - e.previsto), e.status]);
  const porFornecedor = [...new Set(ativas.map((c) => c.supplierId))]
    .map((id) => ({ nome: fornecedor(id), n: ativas.filter((c) => c.supplierId === id).length, v: soma(ativas.filter((c) => c.supplierId === id)) }))
    .sort((a, b) => b.v - a.v);
  const statusLista = ["Solicitada", "Aprovada", "Comprada", "Aguardando entrega", "Entregue", "Pago", "Cancelada"];
  const consumo = materiais.filter((m) => m.previsto > 0);

  // Consumo: obra inteira por material e cada serviço com uso registrado.
  const consumoObra = resumoConsumo(previstos, movimentos).filter((l) => l.total > 0 || l.previsto > 0);
  const gasto = consumoObra.filter((l) => l.total > 0);
  const maiorPerda = [...gasto].sort((a, b) => b.perdaPct - a.perdaPct)[0];
  const servicos = obra.etapas.flatMap((e) => e.servicos.map((sv) => ({ ...sv, etapa: e.nome })));
  const porServico = servicos.flatMap((sv) =>
    resumoConsumo(previstos.filter((p) => p.servico_id === sv.id), movimentos.filter((m) => m.servico_id === sv.id))
      .filter((l) => l.total > 0)
      .map((l) => [`${sv.etapa} · ${sv.nome}`, l.material, l.previsto ? `${num(l.previsto)} ${l.unidade}` : "—", `${num(l.utilizado)} ${l.unidade}`, `${num(l.descartado)} ${l.unidade}`, `${num(l.perdaPct)}%`]),
  );

  return [
    {
      id: "consumo",
      titulo: "Relatório de consumo de materiais",
      descricao: "O que foi utilizado e descartado, por material e por serviço, comparado ao previsto.",
      resumo: [["Materiais gastos", String(gasto.length)], ["Com descarte", String(gasto.filter((l) => l.descartado > 0).length)], ["Maior perda", maiorPerda && maiorPerda.perdaPct > 0 ? `${maiorPerda.material} ${num(maiorPerda.perdaPct)}%` : "—"]],
      tabelas: [
        {
          titulo: "Por material (obra inteira)",
          colunas: ["Material", "Previsto", "Utilizado", "Descartado", "Total gasto", "Perda", "Previsto − utilizado"],
          linhas: consumoObra.map((l) => [l.material, l.previsto ? `${num(l.previsto)} ${l.unidade}` : "—", `${num(l.utilizado)} ${l.unidade}`, `${num(l.descartado)} ${l.unidade}`, `${num(l.total)} ${l.unidade}`, l.total ? `${num(l.perdaPct)}%` : "—", l.previsto ? `${num(l.saldoPrevisto)} ${l.unidade}` : "—"]),
          vazio: "Nenhum consumo registrado. Registre o uso de materiais na página de cada serviço.",
        },
        { titulo: "Por serviço", colunas: ["Serviço", "Material", "Previsto", "Utilizado", "Descartado", "Perda"], linhas: porServico, vazio: "Nenhum uso de material registrado em serviços." },
      ],
    },
    {
      id: "andamento",
      titulo: "Relatório de andamento da obra",
      descricao: "Avanço físico, etapas em execução e desvios do cronograma.",
      resumo: [["Progresso", `${obra.progresso}%`], ["Previsto", `${obra.previsto}%`], ["Desvio", pct(desvio)]],
      tabelas: [{ titulo: "Etapas", colunas: ["Etapa", "Início", "Término", "Previsto", "Realizado", "Desvio", "Situação"], linhas: etapasLinhas, vazio: "Nenhuma etapa cadastrada." }],
    },
    {
      id: "materiais",
      titulo: "Relatório de materiais",
      descricao: "Quantitativos previstos, estoque atual e necessidades de compra.",
      resumo: [["Materiais", String(materiais.length)], ["A comprar", String(materiais.filter((m) => m.comprar > 0).length)], ["Críticos", String(materiais.filter((m) => m.status === "Crítico").length)]],
      tabelas: [{
        titulo: "Materiais",
        colunas: ["Material", "Previsto", "Estoque", "Comprar", "Comprar até", "Situação"],
        linhas: materiais.map((m) => [m.material, `${num(m.previsto)} ${m.unidade}`, `${num(m.estoque)} ${m.unidade}`, `${num(m.comprar)} ${m.unidade}`, fmtDate(m.comprarAte), m.status]),
        vazio: "Nenhum material previsto nem movimentado nesta obra.",
      }],
    },
    {
      id: "compras",
      titulo: "Relatório de compras",
      descricao: "Compras por status, fornecedores e valores.",
      resumo: [["Compras", String(ativas.length)], ["Total", formatBRL(soma(ativas))], ["Fornecedores", String(porFornecedor.length)]],
      tabelas: [
        { titulo: "Por status", colunas: ["Status", "Compras", "Valor"], linhas: statusLista.map((s) => [s, String(compras.filter((c) => c.status === s).length), formatBRL(soma(compras.filter((c) => c.status === s)))]).filter((l) => l[1] !== "0"), vazio: "Nenhuma compra registrada." },
        { titulo: "Por fornecedor", colunas: ["Fornecedor", "Compras", "Valor"], linhas: porFornecedor.map((f) => [f.nome, String(f.n), formatBRL(f.v)]), vazio: "Nenhuma compra registrada." },
        { titulo: "Compras", colunas: ["Código", "Data", "Descrição", "Fornecedor", "Status", "Valor"], linhas: compras.map((c) => [c.code, fmtDate(c.purchaseDate), c.description, fornecedor(c.supplierId), c.status, formatBRL(c.totalValue)]), vazio: "Nenhuma compra registrada." },
      ],
    },
    {
      id: "previsto",
      titulo: "Relatório previsto x realizado",
      descricao: "Comparativo de avanço e de consumo de materiais.",
      resumo: [["Previsto", `${obra.previsto}%`], ["Realizado", `${obra.progresso}%`], ["Desvio", pct(desvio)]],
      tabelas: [
        { titulo: "Avanço por etapa", colunas: ["Etapa", "Previsto", "Realizado", "Desvio"], linhas: obra.etapas.map((e) => [e.nome, `${e.previsto}%`, `${e.progresso}%`, pct(e.progresso - e.previsto)]), vazio: "Nenhuma etapa cadastrada." },
        { titulo: "Consumo de materiais", colunas: ["Material", "Previsto", "Utilizado", "Descartado", "Diferença"], linhas: consumo.map((m) => [m.material, `${num(m.previsto)} ${m.unidade}`, `${num(m.consumido)} ${m.unidade}`, `${num(m.descartado)} ${m.unidade}`, `${num(Math.round((m.consumido - m.previsto) * 100) / 100)} ${m.unidade}`]), vazio: "Nenhum material previsto." },
      ],
    },
    {
      id: "financeiro",
      titulo: "Relatório financeiro da obra",
      descricao: "Custo previsto, comprometido e pago, por etapa.",
      resumo: [["Custo previsto", formatBRL(obra.custoPrevisto)], ["Comprometido", formatBRL(comprometido)], ["Pago", formatBRL(pago)]],
      tabelas: [{
        titulo: "Compras por etapa",
        colunas: ["Etapa", "Compras", "Comprometido", "Pago"],
        linhas: [...obra.etapas.map((e) => ({ nome: e.nome, cs: ativas.filter((c) => c.etapaId === e.id) })), { nome: "Sem etapa", cs: ativas.filter((c) => !c.etapaId || !obra.etapas.some((e) => e.id === c.etapaId)) }]
          .filter((r) => r.cs.length)
          .map((r) => [r.nome, String(r.cs.length), formatBRL(soma(r.cs.filter((c) => c.status !== "Solicitada"))), formatBRL(soma(r.cs.filter((c) => c.status === "Pago")))]),
        vazio: "Nenhuma compra registrada.",
      }, {
        titulo: "Itens comprados",
        colunas: ["Item", "Quantidade", "Valor"],
        linhas: ativas.flatMap((c) => itensDe(c.id)).map((i) => [i.description, `${num(i.quantity)} ${i.unit}`, formatBRL(i.totalPrice)]),
        vazio: "Nenhum item comprado.",
      }],
    },
  ];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Abre a versão para impressão; no diálogo do navegador, "Salvar como PDF". */
function imprimir(r: Relatorio, obra: ObraView) {
  const w = window.open("", "_blank");
  if (!w) {
    toast.error("Permita pop-ups para exportar o relatório.");
    return;
  }
  const tabelas = r.tabelas
    .map((t) => `<h2>${esc(t.titulo)}</h2>${t.linhas.length ? `<table><thead><tr>${t.colunas.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${t.linhas.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="vazio">${esc(t.vazio)}</p>`}`)
    .join("");
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(r.titulo)} — ${esc(obra.nome)}</title><style>
    body{font:13px/1.45 system-ui,-apple-system,sans-serif;color:#1d1d1b;margin:32px}
    h1{font-size:22px;margin:0}.sub{color:#666;margin:4px 0 20px}
    .resumo{display:flex;gap:12px;margin-bottom:20px}.resumo div{border:1px solid #ddd;border-radius:10px;padding:10px 14px;flex:1}
    .resumo small{display:block;color:#666;text-transform:uppercase;font-size:10px;letter-spacing:.08em}.resumo b{font-size:18px}
    h2{font-size:14px;margin:22px 0 8px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e5e5e5}
    th{font-size:11px;text-transform:uppercase;color:#666}.vazio{color:#666}footer{margin-top:28px;color:#888;font-size:11px}
  </style></head><body><h1>${esc(r.titulo)}</h1><p class="sub">${esc(obra.nome)}${obra.local ? ` · ${esc(obra.local)}` : ""} · gerado em ${new Date().toLocaleString("pt-BR")}</p>
  <div class="resumo">${r.resumo.map(([l, v]) => `<div><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join("")}</div>${tabelas}
  <footer>Gerado pela plataforma Princípio com os dados de planejamento, execução, estoque e compras da obra.</footer></body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

function Page() {
  const { data: obras = [], isLoading } = useQuery(obrasQuery);
  const [obraId, setObraId] = useState<string>();
  const obra = pickObra(obras, obraId);
  const { data: previstos = [] } = useQuery({ ...materiaisObraQuery(obra?.id ?? ""), enabled: !!obra });
  const { data: movimentos = [] } = useQuery({ ...movimentosObraQuery(obra?.id ?? ""), enabled: !!obra });
  const { purchases, itemsOf, supplierName } = useCompras();
  const [openId, setOpenId] = useState<string | null>(null);

  const relatorios = useMemo(
    () => (obra ? montarRelatorios(obra, planejarMateriais(previstos, movimentos, todayISO()), purchases.filter((p) => p.projectId === obra.id), itemsOf, supplierName, movimentos, previstos) : []),
    [obra, previstos, movimentos, purchases, itemsOf, supplierName],
  );
  const open = relatorios.find((r) => r.id === openId) ?? null;

  if (isLoading) return null;
  if (!obra) return <div className="surface p-10 text-center text-sm text-muted-foreground">Cadastre uma obra para gerar relatórios.</div>;

  return (
    <div>
      <PageHeader
        title="Relatórios"
        description={`Relatórios consolidados de ${obra.nome}, gerados com os dados atuais da obra, prontos para compartilhar.`}
        actions={<ObraSelect obras={obras} value={obra} onChange={setObraId} />}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {relatorios.map((r, i) => (
          <Reveal key={r.id} delay={i * 0.05}>
            <div className="surface surface-hover flex h-full flex-col p-5">
              <div className="mb-4 grid size-10 place-items-center rounded-xl bg-concrete text-foreground">
                <FileText className="size-5" strokeWidth={1.75} />
              </div>
              <h3 className="font-display text-xl font-bold leading-tight">{r.titulo}</h3>
              <p className="mt-1.5 flex-1 text-sm text-muted-foreground">{r.descricao}</p>
              <p className="mt-3 text-[11px] text-muted-foreground">{r.resumo.map(([l, v]) => `${l}: ${v}`).join(" · ")}</p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setOpenId(r.id)}>
                  <Eye /> Visualizar
                </Button>
                <Button className="flex-1 rounded-xl" onClick={() => imprimir(r, obra)}>
                  <Download /> Exportar PDF
                </Button>
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          {open && (
            <>
              <SheetHeader>
                <SheetTitle className="font-display text-2xl">{open.titulo}</SheetTitle>
                <SheetDescription>{obra.nome}{obra.local ? ` · ${obra.local}` : ""} · Prévia</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-5">
                <div className="grid grid-cols-3 gap-3">
                  {open.resumo.map(([l, v]) => (
                    <div key={l} className="rounded-2xl border border-line p-4">
                      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{l}</p>
                      <p className="kpi mt-1 text-xl">{v}</p>
                    </div>
                  ))}
                </div>
                {open.tabelas.map((t) => (
                  <div key={t.titulo} className="rounded-2xl border border-line p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t.titulo}</p>
                    {t.linhas.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t.vazio}</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">{t.colunas.map((c) => <th key={c} className="pb-2 pr-3 font-semibold">{c}</th>)}</tr></thead>
                          <tbody className="divide-y divide-line">
                            {t.linhas.map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} className="py-2 pr-3 tabular-nums">{c}</td>)}</tr>)}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
                <Button className="w-full rounded-xl" onClick={() => imprimir(open, obra)}><Download /> Exportar PDF</Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
