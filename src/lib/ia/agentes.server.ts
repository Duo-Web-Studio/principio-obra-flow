import { z } from "zod";
import { agenteById, COORDENADORES, disciplinaNome, type AgenteId } from "./agentes";
import { gerarObjeto, type Uso } from "./ai.server";
import { parseAtributos } from "./atributos";
import { agruparEmLotes, consolidarPaginaUnica } from "./consolidacao";
import { agruparPerguntas, confiancaComplementada, contextoModelo, lotesPorPagina, textoRespostas } from "./complementacao";
import { decidirDisciplina, NAO_CLASSIFICADO, unirAssuntos, type PerfilDocumento } from "./classificacao";
import type { Db } from "./db.server";
import { quantidadeComPerdaPrevista } from "./perdas";
import { separarDuplicados } from "./duplicados";
import { agruparParaCompra } from "./material-compra";
import { caminhoRecortes, codigosDe, recortesPara, type Recorte } from "./recortes";

export interface Ctx {
  db: Db;
  versaoId: string;
  analiseId: string;
  obraId: string;
  saidas: Record<string, unknown>;
  uso: Uso;
}

type Doc = { id: string; nome: string; nome_exibicao: string | null; descricao: string | null; formato: string; disciplina: string; tipo: string; paginas: number; pdf_equivalente_id: string | null; consolidado: unknown; perfil: PerfilDocumento | null };

const PAG_LOTE = 2;
/** Página presa em leitura/revisão (servidor interrompido) volta à fila após este tempo. */
const PAGINA_TRAVADA_MS = 2 * 60 * 1000;
const DOC_LOTE = 2;
const MAX_CHARS = 110000;
const TRAVADA_MS = 6 * 60 * 1000;
const FINAIS = ["validada", "ilegivel", "erro"];

const REGRAS = `REGRAS OBRIGATÓRIAS:
- Nunca complete lacunas com soluções "comuns" de engenharia. Material não especificado = "não identificado"; altura não informada = não presumir.
- origem_info: "extraido" quando lido explicitamente no projeto; "derivado" quando calculado a partir de dados lidos; "inferido" quando dedução sua (sempre marque).
- Use unidades brasileiras (m, m², m³, kg, un, vb). Não invente quantidades: use null.
- Use códigos do projeto (CAM-04, QD-01, C12, PS01, V3, P12, D-04) no campo ref sempre que existirem.
- Em quadros e resumos de aço, "kgf" indica a massa em kg: use o valor em kg.`;

async function docs(ctx: Ctx): Promise<Doc[]> {
  const { data, error } = await ctx.db
    .from("analise_documentos")
    .select("id, nome, nome_exibicao, descricao, formato, disciplina, tipo, paginas, pdf_equivalente_id, consolidado, perfil")
    .eq("analise_id", ctx.analiseId)
    .is("substituido_por", null);
  if (error) throw error;
  return data as unknown as Doc[];
}

async function elementos(ctx: Ctx) {
  const { data, error } = await ctx.db.from("modelo_elementos").select("*").eq("versao_id", ctx.versaoId).neq("status_revisao", "rejeitado").eq("removido_revisao", false);
  if (error) throw error;
  return data;
}

async function pendencia(ctx: Ctx, agente: string, p: { tipo: string; severidade: string; titulo: string; descricao: string }) {
  await ctx.db.from("analise_pendencias").insert({ versao_id: ctx.versaoId, agente, ...p });
}

/** Índice de recortes ampliados da página (vazio quando a prancha não tem recortes). */
async function recortesDaPagina(ctx: Ctx, imagemPath: string): Promise<Recorte[]> {
  const { data } = await ctx.db.storage.from("projetos").download(caminhoRecortes(imagemPath));
  if (!data) return [];
  try {
    const r = JSON.parse(await data.text()) as Recorte[];
    return Array.isArray(r) ? r : [];
  } catch {
    return [];
  }
}

async function urlImagem(ctx: Ctx, path: string | null) {
  if (!path) return undefined;
  const { data } = await ctx.db.storage.from("projetos").createSignedUrl(path, 900);
  return data?.signedUrl;
}

// ---------- Inventário e classificação pelo conteúdo ----------
const triagemSchema = z.object({
  documentos: z.array(
    z.object({
      id: z.string(),
      disciplina_predominante: z.string(),
      finalidade: z.string(),
      assuntos: z.array(z.string()),
      disciplinas_secundarias: z.array(z.string()),
      confianca: z.number(),
    }),
  ),
});

/** Até 5 páginas espalhadas pelo documento (início, meio, fim) — não só as primeiras. */
function amostraPaginas(total: number) {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  return [...new Set([1, 2, Math.round(total / 3), Math.round((2 * total) / 3), total])];
}

