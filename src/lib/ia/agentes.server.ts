import { z } from "zod";
import { agenteById, type AgenteId } from "./agentes";
import { gerarObjeto } from "./ai.server";
import type { Db } from "./db.server";

export interface Ctx {
  db: Db;
  versaoId: string;
  analiseId: string;
  obraId: string;
  saidas: Record<string, unknown>;
}

type Doc = { id: string; nome: string; formato: string; disciplina: string; texto: string; pdf_equivalente_id: string | null };

const MAX_CHARS = 60000;

async function docs(ctx: Ctx): Promise<Doc[]> {
  const { data, error } = await ctx.db
    .from("analise_documentos")
    .select("id, nome, formato, disciplina, texto, pdf_equivalente_id")
    .eq("analise_id", ctx.analiseId);
  if (error) throw error;
  return data;
}

async function elementos(ctx: Ctx) {
  const { data, error } = await ctx.db.from("modelo_elementos").select("*").eq("versao_id", ctx.versaoId).neq("status_revisao", "rejeitado");
  if (error) throw error;
  return data;
}

async function pendencia(ctx: Ctx, agente: string, p: { tipo: string; severidade: string; titulo: string; descricao: string }) {
  await ctx.db.from("analise_pendencias").insert({ versao_id: ctx.versaoId, agente, ...p });
}

// ---------- Triagem ----------
const triagemSchema = z.object({
  documentos: z.array(z.object({ id: z.string(), disciplina: z.string(), tipo: z.string() })),
});

async function triagem(ctx: Ctx) {
  const lista = await docs(ctx);
  const aClassificar = lista.filter((d) => d.formato === "pdf" && d.disciplina === "nao_classificado");
  if (aClassificar.length) {
    const r = await gerarObjeto(
      triagemSchema,
      "Você é o agente de triagem documental de uma construtora. Classifique cada documento técnico. disciplina deve ser uma de: arquitetonico, estrutural, hidraulico, sanitario, eletrico, incendio, complementar, memorial, especificacao, nao_classificado. tipo: planta, corte, fachada, detalhe, memorial, tabela, especificacao ou outro.",
      aClassificar.map((d) => `ID: ${d.id}\nArquivo: ${d.nome}\nTrecho:\n${d.texto.slice(0, 1500)}`).join("\n\n---\n\n"),
    );
    for (const c of r?.documentos ?? []) {
      if (aClassificar.some((d) => d.id === c.id)) {
        await ctx.db.from("analise_documentos").update({ disciplina: c.disciplina, tipo: c.tipo }).eq("id", c.id);
      }
    }
  }
  for (const d of lista.filter((x) => x.formato === "dwg" && !x.pdf_equivalente_id)) {
    await pendencia(ctx, "triagem", { tipo: "pergunta", severidade: "alta", titulo: `DWG sem PDF equivalente: ${d.nome}`, descricao: "Envie o PDF correspondente a este DWG para que ele seja lido." });
  }
  return { classificados: aClassificar.length, total: lista.length };
}

// ---------- Especialistas ----------
const especialistaSchema = z.object({
  itens: z.array(
    z.object({
      categoria: z.string(),
      tipo: z.string(),
      nome: z.string(),
      pavimento: z.string(),
      ambiente: z.string(),
      etapa: z.string(),
      quantidade: z.number().nullable(),
      unidade: z.string(),
      confianca: z.number(),
      documento_id: z.string().nullable(),
      pagina: z.number().nullable(),
      trecho: z.string(),
    }),
  ),
  pendencias: z.array(z.object({ tipo: z.string(), severidade: z.string(), titulo: z.string(), descricao: z.string() })),
});

