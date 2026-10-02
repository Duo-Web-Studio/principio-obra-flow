import { z } from "zod";
import { agenteById, type AgenteId } from "./agentes";
import { gerarObjeto, type Uso } from "./ai.server";
import type { Db } from "./db.server";

export interface Ctx {
  db: Db;
  versaoId: string;
  analiseId: string;
  obraId: string;
  saidas: Record<string, unknown>;
  uso: Uso;
}

type Doc = { id: string; nome: string; formato: string; disciplina: string; tipo: string; paginas: number; pdf_equivalente_id: string | null; consolidado: unknown };

const PAG_LOTE = 4;
const DOC_LOTE = 2;
const MAX_CHARS = 110000;
const TRAVADA_MS = 6 * 60 * 1000;
const FINAIS = ["validada", "ilegivel", "erro"];

const REGRAS = `REGRAS OBRIGATÓRIAS:
- Nunca complete lacunas com soluções "comuns" de engenharia. Material não especificado = "não identificado"; altura não informada = não presumir.
- origem_info: "extraido" quando lido explicitamente no projeto; "derivado" quando calculado a partir de dados lidos; "inferido" quando dedução sua (sempre marque).
- Use unidades brasileiras (m, m², m³, kg, un, vb). Não invente quantidades: use null.
- Use códigos do projeto (CAM-04, QD-01, C12, PS01, V3, P12, D-04) no campo ref sempre que existirem.`;