async function triagem(ctx: Ctx) {
  const lista = await docs(ctx);
  // Todos os PDFs ainda sem perfil são classificados pelo conteúdo (documentos já classificados são preservados).
  const aClassificar = lista.filter((d) => d.formato === "pdf" && d.paginas > 0 && !d.perfil);
  for (let i = 0; i < aClassificar.length; i += 6) {
    const lote = aClassificar.slice(i, i + 6);
    const blocos: string[] = [];
    for (const d of lote) {
      const { data: pags } = await ctx.db.from("analise_paginas").select("numero, texto").eq("documento_id", d.id).in("numero", amostraPaginas(d.paginas));
      const trecho = (pags ?? []).sort((a, b) => a.numero - b.numero).map((p) => `[pág ${p.numero}] ${p.texto.slice(0, 1200)}`).join("\n");
      blocos.push(`ID: ${d.id}\nArquivo: ${d.nome}${d.descricao ? `\nDescrição do usuário: ${d.descricao}` : ""}\nPáginas: ${d.paginas}\nTrechos:\n${trecho || "(sem texto selecionável)"}`);
    }
    const r = await gerarObjeto(
      triagemSchema,
      `Você é o agente de inventário documental de uma construtora. Identifique o conteúdo REAL de cada documento técnico a partir dos trechos das páginas. O nome do arquivo é apenas uma pista — nunca a única evidência; nomes genéricos ou errados são comuns.
disciplina_predominante e disciplinas_secundarias: use arquitetonico, estrutural, hidraulico, sanitario, eletrico, dados, incendio, complementar, memorial, especificacao ou nao_classificado (dados inclui rede lógica, CFTV e telecom).
finalidade: frase curta do propósito do documento. assuntos: lista ABERTA de todos os conjuntos técnicos presentes (ex.: "Planta de fundações", "Detalhamento de pilares", "Vigas", "Lajes") — vários quando houver, sem se limitar a uma lista fixa.
confianca 0–100: baixa quando o texto for insuficiente (ex.: PDF escaneado sem texto).`,
      blocos.join("\n\n---\n\n"),
      { uso: ctx.uso, rapido: true },
    );
    for (const c of r?.documentos ?? []) {
      const d = lote.find((x) => x.id === c.id);
      if (!d) continue;
      const dec = decidirDisciplina(d.disciplina, c.disciplina_predominante, c.confianca);
      const perfil: PerfilDocumento = {
        disciplina_predominante: c.disciplina_predominante,
        finalidade: c.finalidade,
        assuntos: unirAssuntos(c.assuntos),
        disciplinas_secundarias: c.disciplinas_secundarias.filter((x) => x !== dec.disciplina && x !== NAO_CLASSIFICADO),
        confianca: Math.round(c.confianca),
        pendente_revisao: dec.pendente_revisao,
        divergente: dec.divergente,
      };
      await ctx.db.from("analise_documentos").update({ disciplina: dec.disciplina, tipo: c.finalidade.slice(0, 120), perfil: JSON.parse(JSON.stringify(perfil)) }).eq("id", d.id);
      if (dec.divergente) {
        await pendencia(ctx, "triagem", {
          tipo: "pergunta", severidade: "media",
          titulo: `Disciplina a confirmar: ${d.nome_exibicao || d.nome}`,
          descricao: `O arquivo foi enviado em ${disciplinaNome(d.disciplina)}, mas o conteúdo indica ${disciplinaNome(c.disciplina_predominante)} (${perfil.assuntos.slice(0, 5).join(", ")}). Confirme ou mova o documento na aba Documentos.`,
        });
      } else if (dec.disciplina === NAO_CLASSIFICADO) {
        await pendencia(ctx, "triagem", { tipo: "pergunta", severidade: "media", titulo: `Disciplina não identificada: ${d.nome_exibicao || d.nome}`, descricao: "O conteúdo não permitiu identificar a disciplina com segurança. Escolha a disciplina na aba Documentos." });
      }
    }
  }
  for (const d of lista.filter((x) => x.formato === "dwg" && !x.pdf_equivalente_id)) {
    await pendencia(ctx, "triagem", { tipo: "pergunta", severidade: "alta", titulo: `DWG sem PDF equivalente: ${d.nome}`, descricao: "Este DWG não pode ser lido diretamente. Envie o PDF correspondente (mesmo nome) para que ele seja interpretado." });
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
const leituraSchema = z.object({
  legivel: z.boolean(),
  descricao_pagina: z.string(),
  conjuntos: z.array(z.string()),
  outras_disciplinas: z.array(z.string()),
  itens: z.array(itemPagina),
  referencias: z.array(z.string()),
});
const revisaoSchema = z.object({ completo: z.boolean(), omissoes: z.array(itemPagina), observacao: z.string() });

type PaginaRow = { id: string; documento_id: string; numero: number; texto: string; imagem_path: string | null; status: string; tentativas: number; revisoes: number; extracao: unknown; iniciado_em: string | null; tokens?: number };

const LEITOR = `Você é o LEITOR DE PÁGINA de uma construtora brasileira. Você recebe UMA página de um projeto técnico (imagem da prancha + texto extraído). Extraia TUDO que for tecnicamente relevante como itens estruturados — não resuma e não se limite a uma categoria esperada: identifique o que a página realmente contém, pelo conteúdo, nunca pelo nome do arquivo. Inclua: ambientes, áreas, cotas, níveis, paredes, esquadrias, pisos, revestimentos, elementos estruturais, pontos hidráulicos/sanitários, tubulações e diâmetros, prumadas, registros, louças, quadros, circuitos, tomadas, interruptores, luminárias, eletrodutos, cabos, pontos de rede, câmeras, racks, switches, NVR, equipamentos, tabelas, legendas, notas técnicas e especificações.
conjuntos: lista aberta dos assuntos técnicos presentes NESTA página (ex.: "Planta de fundações", "Detalhamento de pilares", "Armadura de vigas", "Tabela de esquadrias", "Esquema vertical de água fria"); vários quando houver.
outras_disciplinas: disciplinas presentes na página além da principal, usando: arquitetonico, estrutural, hidraulico, sanitario, eletrico, dados, incendio, complementar, memorial, especificacao. Vazio se não houver.
categoria: elemento, material ou servico. atributos: texto "chave: valor; chave: valor" com diâmetros, seções, potência, circuito, destino etc. trecho: texto curto da prancha que comprova o item. referencias: códigos de detalhes/pranchas citados (ex.: "Detalhe D-04", "ver HID-03"). legivel=false somente se a página for ilegível.
${REGRAS}`;

async function lerPagina(ctx: Ctx, p: PaginaRow, doc: Doc | undefined) {
  if (!p.texto && !p.imagem_path) {
    await ctx.db.from("analise_paginas").update({ status: "ilegivel", erro: "Página sem texto e sem imagem" }).eq("id", p.id);
    return;
  }
  await ctx.db.from("analise_paginas").update({ status: "lendo", iniciado_em: new Date().toISOString() }).eq("id", p.id);
  const uso: Uso = { tokens: 0 };
  const imagemUrl = await urlImagem(ctx, p.imagem_path);
  const base = `Documento: ${doc?.nome ?? ""} · Disciplina informada no envio (apenas ponto de partida): ${doc?.disciplina ?? ""} · Página ${p.numero}/${doc?.paginas ?? "?"}\n\nTEXTO EXTRAÍDO DA PÁGINA:\n${p.texto.slice(0, 12000) || "(sem texto selecionável — leia pela imagem)"}`;
  let r = await gerarObjeto(leituraSchema, LEITOR, base, { imagemUrl, uso, rapido: true });
  // Prancha densa: resposta cortada/inválida. Nova tentativa com mais espaço e itens agrupados (ex.: vigas iguais numa linha).
  if (!r)
    r = await gerarObjeto(
      leituraSchema,
      LEITOR,
      `${base}\n\nATENÇÃO: página muito densa. Seja compacto: agrupe elementos repetidos do mesmo tipo e mesma seção em um único item (ref "V101–V117", atributos com a lista), use trechos curtos e atributos resumidos.`,
      { imagemUrl, uso, rapido: true, maxTokens: 32000 },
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
    `Documento: ${doc?.nome ?? ""} · Página ${p.numero}\n\nTEXTO DA PÁGINA:\n${p.texto.slice(0, 8000) || "(sem texto — use a imagem)"}\n\nEXTRAÇÃO PRODUZIDA (${ext.itens.length} itens):\n${ext.itens.map((i) => `- ${i.ref ? i.ref + " " : ""}${i.nome} | ${i.tipo} | ${i.ambiente} | ${i.quantidade ?? "-"} ${i.unidade} | ${i.atributos}`).join("\n")}`,
    { imagemUrl: await urlImagem(ctx, p.imagem_path), uso, rapido: true },
  );
  ctx.uso.tokens += uso.tokens;
  if (!r) throw new Error("Revisão sem resultado válido");
  const novos = r.omissoes ?? [];
  const extracao = { ...ext, itens: [...ext.itens, ...novos], revisao: r.observacao };
  // Encontrou omissões: volta para nova verificação (no máximo 2 revisões); depois fica validada.
  const voltar = false; // uma única revisão por página (economia de créditos)
  await ctx.db
    .from("analise_paginas")
    .update({ status: voltar ? "interpretada" : "validada", extracao: JSON.parse(JSON.stringify(extracao)), revisoes: p.revisoes + 1, tokens: (p.tokens ?? 0) + uso.tokens })
    .eq("id", p.id);
}

async function leitura(ctx: Ctx) {
  const { data, error } = await ctx.db
    .from("analise_paginas")
    .select("id, documento_id, numero, texto, imagem_path, status, tentativas, revisoes, extracao, iniciado_em, tokens")
    .eq("analise_id", ctx.analiseId)
    .order("numero");
  if (error) throw error;
  const todas = data as PaginaRow[];
  const agora = Date.now();
  const travada = (p: PaginaRow) => !!p.iniciado_em && agora - Date.parse(p.iniciado_em) > PAGINA_TRAVADA_MS;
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
  const conjuntos: string[][] = [];
  const outras: string[][] = [];
  for (const p of pags ?? []) {
    const ext = p.extracao as Partial<z.infer<typeof leituraSchema>>;
    for (const i of ext.itens ?? []) linhas.push(linhaItem(p.numero, i));
    for (const r of ext.referencias ?? []) refs.push(`p${p.numero}: ${r}`);
    conjuntos.push(ext.conjuntos ?? []);
    outras.push(ext.outras_disciplinas ?? []);
  }
  // Perfil do documento: assuntos de TODAS as páginas (lista aberta) + disciplinas encontradas além da principal.
  const base = d.perfil ?? { disciplina_predominante: d.disciplina, finalidade: "", assuntos: [], disciplinas_secundarias: [], confianca: 0, pendente_revisao: false, divergente: false };
  const perfil: PerfilDocumento = {
    ...base,
    assuntos: unirAssuntos(base.assuntos, ...conjuntos),
    disciplinas_secundarias: unirAssuntos(base.disciplinas_secundarias, ...outras).filter((x) => x !== d.disciplina && x !== NAO_CLASSIFICADO),
  };
  if (!linhas.length) {
    await ctx.db.from("analise_documentos").update({ consolidado: { itens: [], referencias: [] }, perfil: JSON.parse(JSON.stringify(perfil)) }).eq("id", d.id);
    return;
  }
  // PDF de uma página só (comum: uma prancha por arquivo): não há páginas a unir — a leitura já validada vira a consolidação,
  // sem nova chamada à IA (que reescrevia ~100 itens e levava minutos por prancha).
  if ((pags ?? []).length === 1) {
    const p = pags![0]!;
    const ext = p.extracao as Partial<z.infer<typeof leituraSchema>>;
    const out = consolidarPaginaUnica(p.numero, ext.itens ?? [], ext.referencias ?? []);
    await ctx.db.from("analise_documentos").update({ consolidado: JSON.parse(JSON.stringify(out)), perfil: JSON.parse(JSON.stringify(perfil)) }).eq("id", d.id);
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
      `Você é o CONSOLIDADOR DE DOCUMENTO. Recebe os itens extraídos de cada página de UM PDF. O PDF pode conter vários assuntos (ex.: fundações, pilares, vigas e lajes no mesmo arquivo) — preserve TODOS, não descarte nada por não pertencer a uma categoria esperada. Una o que representa o MESMO elemento em páginas diferentes (ex.: banheiro na planta + tabela de acabamentos + detalhe = um único item com atributos combinados e todas as páginas em paginas). Nunca crie duplicatas. Para cada referência citada (detalhes, pranchas), informe se ela foi localizada neste documento.\n${REGRAS}`,
      `Documento: ${d.nome}\nConteúdo identificado: ${perfil.assuntos.join(", ") || "(a identificar)"}\nFormato: página | ref | categoria | tipo | nome | pavimento | ambiente | qtd | atributos | origem | trecho\n\n${b.join("\n")}\n\nREFERÊNCIAS CITADAS:\n${refs.join("\n") || "(nenhuma)"}`,
      { uso: ctx.uso, esforco: "medium" },
    );
    if (!r) throw new Error(`Consolidação de ${d.nome} sem resultado válido`);
    out.itens.push(...r.itens);
    out.referencias.push(...r.referencias);
  }
  await ctx.db.from("analise_documentos").update({ consolidado: JSON.parse(JSON.stringify(out)), perfil: JSON.parse(JSON.stringify(perfil)) }).eq("id", d.id);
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

const ORIGENS = ["extraido", "derivado", "inferido", "usuario"];

/** Tamanho de cada lote de PDFs coordenado numa chamada (cabe na entrada e a resposta não é cortada). */
const COORD_LOTE_CHARS = 45000;

async function coordenador(ctx: Ctx, agente: AgenteId) {
  const def = agenteById(agente)!;
  const minhas = def.disciplinas ?? [];
  const pdfs = (await docs(ctx)).filter((d) => d.formato === "pdf");
  // Documentos desta disciplina + documentos de outras disciplinas em que a IA encontrou conteúdo desta.
  const meus = pdfs.filter((d) => minhas.includes(d.disciplina) || (d.perfil?.disciplinas_secundarias ?? []).some((x) => minhas.includes(x)));
  if (!meus.length) return { ignorado: true, motivo: "Nenhum documento desta disciplina." };
  const blocoDoc = (d: Doc) => {
    const c = (d.consolidado ?? { itens: [], referencias: [] }) as Consolidado;
    const cruzado = !minhas.includes(d.disciplina);
    const assuntos = d.perfil?.assuntos?.length ? `; conteúdo identificado: ${d.perfil.assuntos.join(", ")}` : "";
    let t = `\n### DOCUMENTO ${d.id} — ${d.nome_exibicao || d.nome} (${d.paginas} págs.${assuntos})${cruzado ? ` [documento da disciplina ${disciplinaNome(d.disciplina)} — use SOMENTE o que pertence a ${def.nome} e registre relação entre disciplinas]` : ""}\n`;
    t += c.itens.map((i) => `${i.ref} | ${i.categoria} | ${i.tipo}${i.subtipo ? "/" + i.subtipo : ""} | ${i.nome} | ${i.pavimento} | ${i.ambiente} | ${i.quantidade ?? "-"} ${i.unidade} | ${i.atributos} | ${i.origem_info} | págs ${i.paginas.join(",")} | "${i.trecho.slice(0, 100)}"`).join("\n");
    const naoLoc = c.referencias.filter((r) => !r.localizado);
    if (naoLoc.length) t += `\nReferências não localizadas neste PDF: ${naoLoc.map((r) => r.ref).join("; ")}`;
    return { id: d.id, t };
  };
  // Disciplina grande vai em lotes de PDFs, um por passo; cada lote recebe o que já foi registrado e reaproveita a ref do mesmo elemento.
  const lotes = agruparEmLotes(meus.map(blocoDoc), (x) => x.t.length, COORD_LOTE_CHARS);
  const prog = await progresso(ctx, agente);
  const feitos = new Set<string>(Array.isArray(prog["feitos"]) ? (prog["feitos"] as string[]) : []);
  const lote = lotes.find((l) => l.some((x) => !feitos.has(x.id)));
  const total = { itens: Number(prog["itens"] ?? 0), relacoes: Number(prog["relacoes"] ?? 0), pendencias: Number(prog["pendencias"] ?? 0) };
  if (!lote) return { documentos: meus.length, ...total };

  const { data: existentes } = await ctx.db.from("modelo_elementos").select("id, ref, nome, ambiente, quantidade, atributos").eq("versao_id", ctx.versaoId).eq("agente", agente);
  const jaReg = new Map((existentes ?? []).map((e) => [e.ref, e]));
  let texto = lote.map((x) => x.t).join("");
  let truncado = false;
  if (texto.length > MAX_CHARS) { texto = texto.slice(0, MAX_CHARS); truncado = true; }
  if (jaReg.size) {
    texto += `\n\nITENS JÁ REGISTRADOS nesta disciplina (de PDFs coordenados antes). Se um item deste lote for o MESMO elemento, use EXATAMENTE a mesma ref e traga as fontes e atributos novos; não repita o que não mudou:\n${[...jaReg.values()].slice(0, 400).map((e) => `${e.ref} | ${e.nome} | ${e.ambiente}`).join("\n")}`;
  }
  const r = await gerarObjeto(
    coordSchema,
    `Você é o COORDENADOR DA DISCIPLINA "${def.nome}" de uma construtora brasileira. Escopo: ${def.descricao}
Você recebe a consolidação dos PDFs desta disciplina (em projetos grandes, um lote por vez; os itens já registrados de lotes anteriores vêm listados no fim). Os PDFs são fragmentos do MESMO projeto: associe as informações entre documentos e construa UMA representação única. Um mesmo elemento citado em vários PDFs deve ser UM item com todas as fontes.
${REDES[agente] ?? ""}
Cada item precisa de ref única (use o código do projeto quando houver; senão crie um identificador curto). relacoes ligam refs (tipo: alimenta, pertence_a, conecta, localizado_em, depende_de, detalha). fontes: documento_id (o ID após "DOCUMENTO"), página e trecho curto. etapa: etapa de obra (Fundação, Estrutura, Alvenaria, Instalações hidráulicas, Instalações elétricas, Infraestrutura de dados, Revestimentos, Cobertura, Acabamentos). confianca 0–100.
Pendências: transforme ausências importantes em perguntas objetivas (ex.: "Circuito C12 identificado, porém sua proteção não foi localizada"; "Detalhe H07 referenciado e não enviado"). tipo: pergunta ou inconsistencia; severidade: baixa, media ou alta.
RESPOSTA COMPACTA (obrigatório): agrupe elementos iguais numa linha só com quantidade (ex.: "Viga 14x40 — 12 un" em vez de 12 itens; sapatas, pilares, pontos, janelas iguais idem). Liste até ~150 itens; trechos de fonte com no máximo 80 caracteres.
atributos: SEMPRE no formato "chave: valor; chave: valor" e SEM perder o que a consolidação trouxe — material, dimensões/seção, espessura, especificação (fck, classe, acabamento), peitoril, folhas, normas. Ex.: "material: madeira maciça; largura: 0,90 m; altura: 2,10 m".
${REGRAS}`,
    texto,
    { uso: ctx.uso, esforco: "low", maxTokens: 32000 },
  );
  if (!r) throw new Error("O coordenador não retornou um resultado válido.");

  const docIds = new Set(meus.map((d) => d.id));
  const { data: pags } = await ctx.db.from("analise_paginas").select("id, documento_id, numero").in("documento_id", [...docIds]);
  const pagId = (doc: string, n: number | null) => (n == null ? null : pags?.find((p) => p.documento_id === doc && p.numero === n)?.id ?? null);

  const usados = new Set<string>();
  const itens = r.itens.map((it, i) => {
    let ref = it.ref.trim() || `${agente}-${total.itens + i + 1}`;
    if (usados.has(ref)) ref = `${ref}#${total.itens + i + 1}`;
    usados.add(ref);
    return { ...it, ref };
  });
  const refId = new Map<string, string>([...jaReg.values()].map((e) => [e.ref, e.id]));
  // Mesmo elemento de um lote anterior: soma atributos novos e preenche a quantidade que faltava; não cria duplicata.
  for (const it of itens.filter((x) => jaReg.has(x.ref))) {
    const e = jaReg.get(it.ref)!;
    await ctx.db.from("modelo_elementos").update({
      atributos: { ...parseAtributos(it.atributos), ...((e.atributos ?? {}) as Record<string, string>) },
      ...(e.quantidade == null && it.quantidade != null ? { quantidade: it.quantidade } : {}),
    }).eq("id", e.id);
  }
  const novos = itens.filter((x) => !jaReg.has(x.ref));
  for (let i = 0; i < novos.length; i += 100) {
    const bloco = novos.slice(i, i + 100);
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
  if (truncado) await pendencia(ctx, agente, { tipo: "inconsistencia", severidade: "media", titulo: "Documento muito extenso", descricao: "Parte do conteúdo consolidado de um PDF excedeu o limite de uma coordenação. Revise se todos os elementos aparecem no modelo." });

  for (const x of lote) feitos.add(x.id);
  const acum = { itens: total.itens + novos.length, relacoes: total.relacoes + rels.length, pendencias: total.pendencias + Math.min(r.pendencias.length, 40) };
  const restantes = meus.filter((d) => !feitos.has(d.id)).length;
  if (restantes > 0) return { continuar: true, feitos: [...feitos], restantes, ...acum };
  return { documentos: meus.length, ...acum };
}

// ---------- Utilidades da camada de integração ----------
const NAO_ID = "Não identificado";

/** Progresso salvo pelo próprio agente incremental em passos anteriores. */
async function progresso(ctx: Ctx, agente: string): Promise<Record<string, unknown>> {
  const { data } = await ctx.db.from("agente_tarefas").select("saida").eq("versao_id", ctx.versaoId).eq("agente", agente).maybeSingle();
  return (data?.saida ?? {}) as Record<string, unknown>;
}

async function fontesDe(ctx: Ctx, ids: string[]) {
  const out = new Map<string, { documento_id: string | null; pagina: number | null; pagina_id: string | null; trecho: string }[]>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await ctx.db.from("modelo_fontes").select("elemento_id, documento_id, pagina, pagina_id, trecho").in("elemento_id", ids.slice(i, i + 300));
    for (const f of data ?? []) out.set(f.elemento_id, [...(out.get(f.elemento_id) ?? []), f]);
  }
  return out;
}

const atrTexto = (a: unknown) =>
  Object.entries((a ?? {}) as Record<string, unknown>)
    .slice(0, 8)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join("; ");

// ---------- Integrador da obra (Fase 7) ----------
const INT_LOTE = 200;
const integradorSchema = z.object({ itens: z.array(z.object({ i: z.number(), pavimento: z.string(), ambiente: z.string() })) });

async function integrador(ctx: Ctx) {
  const els = (await elementos(ctx)).filter((e) => (COORDENADORES as string[]).includes(e.agente));
  if (!els.length) return { ignorado: true, motivo: "Nenhum elemento das disciplinas para integrar." };
  const faltam = els.filter((e) => e.pavimento_ref == null);
  const feitos = els.filter((e) => e.pavimento_ref != null);
  const canon = [...new Set(feitos.map((e) => `${e.pavimento_ref} > ${e.ambiente_ref}`))].slice(0, 300);
  const ambientesArq = [...new Set(els.filter((e) => e.disciplina === "arquitetonico" && e.ambiente).map((e) => `${e.pavimento} > ${e.ambiente}`))].slice(0, 300);
  const lote = faltam.slice(0, INT_LOTE);
  if (lote.length) {
    const r = await gerarObjeto(
      integradorSchema,
      `Você é o INTEGRADOR DA OBRA. Recebe elementos de TODAS as disciplinas (arquitetônico, estrutural, hidráulico, elétrico, dados...) e deve colocá-los num modelo único, atribuindo a cada um o pavimento e o ambiente CANÔNICOS da obra.
- Use preferencialmente os nomes do projeto arquitetônico e os já usados na lista canônica, para que o mesmo ambiente tenha SEMPRE o mesmo nome (ex.: "WC 01", "Banho social" e "Banheiro" no mesmo pavimento = um só ambiente se for o mesmo cômodo).
- Pavimentos padronizados: "Fundação", "Térreo", "1º pavimento", "2º pavimento", "Cobertura", "Área externa" etc.
- Elementos que atendem a obra toda ou um pavimento inteiro (quadro geral, reservatório, prumada) recebem ambiente "Geral".
- Se não for possível determinar, use "${NAO_ID}". Nunca invente ambientes que não existem no projeto.
Retorne um item para CADA índice i recebido.`,
      `AMBIENTES DO ARQUITETÔNICO:\n${ambientesArq.join("\n") || "(nenhum)"}\n\nLISTA CANÔNICA JÁ USADA:\n${canon.join("\n") || "(vazia)"}\n\nELEMENTOS (i | disciplina | ref | nome | pavimento informado | ambiente informado):\n${lote.map((e, i) => `${i} | ${e.disciplina} | ${e.ref} | ${e.nome} | ${e.pavimento} | ${e.ambiente}`).join("\n")}`,
      { uso: ctx.uso },
    );
    const grupos = new Map<string, string[]>();
    const atribuidos = new Set<number>();
    for (const it of r?.itens ?? []) {
      const e = lote[it.i];
      if (!e || atribuidos.has(it.i)) continue;
      atribuidos.add(it.i);
      const k = `${it.pavimento.trim() || NAO_ID}\u0000${it.ambiente.trim() || NAO_ID}`;
      grupos.set(k, [...(grupos.get(k) ?? []), e.id]);
    }
    const semResposta = lote.filter((_, i) => !atribuidos.has(i)).map((e) => e.id);
    if (semResposta.length) grupos.set(`${NAO_ID}\u0000${NAO_ID}`, [...(grupos.get(`${NAO_ID}\u0000${NAO_ID}`) ?? []), ...semResposta]);
    for (const [k, ids] of grupos) {
      const [pavimento_ref = NAO_ID, ambiente_ref = NAO_ID] = k.split("\u0000");
      await ctx.db.from("modelo_elementos").update({ pavimento_ref, ambiente_ref }).in("id", ids);
    }
  }
  const restantes = faltam.length - lote.length;
  if (restantes > 0) return { continuar: true, integrados: feitos.length + lote.length, restantes };
  const { data: todos } = await ctx.db.from("modelo_elementos").select("pavimento_ref, ambiente_ref, disciplina").eq("versao_id", ctx.versaoId).not("pavimento_ref", "is", null);
  const ambientes = new Map<string, Set<string>>();
  for (const e of todos ?? []) {
    const k = `${e.pavimento_ref} > ${e.ambiente_ref}`;
    ambientes.set(k, (ambientes.get(k) ?? new Set()).add(e.disciplina));
  }
  const naoId = (todos ?? []).filter((e) => e.ambiente_ref === NAO_ID).length;
  if (naoId) await pendencia(ctx, "integrador", { tipo: "pergunta", severidade: "media", titulo: `${naoId} elemento(s) sem ambiente identificado`, descricao: "Não foi possível localizar esses elementos num ambiente da obra. Revise na aba Obra integrada." });
  return { elementos: els.length, ambientes: ambientes.size, multidisciplinares: [...ambientes.values()].filter((s) => s.size > 1).length, sem_ambiente: naoId };
}

// ---------- Compatibilização entre disciplinas (Fase 8) ----------
const compatSchema = z.object({ conflitos: z.array(z.object({ severidade: z.string(), titulo: z.string(), descricao: z.string(), refs: z.array(z.string()) })) });
async function compatibilizacao(ctx: Ctx) {
  const els = await elementos(ctx);
  const base = els.filter((e) => (COORDENADORES as string[]).includes(e.agente));
  const disciplinas = new Set(base.map((e) => e.disciplina));
  if (disciplinas.size < 2) return { ignorado: true, motivo: "É preciso ao menos duas disciplinas para compatibilizar." };
  const porAmb = new Map<string, typeof base>();
  for (const e of base) {
    const k = `${e.pavimento_ref ?? e.pavimento} > ${e.ambiente_ref ?? e.ambiente}`;
    porAmb.set(k, [...(porAmb.get(k) ?? []), e]);
  }
  let texto = "";
  for (const [k, lista] of porAmb) {
    texto += `\n## ${k}\n` + lista.map((e) => `[${e.disciplina}] ${e.ref} | ${e.nome} | ${e.quantidade ?? "-"} ${e.unidade} | ${atrTexto(e.atributos)}`).join("\n");
    if (texto.length > MAX_CHARS) break;
  }
  const r = await gerarObjeto(
    compatSchema,
    `Você é o COMPATIBILIZADOR. Recebe o modelo integrado da obra agrupado por pavimento > ambiente, com elementos de todas as disciplinas. Aponte conflitos e divergências REAIS entre disciplinas, por exemplo: ponto hidráulico ou elétrico em ambiente inexistente no arquitetônico; ambiente molhado sem pontos de água/esgoto; tubulação ou prumada atravessando viga/pilar; divergência de cotas, áreas ou pavimentos entre arquitetônico e estrutural; item do memorial sem correspondência no projeto; câmera sem ponto de rede. Nunca corrija silenciosamente. refs: as refs dos elementos envolvidos (de ambos os lados). No máximo 25 conflitos, severidade baixa, media ou alta.`,
    texto,
    { uso: ctx.uso, esforco: "medium" },
  );
  const porRef = new Map(base.map((e) => [e.ref, e]));
  const fontes = await fontesDe(ctx, base.map((e) => e.id));
  const docsLista = await docs(ctx);
  const nomeDoc = (id: string | null) => docsLista.find((d) => d.id === id)?.nome ?? "documento";
  let n = 0;
  for (const c of r?.conflitos.slice(0, 25) ?? []) {
    const linhas = c.refs.map((ref) => {
      const e = porRef.get(ref);
      if (!e) return null;
      const f = fontes.get(e.id)?.[0];
      return `• [${disciplinaNome(e.disciplina)}] ${e.ref} ${e.nome}${f ? ` — ${nomeDoc(f.documento_id)}${f.pagina ? `, pág. ${f.pagina}` : ""}` : ""}`;
    }).filter(Boolean);
    await pendencia(ctx, "compatibilizacao", { tipo: "inconsistencia", severidade: c.severidade, titulo: c.titulo, descricao: linhas.length ? `${c.descricao}\n\nFontes:\n${linhas.join("\n")}` : c.descricao });
    const ids = c.refs.map((x) => porRef.get(x)?.id).filter((x): x is string => !!x);
    for (let i = 1; i < ids.length; i++) await ctx.db.from("modelo_relacoes").insert({ versao_id: ctx.versaoId, origem_id: ids[0]!, destino_id: ids[i]!, tipo: "conflita" });
    n++;
  }
  return { conflitos: n, ambientes: porAmb.size };
}

// ---------- Decompositor construtivo (Fase 9) ----------
const DEC_LOTE = 20;
/** Lotes independentes executados juntos num passo (decompositor e complementador). */
const LOTES_PARALELOS = 3;
const decSchema = z.object({
  itens: z.array(z.object({
    origem_ref: z.string(),
    categoria: z.string(),
    nome: z.string(),
    etapa: z.string(),
    unidade: z.string(),
    quantidade: z.number().nullable(),
    formula: z.string(),
    medidas: z.string(),
    descontos: z.string(),
    perda: z.number(),
    origem_info: z.string(),
  })),
});
export type MemoriaCalculo = { formula: string; medidas: string; descontos: string; perda: number; origem_ref: string };

async function decompositor(ctx: Ctx) {
  const els = (await elementos(ctx)).filter((e) => (COORDENADORES as string[]).includes(e.agente) && e.categoria === "elemento");
  if (!els.length) return { ignorado: true, motivo: "Nenhum elemento para decompor." };
  const prog = await progresso(ctx, "decompositor");
  const feitos = new Set<string>(Array.isArray(prog["feitos"]) ? (prog["feitos"] as string[]) : []);
  let gerados = Number(prog["gerados"] ?? 0);
  // Lotes independentes rodam juntos (mesmo gasto de tokens, ~3x mais rápido).
  const lotes = agruparEmLotes(els.filter((e) => !feitos.has(e.id)).slice(0, DEC_LOTE * LOTES_PARALELOS), () => 1, DEC_LOTE);
  await Promise.all(lotes.map(async (lote) => {
    const r = await gerarObjeto(
      decSchema,
      `Você é o DECOMPOSITOR CONSTRUTIVO de uma construtora brasileira. Para cada elemento recebido, liste os SERVIÇOS de execução e os MATERIAIS necessários, com a memória de cálculo.
Exemplo: parede de alvenaria 3,20 x 2,80 m com porta 0,80 x 2,10 → serviços: marcação, elevação, chapisco, reboco (2 faces), pintura; materiais: blocos, argamassa de assentamento, cimento, areia.
- formula: expressão usada (ex.: "(3,20 x 2,80 - 0,80 x 2,10) x 2 faces"); medidas: medidas lidas do projeto usadas; descontos: vãos descontados ou ""; perda: fração de perda aplicada (0.05 = 5%) ou 0.
- quantidade = resultado SEM a perda. Se faltar medida no projeto, quantidade = null e formula explica o que falta. NUNCA invente medidas.
- origem_info: "derivado" quando calculado de medidas lidas; "extraido" quando a quantidade estava no projeto; "inferido" quando é dedução sua.
- categoria: servico ou material. etapa: Fundação, Estrutura, Alvenaria, Instalações hidráulicas, Instalações elétricas, Infraestrutura de dados, Revestimentos, Cobertura, Esquadrias, Pintura, Acabamentos.
- origem_ref: a ref do elemento de origem. Elementos que são apenas informativos (ambiente, nota) podem não gerar itens.
${REGRAS}`,
      lote.map((e) => `${e.ref} | ${disciplinaNome(e.disciplina)} | ${e.tipo}${e.subtipo ? "/" + e.subtipo : ""} | ${e.nome} | ${e.pavimento_ref ?? e.pavimento} > ${e.ambiente_ref ?? e.ambiente} | ${e.quantidade ?? "-"} ${e.unidade} | ${atrTexto(e.atributos)}`).join("\n"),
      { uso: ctx.uso, esforco: "medium" },
    );
    const porRef = new Map(lote.map((e) => [e.ref, e]));
    const fontes = await fontesDe(ctx, lote.map((e) => e.id));
    const cont = new Map<string, number>();
    const linhas = (r?.itens ?? []).filter((it) => porRef.has(it.origem_ref)).map((it) => {
      const o = porRef.get(it.origem_ref)!;
      const n = (cont.get(o.id) ?? 0) + 1;
      cont.set(o.id, n);
      const memoria: MemoriaCalculo = { formula: it.formula, medidas: it.medidas, descontos: it.descontos, perda: Math.max(0, Math.min(it.perda, 0.5)), origem_ref: o.ref };
      return {
        origemId: o.id,
        row: {
          versao_id: ctx.versaoId, agente: "decompositor", disciplina: o.disciplina, subdisciplina: o.subdisciplina,
          categoria: it.categoria === "material" ? "material" : "servico", tipo: it.categoria === "material" ? "material" : "servico", subtipo: "",
          nome: it.nome, pavimento: o.pavimento, ambiente: o.ambiente, pavimento_ref: o.pavimento_ref, ambiente_ref: o.ambiente_ref, setor: o.setor,
          etapa: it.etapa || o.etapa, atributos: {}, quantidade: it.quantidade, unidade: it.unidade,
          // Confiança mede a identificação; falta de medida é tratada à parte ("sem medida") pelo complementador.
          confianca: Math.max(0, o.confianca - (it.origem_info === "inferido" && it.quantidade != null ? 15 : 5)),
          origem_info: ORIGENS.includes(it.origem_info) ? it.origem_info : "inferido", ref: `${o.ref}>${n}`, memoria_calculo: memoria,
        },
      };
    });
    for (let i = 0; i < linhas.length; i += 100) {
      const bloco = linhas.slice(i, i + 100);
      const { data: ins, error } = await ctx.db.from("modelo_elementos").insert(bloco.map((b) => b.row)).select("id");
      if (error) throw error;
      const rels = ins.map((x, j) => ({ versao_id: ctx.versaoId, origem_id: bloco[j]!.origemId, destino_id: x.id, tipo: "decompoe" }));
      await ctx.db.from("modelo_relacoes").insert(rels);
      const fs = ins.flatMap((x, j) => (fontes.get(bloco[j]!.origemId) ?? []).slice(0, 2).map((f) => ({ elemento_id: x.id, documento_id: f.documento_id, pagina: f.pagina, pagina_id: f.pagina_id, trecho: f.trecho })));
      if (fs.length) await ctx.db.from("modelo_fontes").insert(fs);
    }
    gerados += linhas.length;
    for (const e of lote) feitos.add(e.id);
  }));
  const restantes = els.filter((e) => !feitos.has(e.id)).length;
  if (restantes > 0) return { continuar: true, feitos: [...feitos], gerados, restantes };
  return { feitos: [...feitos], gerados, elementos: els.length };
}

// ---------- Complementador (itens sem medida) ----------
const COMP_LOTE = 25;
const compSchema = z.object({
  itens: z.array(z.object({
    ref: z.string(),
    quantidade: z.number().nullable(),
    formula: z.string(),
    medidas: z.string(),
    usados: z.array(z.string()),
    origem_info: z.string(),
    falta: z.string(),
  })),
});

async function complementador(ctx: Ctx) {
  const els = await elementos(ctx);
  const alvo = els.filter((e) => e.agente === "decompositor" && e.quantidade == null && !e.editado_manual);
  const prog = await progresso(ctx, "complementador");
  const feitos = new Set<string>(Array.isArray(prog["feitos"]) ? (prog["feitos"] as string[]) : []);
  const faltas = (Array.isArray(prog["faltas"]) ? prog["faltas"] : []) as { pergunta: string; ref: string; nome: string }[];
  let complementados = Number(prog["complementados"] ?? 0);
  const pendentes = alvo.filter((e) => !feitos.has(e.id));

  if (pendentes.length) {
    const porId = new Map(els.map((e) => [e.id, e]));
    const porRef = new Map(els.map((e) => [e.ref, e]));
    const modelo = els.filter((e) => (COORDENADORES as string[]).includes(e.agente) && e.categoria === "elemento");
    // Prancha de cada item (fonte copiada do elemento de origem) e de cada elemento do modelo.
    const fontes = await fontesDe(ctx, [...pendentes.map((e) => e.id), ...modelo.map((e) => e.id)]);
    const paginaDe = (id: string) => (fontes.get(id) ?? []).find((f) => f.pagina_id)?.pagina_id ?? null;
    const paginasDe = (id: string) => new Set((fontes.get(id) ?? []).map((f) => f.pagina_id).filter(Boolean));
    const lotes = lotesPorPagina(pendentes, (e) => paginaDe(e.id), COMP_LOTE, LOTES_PARALELOS);
    // Respostas dadas pelo usuário a perguntas deste agente, em qualquer versão desta análise.
    const { data: versoes } = await ctx.db.from("analise_versoes").select("id").eq("analise_id", ctx.analiseId);
    const { data: resp } = await ctx.db.from("analise_pendencias").select("titulo, resposta").eq("agente", "complementador").in("versao_id", (versoes ?? []).map((v) => v.id)).not("resposta", "is", null);
    const respostas = textoRespostas(resp ?? []);
    const origemDe = (e: (typeof els)[number]) => {
      const mem = e.memoria_calculo as MemoriaCalculo | null;
      return (mem?.origem_ref && porRef.get(mem.origem_ref)) || undefined;
    };
    const linhaModelo = (e: (typeof els)[number]) => `${e.ref} | ${e.nome} | ${e.pavimento_ref ?? e.pavimento} > ${e.ambiente_ref ?? e.ambiente} | ${e.quantidade ?? "-"} ${e.unidade} | ${atrTexto(e.atributos)}`;

    await Promise.all(lotes.map(async ({ pagina, itens: lote }) => {
      const { data: pg } = pagina ? await ctx.db.from("analise_paginas").select("numero, texto, imagem_path, documento_id").eq("id", pagina).maybeSingle() : { data: null };
      const ctxModelo = contextoModelo(modelo, linhaModelo, (e) => !!pagina && paginasDe(e.id).has(pagina), 30000);
      // Prancha grande: recortes ampliados onde aparecem os códigos dos itens (ex.: o corte da sapata S23).
      const recortes = pg?.imagem_path ? await recortesDaPagina(ctx, pg.imagem_path) : [];
      const escolhidos = recortesPara(recortes, lote.flatMap((e) => [...codigosDe(e.ref), ...codigosDe(origemDe(e)?.ref ?? "")]), 4);
      const urlsRecortes = (await Promise.all(escolhidos.map((r) => urlImagem(ctx, r.path)))).filter((u): u is string => !!u);
      const r = await gerarObjeto(
        compSchema,
        `Você é o COMPLEMENTADOR de quantitativos de uma construtora brasileira. Cada item abaixo ficou SEM QUANTIDADE porque o decompositor não achou a medida no elemento de origem. Você recebe a IMAGEM DA PRANCHA de onde esses itens vieram (quando houver) e o texto dela: leia cortes, detalhes, quadros, tabelas e cotas diretamente na imagem. Procure também no MODELO DA OBRA (outras pranchas, notas e elementos relacionados pelo código, ambiente ou pavimento) e nas RESPOSTAS DO USUÁRIO, e calcule.
- Permitido: medidas e especificações que estão na prancha, no modelo ou nas respostas; geometria (área, perímetro, volume) a partir das cotas lidas; fatores determinados pelas dimensões informadas (ex.: blocos por m² a partir do tamanho do bloco e da junta informados); totais escritos em quadros e tabelas.
- Convenções de projeto brasileiro: em quadros/resumos de aço, "kgf" é a massa em kg (use o valor em kg); cotas de detalhe sem unidade estão em cm.
- Proibido: adotar espessura, traço, material, dimensão, pé-direito, profundidade ou consumo que não esteja informado. Nesse caso quantidade = null.
- formula: a conta feita; medidas: os valores usados com a origem (ref do elemento, "prancha" ou "resposta do usuário"); usados: refs do modelo usadas.
- origem_info: "usuario" se usou resposta do usuário, "extraido" se a quantidade estava escrita no projeto, "derivado" se calculou.
- falta (só quando quantidade = null): UMA pergunta objetiva e genérica ao usuário sobre o dado que falta, reutilizável por outros itens (ex.: "Qual a profundidade de escavação das sapatas?", "Qual a espessura do contrapiso?"). Itens que dependem do mesmo dado devem ter exatamente a mesma pergunta.
${REGRAS}`,
        `${escolhidos.length ? `IMAGENS: ${escolhidos.length} recorte(s) AMPLIADO(S) da prancha de origem, onde aparecem os códigos destes itens — leia neles as cotas, cortes e quadros.\n\n` : ""}${pg ? `PRANCHA DE ORIGEM (página ${pg.numero}) — TEXTO EXTRAÍDO:\n${(pg.texto ?? "").slice(0, 8000) || "(sem texto — leia pela imagem)"}\n\n` : ""}MODELO DA OBRA (ref | elemento | pavimento > ambiente | qtd | atributos; primeiro os da mesma prancha):\n${ctxModelo || "(vazio)"}\n\nRESPOSTAS DO USUÁRIO:\n${respostas || "(nenhuma)"}\n\nITENS SEM QUANTIDADE (ref | item | unidade | etapa | elemento de origem | o que o decompositor disse que falta):\n${lote.map((e) => {
          const o = origemDe(e);
          const mem = e.memoria_calculo as MemoriaCalculo | null;
          return `${e.ref} | ${e.nome} | ${e.unidade} | ${e.etapa} | ${o ? `${o.ref} ${o.nome} (${atrTexto(o.atributos)})` : "-"} | ${mem?.formula ?? ""}`;
        }).join("\n")}`,
        urlsRecortes.length
          ? { uso: ctx.uso, esforco: "medium", maxTokens: 16000, imagemUrls: urlsRecortes }
          : { uso: ctx.uso, esforco: "medium", maxTokens: 16000, imagemUrl: await urlImagem(ctx, pg?.imagem_path ?? null) },
      );
      const naLote = new Map(lote.map((e) => [e.ref, e]));
      for (const it of r?.itens ?? []) {
        const e = naLote.get(it.ref);
        if (!e) continue;
        if (it.quantidade != null && Number.isFinite(it.quantidade) && it.quantidade >= 0) {
          const mem = (e.memoria_calculo ?? {}) as MemoriaCalculo;
          const origemInfo = ["usuario", "extraido", "derivado"].includes(it.origem_info) ? it.origem_info : "derivado";
          await ctx.db.from("modelo_elementos").update({
            quantidade: it.quantidade,
            origem_info: origemInfo,
            confianca: confiancaComplementada(origemDe(e)?.confianca ?? e.confianca, origemInfo),
            memoria_calculo: { ...mem, formula: it.formula, medidas: it.medidas },
          }).eq("id", e.id);
          const usados = it.usados.map((x) => porRef.get(x)?.id).filter((x): x is string => !!x && porId.has(x));
          const fs = await fontesDe(ctx, usados);
          const novas = usados.flatMap((u) => (fs.get(u) ?? []).slice(0, 2)).slice(0, 4).map((f) => ({ elemento_id: e.id, documento_id: f.documento_id, pagina: f.pagina, pagina_id: f.pagina_id, trecho: f.trecho }));
          if (novas.length) await ctx.db.from("modelo_fontes").insert(novas);
          complementados++;
        } else if (it.falta.trim()) {
          faltas.push({ pergunta: it.falta.trim().slice(0, 200), ref: e.ref, nome: e.nome });
        }
      }
      for (const e of lote) feitos.add(e.id);
    }));
  }
  const restantes = alvo.filter((e) => !feitos.has(e.id)).length;
  if (restantes > 0) return { continuar: true, feitos: [...feitos], faltas, complementados, restantes };
  const grupos = agruparPerguntas(faltas);
  for (const g of grupos.slice(0, 40)) {
    await pendencia(ctx, "complementador", {
      tipo: "pergunta",
      severidade: "media",
      titulo: g.pergunta,
      descricao: `Afeta ${g.itens.length} item(ns) sem medida:\n${g.itens.slice(0, 10).map((i) => `• ${i.ref} ${i.nome}`).join("\n")}${g.itens.length > 10 ? `\n… e mais ${g.itens.length - 10}.` : ""}\nResponda aqui e use "Recalcular com as respostas".`,
    });
  }
  return { alvo: alvo.length, complementados, perguntas: grupos.length, sem_medida: alvo.length - complementados };
}

// ---------- Quantificador com memória de cálculo (Fase 9) ----------
type Linha = { nome: string; unidade: string; etapa: string; quantidade: number; elementos: string[]; memoria: { ref: string; quantidade: number; formula: string }[] };
async function quantitativos(ctx: Ctx) {
  const els = await elementos(ctx);
  const naoIdentificados: { ref: string; nome: string; motivo: string; categoria: string; etapa: string; unidade: string }[] = [];
  const { unicos, duplicados } = separarDuplicados(els.map((e) => ({ ...e, quantidade: e.quantidade == null ? null : Number(e.quantidade), pavimento: e.pavimento_ref ?? e.pavimento ?? "", ambiente: e.ambiente_ref ?? e.ambiente ?? "" })));
  const ids = new Set(unicos.map((e) => e.id));
  if (duplicados.length) {
    await pendencia(ctx, "quantitativos", {
      tipo: "inconsistencia",
      severidade: "media",
      titulo: `${duplicados.length} item(ns) repetido(s) contado(s) uma vez só`,
      descricao: `Mesmo item, quantidade e local lidos mais de uma vez:\n${duplicados.slice(0, 15).map((d) => `• ${d.item.ref} ${d.item.nome} = ${d.original.ref}`).join("\n")}\nConfira se são realmente o mesmo item.`,
    });
  }
  const agrupar = (cat: string) => {
    const m = new Map<string, Linha>();
    for (const e of els.filter((x) => x.categoria === cat && ids.has(x.id))) {
      const mem = e.memoria_calculo as MemoriaCalculo | null;
      if (e.quantidade == null) {
        naoIdentificados.push({ ref: e.ref, nome: e.nome, motivo: mem?.formula || "Quantidade não informada no projeto", categoria: cat, etapa: e.etapa, unidade: e.unidade });
        continue;
      }
      const k = `${e.nome.toLowerCase().trim()}|${e.unidade}`;
      const l = m.get(k) ?? { nome: e.nome, unidade: e.unidade, etapa: e.etapa, quantidade: 0, elementos: [], memoria: [] };
      l.quantidade = Math.round((l.quantidade + Number(e.quantidade)) * 1000) / 1000;
      l.elementos.push(e.id);
      if (l.memoria.length < 30) l.memoria.push({ ref: e.ref, quantidade: Number(e.quantidade), formula: mem?.formula || (e.origem_info === "extraido" ? "Quantidade lida no projeto" : "") });
      m.set(k, l);
    }
    return [...m.values()];
  };
  // Material de compra: posições do mesmo aço (N1, N2, barras…) viram um item em kg; quadro resumo prevalece.
  const { agrupados, soltos } = agruparParaCompra(agrupar("material"));
  const materiais: Linha[] = [
    ...soltos,
    ...agrupados.map((g) => ({
      nome: g.nome,
      unidade: g.unidade,
      etapa: g.usados[0]?.item.etapa ?? "",
      quantidade: g.quantidade,
      elementos: g.usados.flatMap((u) => u.item.elementos),
      memoria: g.usados.flatMap((u) => u.item.memoria.map((m) => ({ ...m, formula: [m.formula, u.conversao && `${u.item.nome}: ${u.conversao}`].filter(Boolean).join(" · ") }))).slice(0, 30),
    })),
  ];
  const ignorados = agrupados.filter((g) => g.ignorados.length);
  if (ignorados.length) {
    await pendencia(ctx, "quantitativos", {
      tipo: "inconsistencia",
      severidade: "media",
      titulo: "Aço: quadro resumo usado no lugar das posições detalhadas",
      descricao: `Para não contar o mesmo aço duas vezes, valeu o total do quadro resumo e as posições abaixo ficaram de fora. Confira se o quadro cobre todas elas:\n${ignorados.map((g) => `• ${g.nome}: ${g.ignorados.map((i) => `${i.nome} (${i.quantidade} ${i.unidade})`).join("; ")}`).join("\n")}`,
    });
  }
  const servicos = agrupar("servico");
  if (naoIdentificados.length) {
    await pendencia(ctx, "quantitativos", {
      tipo: "pergunta",
      severidade: "baixa",
      titulo: `${naoIdentificados.length} item(ns) sem medida`,
      descricao: `Seguem para a obra como "a medir". As perguntas do Complementador de medidas dizem o que falta; responda e recalcule.\n\n${naoIdentificados.slice(0, 15).map((x) => `• ${x.ref} ${x.nome} — ${x.motivo}`).join("\n")}${naoIdentificados.length > 15 ? `\n… e mais ${naoIdentificados.length - 15}.` : ""}`,
    });
  }
  return { materiais, servicos, nao_identificados: naoIdentificados.slice(0, 200), elementos: els.length };
}

// ---------- Dependências entre serviços (Fase 10) ----------
const depSchema = z.object({ pares: z.array(z.object({ antes: z.string(), depois: z.string(), motivo: z.string() })) });
export type Dependencia = z.infer<typeof depSchema>["pares"][number];
async function dependencias(ctx: Ctx) {
  const q = ctx.saidas["quantitativos"] as { servicos: Linha[] } | undefined;
  const servicos = (q?.servicos ?? []).slice(0, 150);
  if (servicos.length < 2) return { pares: [] };
  const r = await gerarObjeto(
    depSchema,
    "Você é o agente de DEPENDÊNCIAS de obra. Para os serviços listados, indique quais precisam OBRIGATORIAMENTE terminar antes de outros começarem (ex.: fundação antes da estrutura; tubulação embutida antes do reboco; reboco antes da pintura; eletroduto antes da enfiação). Use exatamente os nomes recebidos. Só dependências técnicas reais, sem redundâncias transitivas. No máximo 120 pares.",
    servicos.map((s) => `${s.nome} (${s.etapa})`).join("\n"),
    { uso: ctx.uso },
  );
  const porNome = new Map(servicos.map((s) => [s.nome.toLowerCase().trim(), s]));
  const limpa = (n: string) => n.replace(/\s*\([^)]*\)\s*$/, "").toLowerCase().trim();
  const pares = (r?.pares ?? []).filter((p) => porNome.has(limpa(p.antes)) && porNome.has(limpa(p.depois)) && limpa(p.antes) !== limpa(p.depois)).slice(0, 120);
  const rels = pares.map((p) => ({ versao_id: ctx.versaoId, origem_id: porNome.get(limpa(p.antes))!.elementos[0]!, destino_id: porNome.get(limpa(p.depois))!.elementos[0]!, tipo: "depende" }));
  for (let i = 0; i < rels.length; i += 200) await ctx.db.from("modelo_relacoes").insert(rels.slice(i, i + 200));
  return { pares: pares.map((p) => ({ antes: porNome.get(limpa(p.antes))!.nome, depois: porNome.get(limpa(p.depois))!.nome, motivo: p.motivo })) };
}

// ---------- Auditores (Fase 11) ----------
async function auditorCobertura(ctx: Ctx) {
  const { data: pags } = await ctx.db.from("analise_paginas").select("status").eq("analise_id", ctx.analiseId);
  const total = pags?.length ?? 0;
  const validadas = (pags ?? []).filter((p) => p.status === "validada").length;
  const els = await elementos(ctx);
  const fontes = await fontesDe(ctx, els.map((e) => e.id));
  const docsComElemento = new Set<string>();
  for (const fs of fontes.values()) for (const f of fs) if (f.documento_id) docsComElemento.add(f.documento_id);
  const semUso = (await docs(ctx)).filter((d) => d.formato === "pdf" && ((d.consolidado as Consolidado | null)?.itens?.length ?? 0) > 0 && !docsComElemento.has(d.id));
  for (const d of semUso) await pendencia(ctx, "auditor_cobertura", { tipo: "inconsistencia", severidade: "media", titulo: `Documento sem itens no modelo: ${d.nome}`, descricao: "O documento teve itens lidos, mas nenhum chegou ao modelo da obra. Reprocesse o coordenador da disciplina ou revise a classificação." });
  const semAmbiente = els.filter((e) => e.ambiente_ref === NAO_ID).length;
  return { paginas: total, validadas, documentos_sem_uso: semUso.length, sem_ambiente: semAmbiente, completa: total > 0 && validadas === total && semUso.length === 0 };
}

const tecSchema = z.object({ alertas: z.array(z.object({ severidade: z.string(), titulo: z.string(), descricao: z.string() })) });
async function auditorTecnico(ctx: Ctx) {
  const q = ctx.saidas["quantitativos"] as { materiais: Linha[]; servicos: Linha[] } | undefined;
  const linhas = [...(q?.materiais ?? []), ...(q?.servicos ?? [])];
  if (!linhas.length) return { ignorado: true, motivo: "Sem quantitativos para auditar." };
  const { data: obra } = await ctx.db.from("obras").select("nome, tipo, area").eq("id", ctx.obraId).maybeSingle();
  const r = await gerarObjeto(
    tecSchema,
    "Você é o AUDITOR TÉCNICO de uma construtora brasileira. Compare os quantitativos com o porte da obra e aponte valores fora do esperado (ordens de grandeza incoerentes com a área), unidades erradas, materiais incompatíveis entre si ou com o serviço, e itens essenciais claramente ausentes. Seja objetivo e só aponte problemas prováveis. No máximo 15 alertas, severidade baixa, media ou alta.",
    `Obra: ${obra?.nome ?? ""} · Tipo: ${obra?.tipo ?? ""} · Área: ${obra?.area || "não informada"}\n\n${linhas.slice(0, 400).map((l) => `${l.etapa} | ${l.nome} | ${l.quantidade} ${l.unidade}`).join("\n")}`,
    { uso: ctx.uso },
  );
  for (const a of r?.alertas.slice(0, 15) ?? []) await pendencia(ctx, "auditor_tecnico", { tipo: "inconsistencia", ...a });
  return { alertas: r?.alertas.length ?? 0 };
}

async function auditorRastreabilidade(ctx: Ctx) {
  const els = await elementos(ctx);
  const fontes = await fontesDe(ctx, els.map((e) => e.id));
  const sem = els.filter((e) => !fontes.has(e.id) && !e.memoria_calculo && e.origem_info !== "usuario");
  if (sem.length) {
    await pendencia(ctx, "auditor_rastreabilidade", {
      tipo: "inconsistencia",
      severidade: sem.length > 20 ? "alta" : "media",
      titulo: `${sem.length} item(ns) sem origem rastreável`,
      descricao: `Itens sem documento de origem nem memória de cálculo:\n${sem.slice(0, 12).map((e) => `• ${e.ref} ${e.nome}`).join("\n")}${sem.length > 12 ? `\n… e mais ${sem.length - 12}.` : ""}`,
    });
  }
  return { itens: els.length, sem_origem: sem.length, rastreaveis: els.length - sem.length };
}

// ---------- Auditoria final (confiança + status) ----------
async function auditor(ctx: Ctx) {
  const els = await elementos(ctx);
  const fontes = await fontesDe(ctx, els.map((e) => e.id));
  let ajustados = 0;
  // Elementos de agentes reaproveitados já foram auditados na versão anterior, e editados à mão foram revistos
  // por uma pessoa: descontar de novo derrubaria a confiança a cada reprocessamento.
  const reaproveitados = new Set(Object.entries(ctx.saidas).filter(([, s]) => (s as { reaproveitado?: boolean } | null)?.reaproveitado).map(([a]) => a));
  for (const e of els) {
    if (e.editado_manual || e.agente === "manual" || reaproveitados.has(e.agente)) continue;
    let c = e.confianca;
    if (!fontes.has(e.id) && !e.memoria_calculo) c -= 20;
    if (!e.unidade && e.quantidade != null) c -= 10;
    // Itens do decompositor já descontam a inferência na origem; sem medida não é baixa confiança.
    if (e.origem_info === "inferido" && e.agente !== "decompositor") c -= 10;
    if (e.ambiente_ref === NAO_ID) c -= 5;
    c = Math.max(0, c);
    if (c !== e.confianca) {
      ajustados++;
      e.confianca = c;
      await ctx.db.from("modelo_elementos").update({ confianca: c }).eq("id", e.id);
    }
  }
  const media = els.length ? Math.round(els.reduce((s, e) => s + e.confianca, 0) / els.length) : 0;
  if (!els.length) await pendencia(ctx, "auditor", { tipo: "inconsistencia", severidade: "alta", titulo: "Nenhum item identificado", descricao: "Os documentos não geraram itens. Verifique se os PDFs foram enviados nas disciplinas corretas." });
  const cob = ctx.saidas["auditor_cobertura"] as { paginas: number; validadas: number; completa: boolean } | undefined;
  const ras = ctx.saidas["auditor_rastreabilidade"] as { sem_origem: number } | undefined;
  const { count: graves } = await ctx.db.from("analise_pendencias").select("id", { count: "exact", head: true }).eq("versao_id", ctx.versaoId).eq("severidade", "alta").eq("resolvida", false);
  const completa = !!cob?.completa && (ras?.sem_origem ?? 0) === 0 && (graves ?? 0) === 0;
  const resumo = `${completa ? "Análise completa" : "Análise concluída com pendências"} · cobertura ${cob?.validadas ?? 0}/${cob?.paginas ?? 0} páginas validadas · ${ras?.sem_origem ?? 0} item(ns) sem origem${graves ? ` · ${graves} pendência(s) grave(s)` : ""}`;
  await ctx.db.from("analise_versoes").update({ confianca: media, resumo }).eq("id", ctx.versaoId);
  return { ajustados, confianca: media, completa };
}

// ---------- Comparador de revisões (Fase 12) ----------
type ElDiff = { chave: string; ref: string; nome: string; disciplina: string; etapa: string; antes?: string; depois?: string };
async function comparador(ctx: Ctx) {
  const { data: v } = await ctx.db.from("analise_versoes").select("numero").eq("id", ctx.versaoId).single();
  if (!v || v.numero <= 1) return { ignorado: true, motivo: "Primeira versão: não há revisão anterior para comparar." };
  const { data: ant } = await ctx.db.from("analise_versoes").select("id, numero").eq("analise_id", ctx.analiseId).lt("numero", v.numero).order("numero", { ascending: false }).limit(1).maybeSingle();
  if (!ant) return { ignorado: true, motivo: "Versão anterior não encontrada." };
  const { data: velhos } = await ctx.db.from("modelo_elementos").select("*").eq("versao_id", ant.id).neq("agente", "decompositor");
  const novos = (await elementos(ctx)).filter((e) => e.agente !== "decompositor");
  const chave = (e: { disciplina: string; ref: string; nome: string }) => `${e.disciplina}|${(e.ref || e.nome).toLowerCase().trim()}`;
  const desc = (e: { nome: string; quantidade: number | null; unidade: string; atributos: unknown }) => `${e.nome} · ${e.quantidade ?? "-"} ${e.unidade} · ${atrTexto(e.atributos)}`;
  const mapV = new Map((velhos ?? []).map((e) => [chave(e), e]));
  const mapN = new Map(novos.map((e) => [chave(e), e]));
  const base = (e: (typeof novos)[number], k: string): ElDiff => ({ chave: k, ref: e.ref, nome: e.nome, disciplina: e.disciplina, etapa: e.etapa });
  const adicionados: ElDiff[] = [];
  const removidos: ElDiff[] = [];
  const alterados: ElDiff[] = [];
  for (const [k, e] of mapN) {
    const o = mapV.get(k);
    if (!o) adicionados.push(base(e, k));
    else if (desc(o) !== desc(e)) alterados.push({ ...base(e, k), antes: desc(o), depois: desc(e) });
  }
  for (const [k, e] of mapV) if (!mapN.has(k)) removidos.push(base(e, k));

  const q = ctx.saidas["quantitativos"] as { materiais: Linha[]; servicos: Linha[] } | undefined;
  const { data: tq } = await ctx.db.from("agente_tarefas").select("saida").eq("versao_id", ant.id).eq("agente", "quantitativos").maybeSingle();
  const qa = (tq?.saida ?? {}) as { materiais?: Linha[]; servicos?: Linha[] };
  const difQ = (novosL: Linha[] = [], velhosL: Linha[] = []) => {
    const k = (l: Linha) => `${l.nome.toLowerCase().trim()}|${l.unidade}`;
    const mv = new Map(velhosL.map((l) => [k(l), l]));
    const mn = new Map(novosL.map((l) => [k(l), l]));
    const out: { nome: string; unidade: string; etapa: string; antes: number; depois: number }[] = [];
    for (const [key, l] of mn) {
      const a = mv.get(key)?.quantidade ?? 0;
      if (Math.abs(a - l.quantidade) > 1e-6) out.push({ nome: l.nome, unidade: l.unidade, etapa: l.etapa, antes: a, depois: l.quantidade });
    }
    for (const [key, l] of mv) if (!mn.has(key)) out.push({ nome: l.nome, unidade: l.unidade, etapa: l.etapa, antes: l.quantidade, depois: 0 });
    return out.slice(0, 200);
  };
  const materiais = difQ(q?.materiais, qa.materiais);
  const servicos = difQ(q?.servicos, qa.servicos);
  const etapas = [...new Set([...adicionados, ...removidos, ...alterados].map((e) => e.etapa).concat(materiais.map((m) => m.etapa), servicos.map((s) => s.etapa)).filter(Boolean))];
  const diff = { versao_base: ant.numero, versao_nova: v.numero, adicionados: adicionados.slice(0, 300), removidos: removidos.slice(0, 300), alterados: alterados.slice(0, 300) };
  const impactos = { etapas, materiais, servicos };
  await ctx.db.from("analise_comparacoes").delete().eq("versao_nova_id", ctx.versaoId);
  await ctx.db.from("analise_comparacoes").insert({ analise_id: ctx.analiseId, versao_base_id: ant.id, versao_nova_id: ctx.versaoId, diff: JSON.parse(JSON.stringify(diff)), impactos: JSON.parse(JSON.stringify(impactos)) });
  return { adicionados: adicionados.length, removidos: removidos.length, alterados: alterados.length, etapas: etapas.length };
}

// ---------- Planejamento ----------
const planoSchema = z.object({
  etapas: z.array(z.object({ nome: z.string(), duracao_dias: z.number(), servicos: z.array(z.object({ nome: z.string(), duracao_dias: z.number(), quantidade: z.string() })) })),
});
export type Plano = z.infer<typeof planoSchema>;
function linhasPlano(ctx: Ctx, els: { etapa: string; nome: string; quantidade: number | null; unidade: string }[]) {
  const q = ctx.saidas["quantitativos"] as { servicos?: Linha[]; nao_identificados?: { nome: string; categoria: string; etapa: string; unidade: string }[] } | undefined;
  if (q?.servicos?.length || q?.nao_identificados?.length) {
    const medidos = (q.servicos ?? []).map((s) => `${s.etapa || "?"} | ${s.nome} | ${s.quantidade} ${s.unidade}`);
    const vistos = new Set((q.servicos ?? []).map((s) => s.nome.toLowerCase().trim()));
    const aMedir = (q.nao_identificados ?? []).filter((x) => x.categoria === "servico" && !vistos.has(x.nome.toLowerCase().trim()) && vistos.add(x.nome.toLowerCase().trim()))
      .map((x) => `${x.etapa || "?"} | ${x.nome} | a medir ${x.unidade}`);
    return [...medidos, ...aMedir].slice(0, 300);
  }
  return els.slice(0, 300).map((e) => `${e.etapa || "?"} | ${e.nome} | ${e.quantidade ?? "-"} ${e.unidade}`);
}
async function planejamento(ctx: Ctx) {
  const els = (await elementos(ctx)).filter((e) => e.categoria !== "material");
  if (!els.length) return { etapas: [] };
  const r = await gerarObjeto(
    planoSchema,
    "Você é o agente de planejamento de obras. Organize os serviços em etapas na ordem lógica de execução de uma obra brasileira, considerando as disciplinas reais enviadas e RESPEITANDO as dependências obrigatórias informadas (o serviço 'antes' deve estar em etapa anterior ou antes na mesma etapa). Estime durações realistas em dias úteis a partir das quantidades (são estimativas). quantidade: texto curto com quantidade e unidade (\"a medir\" quando a medida ainda não foi definida — inclua o serviço mesmo assim e estime a duração pelo porte). No máximo 15 etapas e 12 serviços por etapa.",
    `SERVIÇOS (etapa | nome | quantidade):\n${linhasPlano(ctx, els).join("\n")}\n\nDEPENDÊNCIAS OBRIGATÓRIAS:\n${((ctx.saidas["dependencias"] as { pares?: Dependencia[] } | undefined)?.pares ?? []).map((p) => `${p.antes} -> ${p.depois}`).join("\n") || "(nenhuma)"}`,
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
  return { perda: PERDA, materiais: (q?.materiais ?? []).map((m) => ({ ...m, quantidade_prevista: quantidadeComPerdaPrevista(m.quantidade, m.unidade, PERDA) })) };
}

export async function executarAgente(agente: AgenteId, ctx: Ctx): Promise<unknown> {
  switch (agente) {
    case "triagem": return triagem(ctx);
    case "leitura": return leitura(ctx);
    case "consolidacao": return consolidacao(ctx);
    case "integrador": return integrador(ctx);
    case "decompositor": return decompositor(ctx);
    case "complementador": return complementador(ctx);
    case "quantitativos": return quantitativos(ctx);
    case "dependencias": return dependencias(ctx);
    case "auditor_cobertura": return auditorCobertura(ctx);
    case "auditor_tecnico": return auditorTecnico(ctx);
    case "auditor_rastreabilidade": return auditorRastreabilidade(ctx);
    case "comparador": return comparador(ctx);
    case "compatibilizacao": return compatibilizacao(ctx);
    case "auditor": return auditor(ctx);
    case "planejamento": return planejamento(ctx);
    case "cronograma": return cronograma(ctx);
    case "compras": return compras(ctx);
    case "previsao_materiais": return previsaoMateriais(ctx);
    default: return coordenador(ctx, agente);
  }
}