async function especialista(ctx: Ctx, agente: AgenteId) {
  const def = agenteById(agente)!;
  const meus = (await docs(ctx)).filter((d) => d.formato === "pdf" && def.disciplinas?.includes(d.disciplina));
  if (!meus.length) return { ignorado: true, motivo: "Nenhum documento desta disciplina." };
  let texto = meus.map((d) => `### DOCUMENTO ${d.id} — ${d.nome}\n${d.texto}`).join("\n\n");
  if (texto.length > MAX_CHARS) texto = texto.slice(0, MAX_CHARS);
  const r = await gerarObjeto(
    especialistaSchema,
    `Você é o agente especialista "${def.nome}" de uma construtora brasileira. Escopo: ${def.descricao}
Extraia do texto dos projetos elementos construtivos, materiais e serviços. categoria: elemento, material ou servico. Use unidades brasileiras (m, m², m³, kg, un, vb). etapa: etapa de obra (ex.: Fundação, Estrutura, Alvenaria, Instalações hidráulicas, Instalações elétricas, Revestimentos, Cobertura, Acabamentos). O texto marca páginas como [[PÁGINA n]]: informe documento_id, pagina e um trecho curto de origem. confianca de 0 a 100: baixa quando inferido, alta quando lido explicitamente. Não invente quantidades: use null quando não houver. Registre em pendencias dúvidas e informações faltantes (tipo: pergunta ou inconsistencia; severidade: baixa, media ou alta). No máximo 80 itens.`,
    texto,
  );
  if (!r) throw new Error("A IA não retornou um resultado válido.");
  const docIds = new Set(meus.map((d) => d.id));
  for (const it of r.itens.slice(0, 80)) {
    const { data: el, error } = await ctx.db
      .from("modelo_elementos")
      .insert({
        versao_id: ctx.versaoId,
        agente,
        disciplina: def.disciplinas?.[0] ?? "",
        categoria: ["elemento", "material", "servico"].includes(it.categoria) ? it.categoria : "elemento",
        tipo: it.tipo,
        nome: it.nome,
        pavimento: it.pavimento,
        ambiente: it.ambiente,
        etapa: it.etapa,
        quantidade: it.quantidade,
        unidade: it.unidade,
        confianca: Math.max(0, Math.min(100, Math.round(it.confianca))),
      })
      .select("id")
      .single();
    if (error) throw error;
    await ctx.db.from("modelo_fontes").insert({
      elemento_id: el.id,
      documento_id: it.documento_id && docIds.has(it.documento_id) ? it.documento_id : meus[0]!.id,
      pagina: it.pagina,
      trecho: it.trecho.slice(0, 500),
    });
  }
  for (const p of r.pendencias.slice(0, 20)) await pendencia(ctx, agente, p);
  return { itens: r.itens.length, pendencias: r.pendencias.length };
}

// ---------- Quantitativos ----------
type Linha = { nome: string; unidade: string; etapa: string; quantidade: number; elementos: string[] };
async function quantitativos(ctx: Ctx) {
  const els = await elementos(ctx);
  const agrupar = (cat: string) => {
    const m = new Map<string, Linha>();
    for (const e of els.filter((x) => x.categoria === cat && x.quantidade != null)) {
      const k = `${e.nome.toLowerCase().trim()}|${e.unidade}`;
      const l = m.get(k) ?? { nome: e.nome, unidade: e.unidade, etapa: e.etapa, quantidade: 0, elementos: [] };
      l.quantidade += Number(e.quantidade);
      l.elementos.push(e.id);
      m.set(k, l);
    }
    return [...m.values()];
  };
  return { materiais: agrupar("material"), servicos: agrupar("servico"), elementos: els.length };
}

// ---------- Compatibilização ----------
const compatSchema = z.object({ conflitos: z.array(z.object({ severidade: z.string(), titulo: z.string(), descricao: z.string() })) });
async function compatibilizacao(ctx: Ctx) {
  const els = await elementos(ctx);
  const disciplinas = new Set(els.map((e) => e.disciplina));
  if (disciplinas.size < 2) return { ignorado: true, motivo: "É preciso ao menos duas disciplinas para compatibilizar." };
  const resumo = els.slice(0, 300).map((e) => `[${e.disciplina}] ${e.nome} | ${e.pavimento} | ${e.ambiente} | ${e.quantidade ?? "-"} ${e.unidade}`).join("\n");
  const r = await gerarObjeto(
    compatSchema,
    "Você é o agente de compatibilização. Compare os elementos das diferentes disciplinas e aponte conflitos e divergências (ambientes sem pontos, pavimentos diferentes, quantidades incoerentes). No máximo 15 conflitos, severidade baixa, media ou alta.",
    resumo,
  );
  for (const c of r?.conflitos.slice(0, 15) ?? []) await pendencia(ctx, "compatibilizacao", { tipo: "inconsistencia", ...c });
  return { conflitos: r?.conflitos.length ?? 0 };
}

// ---------- Auditor ----------
async function auditor(ctx: Ctx) {
  const els = await elementos(ctx);
  const { data: fontes } = await ctx.db.from("modelo_fontes").select("elemento_id").in("elemento_id", els.map((e) => e.id).length ? els.map((e) => e.id) : ["00000000-0000-0000-0000-000000000000"]);
  const comFonte = new Set((fontes ?? []).map((f) => f.elemento_id));
  let ajustados = 0;
  for (const e of els) {
    let c = e.confianca;
    if (!comFonte.has(e.id)) c -= 20;
    if (e.categoria !== "elemento" && e.quantidade == null) c -= 15;
    if (!e.unidade && e.quantidade != null) c -= 10;
    c = Math.max(0, c);
    if (c !== e.confianca) {
      ajustados++;
      await ctx.db.from("modelo_elementos").update({ confianca: c }).eq("id", e.id);
    }
  }
  const media = els.length ? Math.round(els.reduce((s, e) => s + e.confianca, 0) / els.length) : 0;
  if (!els.length) await pendencia(ctx, "auditor", { tipo: "inconsistencia", severidade: "alta", titulo: "Nenhum item identificado", descricao: "Os documentos não geraram itens. Verifique se os PDFs têm texto legível (não apenas imagem)." });
  await ctx.db.from("analise_versoes").update({ confianca: media }).eq("id", ctx.versaoId);
  return { ajustados, confianca: media };
}