async function docs(ctx: Ctx): Promise<Doc[]> {
  const { data, error } = await ctx.db
    .from("analise_documentos")
    .select("id, nome, formato, disciplina, tipo, paginas, pdf_equivalente_id, consolidado")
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

async function urlImagem(ctx: Ctx, path: string | null) {
  if (!path) return undefined;
  const { data } = await ctx.db.storage.from("projetos").createSignedUrl(path, 900);
  return data?.signedUrl;
}

// ---------- Inventário e classificação ----------
const triagemSchema = z.object({
  documentos: z.array(z.object({ id: z.string(), disciplina: z.string(), tipo: z.string() })),
});

async function triagem(ctx: Ctx) {
  const lista = await docs(ctx);
  const aClassificar = lista.filter((d) => d.formato === "pdf" && d.disciplina === "nao_classificado");
  if (aClassificar.length) {
    const { data: pags } = await ctx.db.from("analise_paginas").select("documento_id, texto").in("documento_id", aClassificar.map((d) => d.id)).lte("numero", 2);
    const trecho = (id: string) => (pags ?? []).filter((p) => p.documento_id === id).map((p) => p.texto).join(" ").slice(0, 1500);
    const r = await gerarObjeto(
      triagemSchema,
      "Você é o agente de inventário documental de uma construtora. Classifique cada documento técnico. disciplina deve ser uma de: arquitetonico, estrutural, hidraulico, sanitario, eletrico, dados, incendio, complementar, memorial, especificacao, nao_classificado (dados inclui rede lógica, CFTV, câmeras e telecom). tipo: o tipo de prancha (ex.: Planta baixa, Corte, Fachada, Água fria, Esgoto, Iluminação, Tomadas, CFTV, Rack, Forma, Armadura, Memorial).",
      aClassificar.map((d) => `ID: ${d.id}\nArquivo: ${d.nome}\nTrecho:\n${trecho(d.id)}`).join("\n\n---\n\n"),
      { uso: ctx.uso },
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
  for (const d of lista.filter((x) => x.formato === "pdf" && x.paginas === 0)) {
    await pendencia(ctx, "triagem", { tipo: "inconsistencia", severidade: "alta", titulo: `Não foi possível abrir: ${d.nome}`, descricao: "O PDF não pôde ser indexado. Verifique se o arquivo não está corrompido ou protegido por senha." });
  }
  const { count } = await ctx.db.from("analise_paginas").select("id", { count: "exact", head: true }).eq("analise_id", ctx.analiseId);
  return { classificados: aClassificar.length, documentos: lista.length, paginas: count ?? 0 };
}

// ---------- Leitor e revisor de páginas ----------
const itemPagina = z.object({
  ref: z.string(),
  categoria: z.string(),
  tipo: z.string(),
  subtipo: z.string(),
  nome: z.string(),
  pavimento: z.string(),
  ambiente: z.string(),
  quantidade: z.number().nullable(),
  unidade: z.string(),
  atributos: z.string(),
  origem_info: z.string(),
  trecho: z.string(),
});
type ItemPagina = z.infer<typeof itemPagina>;
const leituraSchema = z.object({ legivel: z.boolean(), descricao_pagina: z.string(), itens: z.array(itemPagina), referencias: z.array(z.string()) });
const revisaoSchema = z.object({ completo: z.boolean(), omissoes: z.array(itemPagina), observacao: z.string() });

type PaginaRow = { id: string; documento_id: string; numero: number; texto: string; imagem_path: string | null; status: string; tentativas: number; revisoes: number; extracao: unknown; iniciado_em: string | null };

const LEITOR = `Você é o LEITOR DE PÁGINA de uma construtora brasileira. Você recebe UMA página de um projeto técnico (imagem da prancha + texto extraído). Extraia TUDO que for tecnicamente relevante como itens estruturados — não resuma. Inclua: ambientes, áreas, cotas, níveis, paredes, esquadrias, pisos, revestimentos, elementos estruturais, pontos hidráulicos/sanitários, tubulações e diâmetros, prumadas, registros, louças, quadros, circuitos, tomadas, interruptores, luminárias, eletrodutos, cabos, pontos de rede, câmeras, racks, switches, NVR, equipamentos, tabelas, legendas, notas técnicas e especificações.
categoria: elemento, material ou servico. atributos: texto "chave: valor; chave: valor" com diâmetros, seções, potência, circuito, destino etc. trecho: texto curto da prancha que comprova o item. referencias: códigos de detalhes/pranchas citados (ex.: "Detalhe D-04", "ver HID-03"). legivel=false somente se a página for ilegível.
${REGRAS}`;

async function lerPagina(ctx: Ctx, p: PaginaRow, doc: Doc | undefined) {
  if (!p.texto && !p.imagem_path) {
    await ctx.db.from("analise_paginas").update({ status: "ilegivel", erro: "Página sem texto e sem imagem" }).eq("id", p.id);
    return;
  }
  await ctx.db.from("analise_paginas").update({ status: "lendo", iniciado_em: new Date().toISOString() }).eq("id", p.id);
  const uso: Uso = { tokens: 0 };
  const r = await gerarObjeto(
    leituraSchema,
    LEITOR,
    `Documento: ${doc?.nome ?? ""} · Disciplina: ${doc?.disciplina ?? ""} · Tipo: ${doc?.tipo ?? ""} · Página ${p.numero}/${doc?.paginas ?? "?"}\n\nTEXTO EXTRAÍDO DA PÁGINA:\n${p.texto.slice(0, 30000) || "(sem texto selecionável — leia pela imagem)"}`,
    { imagemUrl: await urlImagem(ctx, p.imagem_path), uso },
  );
  ctx.uso.tokens += uso.tokens;
  if (!r) throw new Error("Leitura sem resultado válido");
  await ctx.db
    .from("analise_paginas")
    .update({ status: r.legivel ? "interpretada" : "ilegivel", extracao: JSON.parse(JSON.stringify(r)), tentativas: p.tentativas + 1, tokens: uso.tokens, erro: null })
    .eq("id", p.id);
}

async function revisarPagina(ctx: Ctx, p: PaginaRow, doc: Doc | undefined) {
  await ctx.db.from("analise_paginas").update({ status: "revisando", iniciado_em: new Date().toISOString() }).eq("id", p.id);
  const ext = p.extracao as z.infer<typeof leituraSchema>;
  const uso: Uso = { tokens: 0 };
  const r = await gerarObjeto(
    revisaoSchema,
    `Você é o REVISOR DE PÁGINA. Compare a página original (imagem + texto) com a extração produzida. Verifique omissões de elementos, tabelas, legendas, notas, cotas, quantidades e especificações. Liste em omissoes SOMENTE itens que faltam (no mesmo formato). completo=true quando nada relevante faltar.\n${REGRAS}`,
    `Documento: ${doc?.nome ?? ""} · Página ${p.numero}\n\nTEXTO DA PÁGINA:\n${p.texto.slice(0, 25000) || "(sem texto — use a imagem)"}\n\nEXTRAÇÃO PRODUZIDA (${ext.itens.length} itens):\n${ext.itens.map((i) => `- ${i.ref ? i.ref + " " : ""}${i.nome} | ${i.tipo} | ${i.ambiente} | ${i.quantidade ?? "-"} ${i.unidade} | ${i.atributos}`).join("\n")}`,
    { imagemUrl: await urlImagem(ctx, p.imagem_path), uso },
  );
  ctx.uso.tokens += uso.tokens;
  if (!r) throw new Error("Revisão sem resultado válido");
  const novos = r.omissoes ?? [];
  const extracao = { ...ext, itens: [...ext.itens, ...novos], revisao: r.observacao };
  // Encontrou omissões: volta para nova verificação (no máximo 2 revisões); depois fica validada.
  const voltar = novos.length > 0 && !r.completo && p.revisoes < 1;
  await ctx.db
    .from("analise_paginas")
    .update({ status: voltar ? "interpretada" : "validada", extracao: JSON.parse(JSON.stringify(extracao)), revisoes: p.revisoes + 1, tokens: (p as { tokens?: number }).tokens ?? 0 + uso.tokens })
    .eq("id", p.id);
}

async function leitura(ctx: Ctx) {
  const { data, error } = await ctx.db
    .from("analise_paginas")
    .select("id, documento_id, numero, texto, imagem_path, status, tentativas, revisoes, extracao, iniciado_em, tokens")
    .eq("analise_id", ctx.analiseId)
    .order("numero");
  if (error) throw error;
  const todas = data as (PaginaRow & { tokens: number })[];
  const agora = Date.now();
  const travada = (p: PaginaRow) => !!p.iniciado_em && agora - Date.parse(p.iniciado_em) > TRAVADA_MS;
  const lote = todas
    .filter((p) => p.status === "pendente" || p.status === "interpretada" || ((p.status === "lendo" || p.status === "revisando") && travada(p)))
    .slice(0, PAG_LOTE);
  const lista = await docs(ctx);
  const docOf = (id: string) => lista.find((d) => d.id === id);

  await Promise.all(
    lote.map(async (p) => {
      const revisar = p.status === "interpretada" || p.status === "revisando";
      try {
        if (revisar) await revisarPagina(ctx, p, docOf(p.documento_id));
        else await lerPagina(ctx, p, docOf(p.documento_id));
      } catch (e) {
        console.error(`[leitura pág ${p.id}]`, e);
        const msg = e instanceof Error ? e.message : "Falha";
        const t = p.tentativas + 1;
        await ctx.db
          .from("analise_paginas")
          .update({ status: t >= 3 ? "erro" : revisar ? "interpretada" : "pendente", tentativas: t, erro: msg.slice(0, 300), iniciado_em: null })
          .eq("id", p.id);
      }
    }),
  );

  const { data: st } = await ctx.db.from("analise_paginas").select("status, documento_id, numero").eq("analise_id", ctx.analiseId);
  const s = st ?? [];
  const restantes = s.filter((p) => !FINAIS.includes(p.status)).length;
  const resumo = {
    total: s.length,
    validadas: s.filter((p) => p.status === "validada").length,
    ilegiveis: s.filter((p) => p.status === "ilegivel").length,
    erros: s.filter((p) => p.status === "erro").length,
  };
  if (restantes > 0) return { continuar: true, ...resumo, restantes };
  for (const p of s.filter((x) => x.status === "ilegivel" || x.status === "erro")) {
    await pendencia(ctx, "leitura", {
      tipo: "inconsistencia",
      severidade: "alta",
      titulo: `Página ${p.numero} de ${docOf(p.documento_id)?.nome ?? "documento"} ${p.status === "erro" ? "não foi processada" : "está ilegível"}`,
      descricao: "Esta página não pôde ser interpretada. Envie uma versão legível ou registre a informação manualmente.",
    });
  }
  return resumo;
}

// ---------- Consolidador de documento ----------
const itemConsolidado = z.object({
  ref: z.string(),
  categoria: z.string(),
  tipo: z.string(),
  subtipo: z.string(),
  nome: z.string(),
  pavimento: z.string(),
  ambiente: z.string(),
  quantidade: z.number().nullable(),
  unidade: z.string(),
  atributos: z.string(),
  origem_info: z.string(),
  paginas: z.array(z.number()),
  trecho: z.string(),
});
const consolidacaoSchema = z.object({
  itens: z.array(itemConsolidado),
  referencias: z.array(z.object({ ref: z.string(), localizado: z.boolean(), descricao: z.string() })),
});
export type Consolidado = z.infer<typeof consolidacaoSchema>;

const linhaItem = (pg: number | string, i: ItemPagina) =>
  `p${pg} | ${i.ref} | ${i.categoria} | ${i.tipo}${i.subtipo ? "/" + i.subtipo : ""} | ${i.nome} | ${i.pavimento} | ${i.ambiente} | ${i.quantidade ?? "-"} ${i.unidade} | ${i.atributos} | ${i.origem_info} | "${i.trecho.slice(0, 120)}"`;

async function consolidarDocumento(ctx: Ctx, d: Doc) {
  const { data: pags } = await ctx.db.from("analise_paginas").select("numero, extracao, status").eq("documento_id", d.id).order("numero");
  const linhas: string[] = [];
  const refs: string[] = [];
  for (const p of pags ?? []) {
    const ext = p.extracao as Partial<z.infer<typeof leituraSchema>>;
    for (const i of ext.itens ?? []) linhas.push(linhaItem(p.numero, i));
    for (const r of ext.referencias ?? []) refs.push(`p${p.numero}: ${r}`);
  }
  if (!linhas.length) {
    await ctx.db.from("analise_documentos").update({ consolidado: { itens: [], referencias: [] } }).eq("id", d.id);
    return;
  }
  // Blocos de páginas quando o documento é grande; cada bloco é consolidado e o resultado é unido.
  const blocos: string[][] = [[]];
  let tam = 0;
  for (const l of linhas) {
    if (tam + l.length > MAX_CHARS && blocos.at(-1)!.length) { blocos.push([]); tam = 0; }
    blocos.at(-1)!.push(l);
    tam += l.length;
  }
  const out: Consolidado = { itens: [], referencias: [] };
  for (const b of blocos) {
    const r = await gerarObjeto(
      consolidacaoSchema,
      `Você é o CONSOLIDADOR DE DOCUMENTO. Recebe os itens extraídos de cada página de UM PDF (planta, cortes, detalhes, tabelas, legendas, notas). Una o que representa o MESMO elemento em páginas diferentes (ex.: banheiro na planta + tabela de acabamentos + detalhe = um único item com atributos combinados e todas as páginas em paginas). Nunca crie duplicatas. Não perca itens. Para cada referência citada (detalhes, pranchas), informe se ela foi localizada neste documento.\n${REGRAS}`,
      `Documento: ${d.nome} · Disciplina: ${d.disciplina} · Tipo: ${d.tipo}\nFormato: página | ref | categoria | tipo | nome | pavimento | ambiente | qtd | atributos | origem | trecho\n\n${b.join("\n")}\n\nREFERÊNCIAS CITADAS:\n${refs.join("\n") || "(nenhuma)"}`,
      { uso: ctx.uso, esforco: "medium" },
    );
    if (!r) throw new Error(`Consolidação de ${d.nome} sem resultado válido`);
    out.itens.push(...r.itens);
    out.referencias.push(...r.referencias);
  }
  await ctx.db.from("analise_documentos").update({ consolidado: JSON.parse(JSON.stringify(out)) }).eq("id", d.id);
}

async function consolidacao(ctx: Ctx) {
  const lista = (await docs(ctx)).filter((d) => d.formato === "pdf");
  const pendentes = lista.filter((d) => d.consolidado == null);
  await Promise.all(pendentes.slice(0, DOC_LOTE).map((d) => consolidarDocumento(ctx, d)));
  const restantes = pendentes.length - Math.min(DOC_LOTE, pendentes.length);
  if (restantes > 0) return { continuar: true, documentos: lista.length, restantes };
  return { documentos: lista.length };
}

// ---------- Coordenadores de disciplina ----------
const coordSchema = z.object({
  itens: z.array(
    z.object({
      ref: z.string(),
      categoria: z.string(),
      tipo: z.string(),
      subtipo: z.string(),
      subdisciplina: z.string(),
      nome: z.string(),
      pavimento: z.string(),
      ambiente: z.string(),
      setor: z.string(),
      etapa: z.string(),
      quantidade: z.number().nullable(),
      unidade: z.string(),
      atributos: z.string(),
      origem_info: z.string(),
      confianca: z.number(),
      fontes: z.array(z.object({ documento_id: z.string(), pagina: z.number().nullable(), trecho: z.string() })),
    }),
  ),
  relacoes: z.array(z.object({ origem: z.string(), destino: z.string(), tipo: z.string() })),
  pendencias: z.array(z.object({ tipo: z.string(), severidade: z.string(), titulo: z.string(), descricao: z.string() })),
});

const REDES: Partial<Record<AgenteId, string>> = {
  eletrico: "Reconstrua a cadeia QUADRO → CIRCUITO → ELETRODUTO → CABO → PONTO. Aponte circuitos sem proteção, pontos sem circuito.",
  dados: "Reconstrua CÂMERA/PONTO → LOCAL → INFRAESTRUTURA → CABO → REDE → ALIMENTAÇÃO → RACK/SWITCH/NVR. Aponte câmeras sem ponto de conexão.",
  hidraulico: "Reconstrua as redes: reservatório → barrilete → prumada → ramal → ponto de consumo; ponto de esgoto → ramal → tubo de queda → caixa; águas pluviais e ventilação. Compreenda a REDE, não segmentos isolados.",
  estrutural: "Um elemento estrutural presente em várias pranchas (forma, armadura, detalhe) é UM único elemento. Relacione fundação → pilar → viga → laje.",
  arquitetonico: "Entenda o projeto arquitetônico como UM projeto: ambientes com áreas, pavimentos, paredes, esquadrias, pisos, revestimentos, forros, cobertura. Plantas, cortes, fachadas e detalhes do mesmo ambiente formam um único item.",
};

const parseAtributos = (s: string) => {
  const o: Record<string, string> = {};
  for (const par of s.split(";")) {
    const [k, ...v] = par.split(":");
    if (k?.trim() && v.length) o[k.trim()] = v.join(":").trim();
  }
  return o;
};
const ORIGENS = ["extraido", "derivado", "inferido", "usuario"];

async function coordenador(ctx: Ctx, agente: AgenteId) {
  const def = agenteById(agente)!;
  const meus = (await docs(ctx)).filter((d) => d.formato === "pdf" && def.disciplinas?.includes(d.disciplina));
  if (!meus.length) return { ignorado: true, motivo: "Nenhum documento desta disciplina." };
  let texto = "";
  for (const d of meus) {
    const c = (d.consolidado ?? { itens: [], referencias: [] }) as Consolidado;
    texto += `\n### DOCUMENTO ${d.id} — ${d.nome} (${d.tipo || "sem tipo"}, ${d.paginas} págs.)\n`;
    texto += c.itens.map((i) => `${i.ref} | ${i.categoria} | ${i.tipo}${i.subtipo ? "/" + i.subtipo : ""} | ${i.nome} | ${i.pavimento} | ${i.ambiente} | ${i.quantidade ?? "-"} ${i.unidade} | ${i.atributos} | ${i.origem_info} | págs ${i.paginas.join(",")} | "${i.trecho.slice(0, 100)}"`).join("\n");
    const naoLoc = c.referencias.filter((r) => !r.localizado);
    if (naoLoc.length) texto += `\nReferências não localizadas neste PDF: ${naoLoc.map((r) => r.ref).join("; ")}`;
  }
  let truncado = false;
  if (texto.length > MAX_CHARS) { texto = texto.slice(0, MAX_CHARS); truncado = true; }
  const r = await gerarObjeto(
    coordSchema,
    `Você é o COORDENADOR DA DISCIPLINA "${def.nome}" de uma construtora brasileira. Escopo: ${def.descricao}
Você recebe a consolidação de TODOS os PDFs desta disciplina. Os PDFs são fragmentos do MESMO projeto: associe as informações entre documentos e construa UMA representação única. Um mesmo elemento citado em vários PDFs deve ser UM item com todas as fontes.
${REDES[agente] ?? ""}
Cada item precisa de ref única (use o código do projeto quando houver; senão crie um identificador curto). relacoes ligam refs (tipo: alimenta, pertence_a, conecta, localizado_em, depende_de, detalha). fontes: documento_id (o ID após "DOCUMENTO"), página e trecho curto. etapa: etapa de obra (Fundação, Estrutura, Alvenaria, Instalações hidráulicas, Instalações elétricas, Infraestrutura de dados, Revestimentos, Cobertura, Acabamentos). confianca 0–100.
Pendências: transforme ausências importantes em perguntas objetivas (ex.: "Circuito C12 identificado, porém sua proteção não foi localizada"; "Detalhe H07 referenciado e não enviado"). tipo: pergunta ou inconsistencia; severidade: baixa, media ou alta.
${REGRAS}`,
    texto,
    { uso: ctx.uso, esforco: "medium" },
  );
  if (!r) throw new Error("O coordenador não retornou um resultado válido.");

  const docIds = new Set(meus.map((d) => d.id));
  const { data: pags } = await ctx.db.from("analise_paginas").select("id, documento_id, numero").in("documento_id", [...docIds]);
  const pagId = (doc: string, n: number | null) => (n == null ? null : pags?.find((p) => p.documento_id === doc && p.numero === n)?.id ?? null);

  const usados = new Set<string>();
  const itens = r.itens.map((it, i) => {
    let ref = it.ref.trim() || `${agente}-${i + 1}`;
    if (usados.has(ref)) ref = `${ref}#${i + 1}`;
    usados.add(ref);
    return { ...it, ref };
  });
  const refId = new Map<string, string>();
  for (let i = 0; i < itens.length; i += 100) {
    const bloco = itens.slice(i, i + 100);
    const { data: ins, error } = await ctx.db
      .from("modelo_elementos")
      .insert(
        bloco.map((it) => ({
          versao_id: ctx.versaoId,
          agente,
          disciplina: def.disciplinas?.[0] ?? "",
          subdisciplina: it.subdisciplina,
          categoria: ["elemento", "material", "servico"].includes(it.categoria) ? it.categoria : "elemento",
          tipo: it.tipo,
          subtipo: it.subtipo,
          nome: it.nome,
          pavimento: it.pavimento,
          ambiente: it.ambiente,
          setor: it.setor,
          etapa: it.etapa,
          quantidade: it.quantidade,
          unidade: it.unidade,
          atributos: parseAtributos(it.atributos),
          origem_info: ORIGENS.includes(it.origem_info) ? it.origem_info : "inferido",
          ref: it.ref,
          confianca: Math.max(0, Math.min(100, Math.round(it.confianca))),
        })),
      )
      .select("id, ref");
    if (error) throw error;
    for (const e of ins) refId.set(e.ref, e.id);
  }
  const fontes = itens.flatMap((it) =>
    it.fontes
      .filter((f) => docIds.has(f.documento_id))
      .slice(0, 6)
      .map((f) => ({ elemento_id: refId.get(it.ref)!, documento_id: f.documento_id, pagina: f.pagina, pagina_id: pagId(f.documento_id, f.pagina), trecho: f.trecho.slice(0, 500) })),
  ).filter((f) => f.elemento_id);
  for (let i = 0; i < fontes.length; i += 200) await ctx.db.from("modelo_fontes").insert(fontes.slice(i, i + 200));
  const rels = r.relacoes
    .map((x) => ({ versao_id: ctx.versaoId, origem_id: refId.get(x.origem)!, destino_id: refId.get(x.destino)!, tipo: x.tipo }))
    .filter((x) => x.origem_id && x.destino_id && x.origem_id !== x.destino_id);
  for (let i = 0; i < rels.length; i += 200) await ctx.db.from("modelo_relacoes").insert(rels.slice(i, i + 200));
  for (const p of r.pendencias.slice(0, 40)) await pendencia(ctx, agente, p);
  if (truncado) await pendencia(ctx, agente, { tipo: "inconsistencia", severidade: "media", titulo: "Disciplina muito extensa", descricao: "Parte do conteúdo consolidado excedeu o limite de uma única coordenação. Revise se todos os elementos aparecem no modelo." });
  return { documentos: meus.length, itens: itens.length, relacoes: rels.length, pendencias: r.pendencias.length };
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
  const resumo = els.slice(0, 600).map((e) => `[${e.disciplina}] ${e.ref} ${e.nome} | ${e.pavimento} | ${e.ambiente} | ${e.quantidade ?? "-"} ${e.unidade}`).join("\n");
  const r = await gerarObjeto(
    compatSchema,
    "Você é o agente de compatibilização. Compare os elementos das diferentes disciplinas (Arquitetônico × Estrutural, × Hidráulico, × Elétrico, × Dados; Estrutural × Hidráulico/Elétrico; Hidráulico × Elétrico; Elétrico × Dados) e aponte conflitos e divergências (ambientes sem pontos, pavimentos diferentes, quantidades incoerentes). Nunca corrija silenciosamente. No máximo 20 conflitos, severidade baixa, media ou alta.",
    resumo,
    { uso: ctx.uso },
  );
  for (const c of r?.conflitos.slice(0, 20) ?? []) await pendencia(ctx, "compatibilizacao", { tipo: "inconsistencia", ...c });
  return { conflitos: r?.conflitos.length ?? 0 };
}

// ---------- Auditor (cobertura + rastreabilidade + confiança) ----------
async function auditor(ctx: Ctx) {
  const els = await elementos(ctx);
  const ids = els.map((e) => e.id);
  const comFonte = new Set<string>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data: fontes } = await ctx.db.from("modelo_fontes").select("elemento_id").in("elemento_id", ids.slice(i, i + 300));
    for (const f of fontes ?? []) comFonte.add(f.elemento_id);
  }
  let ajustados = 0;
  for (const e of els) {
    let c = e.confianca;
    if (!comFonte.has(e.id)) c -= 20;
    if (e.categoria !== "elemento" && e.quantidade == null) c -= 15;
    if (!e.unidade && e.quantidade != null) c -= 10;
    if (e.origem_info === "inferido") c -= 10;
    c = Math.max(0, c);
    if (c !== e.confianca) {
      ajustados++;
      await ctx.db.from("modelo_elementos").update({ confianca: c }).eq("id", e.id);
    }
  }
  const media = els.length ? Math.round(els.reduce((s, e) => s + e.confianca, 0) / els.length) : 0;
  if (!els.length) await pendencia(ctx, "auditor", { tipo: "inconsistencia", severidade: "alta", titulo: "Nenhum item identificado", descricao: "Os documentos não geraram itens. Verifique se os PDFs foram enviados nas disciplinas corretas." });

  // Cobertura documental
  const { data: pags } = await ctx.db.from("analise_paginas").select("status").eq("analise_id", ctx.analiseId);
  const total = pags?.length ?? 0;
  const validadas = (pags ?? []).filter((p) => p.status === "validada").length;
  const semFonte = els.length - [...comFonte].length;
  const completa = total > 0 && validadas === total;
  const resumo = `${completa ? "Análise completa" : "Análise concluída com pendências"} · cobertura ${validadas}/${total} páginas validadas`;
  await ctx.db.from("analise_versoes").update({ confianca: media, resumo }).eq("id", ctx.versaoId);
  return { ajustados, confianca: media, paginas: total, validadas, sem_origem: semFonte, completa };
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
    "Você é o agente de planejamento de obras. Organize os serviços em etapas na ordem lógica de execução de uma obra brasileira, considerando as disciplinas reais enviadas. Estime durações realistas em dias úteis (são estimativas). quantidade: texto curto com quantidade e unidade. No máximo 15 etapas e 12 serviços por etapa.",
    els.slice(0, 300).map((e) => `${e.etapa || "?"} | ${e.nome} | ${e.quantidade ?? "-"} ${e.unidade}`).join("\n"),
    { uso: ctx.uso },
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
  return { etapas, termino: cursor, estimativa: true };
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
    case "leitura": return leitura(ctx);
    case "consolidacao": return consolidacao(ctx);
    case "quantitativos": return quantitativos(ctx);
    case "compatibilizacao": return compatibilizacao(ctx);
    case "auditor": return auditor(ctx);
    case "planejamento": return planejamento(ctx);
    case "cronograma": return cronograma(ctx);
    case "compras": return compras(ctx);
    case "previsao_materiais": return previsaoMateriais(ctx);
    default: return coordenador(ctx, agente);
  }
}