// ---------- Planejamento ----------
const planoSchema = z.object({
  etapas: z.array(z.object({ nome: z.string(), duracao_dias: z.number(), servicos: z.array(z.object({ nome: z.string(), duracao_dias: z.number(), quantidade: z.string() })) })),
});
export type Plano = z.infer<typeof planoSchema>;
async function planejamento(ctx: Ctx) {
  const els = (await elementos(ctx)).filter((e) => e.categoria !== "material");
  if (!els.length) return { etapas: [] };
  const r = await gerarObjeto(
    planoSchema,
    "Você é o agente de planejamento de obras. Organize os serviços em etapas na ordem lógica de execução de uma obra residencial brasileira. Estime durações realistas em dias úteis. quantidade: texto curto com quantidade e unidade. No máximo 15 etapas e 12 serviços por etapa.",
    els.slice(0, 250).map((e) => `${e.etapa || "?"} | ${e.nome} | ${e.quantidade ?? "-"} ${e.unidade}`).join("\n"),
  );
  return { etapas: r?.etapas.slice(0, 15) ?? [] };
}

// ---------- Cronograma ----------
const addDias = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + Math.max(1, Math.round(n)));
  return d.toISOString().slice(0, 10);
};
export type CronoEtapa = { nome: string; inicio: string; fim: string; servicos: { nome: string; inicio: string; fim: string; quantidade: string }[] };
async function cronograma(ctx: Ctx) {
  const plano = ctx.saidas["planejamento"] as Plano | undefined;
  const { data: obra } = await ctx.db.from("obras").select("inicio").eq("id", ctx.obraId).maybeSingle();
  let cursor = obra?.inicio ?? new Date().toISOString().slice(0, 10);
  const etapas: CronoEtapa[] = [];
  for (const e of plano?.etapas ?? []) {
    const inicio = cursor;
    let sc = inicio;
    const servicos = e.servicos.map((s) => {
      const si = sc;
      const sf = addDias(si, s.duracao_dias);
      sc = sf;
      return { nome: s.nome, inicio: si, fim: sf, quantidade: s.quantidade };
    });
    const fim = [addDias(inicio, e.duracao_dias), sc].sort().at(-1)!;
    etapas.push({ nome: e.nome, inicio, fim, servicos });
    cursor = fim;
  }
  return { etapas, termino: cursor };
}

// ---------- Compras ----------
async function compras(ctx: Ctx) {
  const q = ctx.saidas["quantitativos"] as { materiais: Linha[] } | undefined;
  const crono = ctx.saidas["cronograma"] as { etapas: CronoEtapa[] } | undefined;
  const dataEtapa = (nome: string) => crono?.etapas.find((e) => e.nome.toLowerCase().includes(nome.toLowerCase().slice(0, 6)))?.inicio ?? null;
  const itens = (q?.materiais ?? []).map((m) => {
    const inicio = dataEtapa(m.etapa);
    return { ...m, comprar_ate: inicio ? addDias(inicio, -10) : null };
  });
  return { itens };
}

// ---------- Previsão de materiais ----------
const PERDA = 0.05;
async function previsaoMateriais(ctx: Ctx) {
  const q = ctx.saidas["quantitativos"] as { materiais: Linha[] } | undefined;
  return { perda: PERDA, materiais: (q?.materiais ?? []).map((m) => ({ ...m, quantidade_prevista: Math.round(m.quantidade * (1 + PERDA) * 100) / 100 })) };
}

export async function executarAgente(agente: AgenteId, ctx: Ctx): Promise<unknown> {
  switch (agente) {
    case "triagem": return triagem(ctx);
    case "quantitativos": return quantitativos(ctx);
    case "compatibilizacao": return compatibilizacao(ctx);
    case "auditor": return auditor(ctx);
    case "planejamento": return planejamento(ctx);
    case "cronograma": return cronograma(ctx);
    case "compras": return compras(ctx);
    case "previsao_materiais": return previsaoMateriais(ctx);
    default: return especialista(ctx, agente);
  }
}
