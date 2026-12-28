import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { extrairPaginasPdf, type RecorteExtraido } from "./pdf-text";
import { caminhoRecortes, type Recorte } from "./recortes";

export type Analise = Tables<"analises"> & { obras: { nome: string } | null };
export type Versao = Tables<"analise_versoes">;
export type Documento = Omit<Tables<"analise_documentos">, "texto">;
export type Tarefa = Tables<"agente_tarefas">;
export type Fonte = Tables<"modelo_fontes">;
export type Elemento = Tables<"modelo_elementos"> & { modelo_fontes: Fonte[] };
export type Pendencia = Tables<"analise_pendencias">;

function ok<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}

export const analisesQuery = queryOptions({
  queryKey: ["ia", "analises"],
  queryFn: async () => ok(await supabase.from("analises").select("*, obras(nome)").order("created_at", { ascending: false })) as Analise[],
});

export const analiseQuery = (id: string) =>
  queryOptions({
    queryKey: ["ia", "analise", id],
    queryFn: async () => {
      const analise = ok(await supabase.from("analises").select("*, obras(nome)").eq("id", id).single()) as Analise;
      const versoes = ok(await supabase.from("analise_versoes").select("*").eq("analise_id", id).order("numero", { ascending: false }));
      const documentos = ok(
        await supabase.from("analise_documentos").select("id, analise_id, nome, caminho, formato, disciplina, tipo, paginas, pdf_equivalente_id, created_at, tipo_documento_id, consolidado, tokens, nome_exibicao, descricao, perfil, substituido_por").eq("analise_id", id).is("substituido_por", null).order("nome"),
      );
      return { analise, versoes, documentos };
    },
  });

export const versaoQuery = (versaoId: string) =>
  queryOptions({
    queryKey: ["ia", "versao", versaoId],
    queryFn: async () => {
      const tarefas = ok(await supabase.from("agente_tarefas").select("*").eq("versao_id", versaoId));
      const elementos = ok(await supabase.from("modelo_elementos").select("*, modelo_fontes(*)").eq("versao_id", versaoId).order("etapa").order("nome")) as Elemento[];
      const pendencias = ok(await supabase.from("analise_pendencias").select("*").eq("versao_id", versaoId).order("created_at"));
      const relacoes = ok(await supabase.from("modelo_relacoes").select("*").eq("versao_id", versaoId));
      return { tarefas, elementos, pendencias, relacoes };
    },
  });

export type Pagina = Omit<Tables<"analise_paginas">, "texto" | "extracao"> & { itens: number };
export type DisciplinaConfig = Tables<"disciplinas_config"> & { tipos_documento_config: Tables<"tipos_documento_config">[] };

export const configDocumentalQuery = queryOptions({
  queryKey: ["ia", "config-documental"],
  queryFn: async () => {
    const d = ok(await supabase.from("disciplinas_config").select("*, tipos_documento_config(*)").eq("ativo", true).order("ordem")) as DisciplinaConfig[];
    return d.map((x) => ({ ...x, tipos_documento_config: [...x.tipos_documento_config].sort((a, b) => a.ordem - b.ordem) }));
  },
  staleTime: 5 * 60_000,
});

export const paginasQuery = (analiseId: string) =>
  queryOptions({
    queryKey: ["ia", "paginas", analiseId],
    queryFn: async () => {
      const rows = ok(
        await supabase.from("analise_paginas").select("id, analise_id, documento_id, numero, imagem_path, status, tentativas, revisoes, erro, tokens, iniciado_em, created_at, extracao").eq("analise_id", analiseId).order("numero"),
      );
      return rows.map(({ extracao, ...r }) => ({ ...r, itens: Array.isArray((extracao as { itens?: unknown[] })?.itens) ? (extracao as { itens: unknown[] }).itens.length : 0 })) as Pagina[];
    },
  });

const baseNome = (n: string) => n.replace(/\.[^.]+$/, "").toLowerCase();


/** Envia os recortes ampliados de uma prancha grande e o índice (posição + texto de cada recorte). */
async function enviarRecortes(imagemPath: string, recortes: RecorteExtraido[]) {
  if (!recortes.length) return;
  const base = imagemPath.replace(/\.jpg$/, "");
  const indice: Recorte[] = [];
  for (const [i, r] of recortes.entries()) {
    const path = `${base}-r${i + 1}.jpg`;
    const up = await supabase.storage.from("projetos").upload(path, r.blob, { contentType: "image/jpeg", upsert: true });
    if (!up.error) indice.push({ path, x: r.x, y: r.y, w: r.w, h: r.h, texto: r.texto });
  }
  if (indice.length) {
    await supabase.storage.from("projetos").upload(caminhoRecortes(imagemPath), new Blob([JSON.stringify(indice)], { type: "application/json" }), { contentType: "application/json", upsert: true });
  }
}

/**
 * Gera os recortes ampliados das pranchas de uma análise já enviada, a partir dos PDFs guardados
 * (páginas que já têm recortes são puladas). Roda no navegador.
 */
export async function gerarRecortesAnalise(analiseId: string, onProgresso?: (msg: string) => void) {
  const docs = ok(await supabase.from("analise_documentos").select("id, nome, caminho").eq("analise_id", analiseId).is("substituido_por", null));
  let gerados = 0;
  for (const d of docs) {
    const pags = ok(await supabase.from("analise_paginas").select("numero, imagem_path").eq("documento_id", d.id));
    const pendentes: { numero: number; imagem_path: string }[] = [];
    for (const p of pags) {
      if (!p.imagem_path) continue;
      const pasta = p.imagem_path.slice(0, p.imagem_path.lastIndexOf("/"));
      const nome = caminhoRecortes(p.imagem_path).slice(pasta.length + 1);
      const { data } = await supabase.storage.from("projetos").list(pasta, { search: nome });
      if (!data?.some((o) => o.name === nome)) pendentes.push({ numero: p.numero, imagem_path: p.imagem_path });
    }
    if (!pendentes.length || !d.caminho) continue;
    onProgresso?.(`Baixando ${d.nome}…`);
    const { data: pdf, error } = await supabase.storage.from("projetos").download(d.caminho);
    if (error || !pdf) continue;
    const paginas = await extrairPaginasPdf(pdf, (n, t) => onProgresso?.(`Ampliando ${d.nome} — página ${n}/${t}`), { soRecortes: true });
    for (const p of pendentes) {
      const r = paginas.find((x) => x.numero === p.numero)?.recortes ?? [];
      if (r.length) {
        await enviarRecortes(p.imagem_path, r);
        gerados++;
      }
    }
  }
  return { paginas: gerados };
}

export type ArquivoEnvio = { file: File; disciplina: string; nomeExibicao?: string; descricao?: string };

/** Envia um PDF e registra cada página (texto + imagem). A leitura é somente por PDF. */
async function enviarDocumento(analiseId: string, a: ArquivoEnvio, pdfIds: Map<string, string>, onProgresso?: (msg: string) => void) {
  const { file, disciplina } = a;
  if (!/\.pdf$/i.test(file.name)) throw new Error(`Apenas PDF: ${file.name}`);
  const formato = "pdf";
  onProgresso?.(`Enviando ${file.name}…`);
  const caminho = `${analiseId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
  ok(await supabase.storage.from("projetos").upload(caminho, file));
  let paginas: Awaited<ReturnType<typeof extrairPaginasPdf>> = [];
  try {
    paginas = await extrairPaginasPdf(file, (n, t) => onProgresso?.(`Indexando ${file.name} — página ${n}/${t}`));
  } catch {
    paginas = [];
  }
  const doc = ok(
    await supabase
      .from("analise_documentos")
      .insert({
        analise_id: analiseId, nome: file.name, caminho, formato, disciplina, tipo: "",
        nome_exibicao: a.nomeExibicao?.trim() || null, descricao: a.descricao?.trim() || null,
        texto: "", paginas: paginas.length,
      })
      .select("id")
      .single(),
  );
  pdfIds.set(baseNome(file.name), doc.id);
  const linhas = [];
  for (const p of paginas) {
    let imagem_path: string | null = null;
    if (p.imagem) {
      onProgresso?.(`Enviando imagem de ${file.name} — página ${p.numero}/${paginas.length}`);
      const path = `${analiseId}/paginas/${doc.id}-${p.numero}.jpg`;
      const up = await supabase.storage.from("projetos").upload(path, p.imagem, { contentType: "image/jpeg", upsert: true });
      if (!up.error) imagem_path = path;
      if (!up.error && p.recortes.length) {
        onProgresso?.(`Enviando recortes ampliados de ${file.name} — página ${p.numero}/${paginas.length}`);
        await enviarRecortes(path, p.recortes);
      }
    }
    linhas.push({ analise_id: analiseId, documento_id: doc.id, numero: p.numero, texto: p.texto, imagem_path });
  }
  for (let i = 0; i < linhas.length; i += 50) ok(await supabase.from("analise_paginas").insert(linhas.slice(i, i + 50)));
}

const pdfsPrimeiro = (arquivos: ArquivoEnvio[]) => arquivos.filter((a) => /\.pdf$/i.test(a.file.name));

/** Cria a análise e envia os arquivos. Nenhum arquivo substitui outro. */
export async function criarAnalise(obraId: string, nome: string, arquivos: ArquivoEnvio[], onProgresso?: (msg: string) => void) {
  const analise = ok(await supabase.from("analises").insert({ obra_id: obraId, nome }).select("id").single());
  const pdfIds = new Map<string, string>();
  for (const a of pdfsPrimeiro(arquivos)) await enviarDocumento(analise.id, a, pdfIds, onProgresso);
  return analise.id;
}

/** Adiciona arquivos a uma análise existente; os documentos já lidos são preservados. */
export async function adicionarDocumentos(analiseId: string, arquivos: ArquivoEnvio[], onProgresso?: (msg: string) => void) {
  const existentes = ok(await supabase.from("analise_documentos").select("id, nome").eq("analise_id", analiseId).eq("formato", "pdf"));
  const pdfIds = new Map(existentes.map((d) => [baseNome(d.nome), d.id]));
  for (const a of pdfsPrimeiro(arquivos)) await enviarDocumento(analiseId, a, pdfIds, onProgresso);
}

/** Renomeia a identificação exibida, muda descrição ou disciplina. O arquivo original e suas páginas lidas são mantidos. */
export async function atualizarDocumento(d: Documento, patch: { nome_exibicao?: string | null; descricao?: string | null; disciplina?: string }) {
  const perfil = patch.disciplina && patch.disciplina !== d.disciplina
    ? { ...((d.perfil ?? {}) as Record<string, Json>), pendente_revisao: false, divergente: false, revisado_usuario: true }
    : undefined;
  ok(await supabase.from("analise_documentos").update({ ...patch, ...(perfil ? { perfil } : {}) }).eq("id", d.id));
}

export async function urlDocumento(caminho: string) {
  const { data, error } = await supabase.storage.from("projetos").createSignedUrl(caminho, 600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

export type EdicaoElemento = {
  nome: string; quantidade: number | null; unidade: string; etapa: string; pavimento: string; ambiente: string;
  disciplina: string; observacao: string; memoria_calculo?: { formula: string; medidas: string; descontos: string; perda: number; origem_ref?: string } | null;
};
const CAMPOS_HIST = ["nome", "quantidade", "unidade", "etapa", "pavimento", "ambiente", "disciplina", "observacao", "memoria_calculo", "status_revisao", "removido_revisao"] as const;
const instantaneo = (el: Partial<Elemento>) => Object.fromEntries(CAMPOS_HIST.filter((k) => k in el).map((k) => [k, el[k as keyof Elemento] ?? null]));
const autorAtual = async () => (await supabase.auth.getUser()).data.user?.email ?? "Equipe";

async function registrarRevisao(elementoId: string, acao: string, antes: Record<string, unknown> | null, depois: Record<string, unknown>, observacao = "") {
  ok(await supabase.from("analise_revisoes").insert({ elemento_id: elementoId, acao, antes: antes as never, depois: depois as never, observacao, autor: await autorAtual() }));
}

export async function revisarElemento(el: Elemento, acao: "aprovado" | "rejeitado" | "corrigido", patch?: Partial<EdicaoElemento>) {
  const depois = { status_revisao: acao, ...(patch ?? {}), ...(acao === "corrigido" ? { confianca: 100, editado_manual: true } : {}) };
  ok(await supabase.from("modelo_elementos").update(depois as never).eq("id", el.id));
  await registrarRevisao(el.id, acao, instantaneo(el), depois);
}

/** Exclui da análise (marca como removido na revisão; nada é apagado). */
export async function removerElemento(el: Elemento, motivo: string) {
  const depois = { removido_revisao: true, status_revisao: "rejeitado", editado_manual: true };
  ok(await supabase.from("modelo_elementos").update(depois).eq("id", el.id));
  await registrarRevisao(el.id, "removido", instantaneo(el), depois, motivo);
}
export async function restaurarElemento(el: Elemento) {
  const depois = { removido_revisao: false, status_revisao: "corrigido" };
  ok(await supabase.from("modelo_elementos").update(depois).eq("id", el.id));
  await registrarRevisao(el.id, "restaurado", instantaneo(el), depois);
}

/** Item que a IA não encontrou, adicionado pela equipe. */
export async function criarElemento(versaoId: string, categoria: string, dados: EdicaoElemento) {
  const ref = `manual:${crypto.randomUUID().slice(0, 8)}`;
  const novo = ok(
    await supabase.from("modelo_elementos").insert({
      versao_id: versaoId, agente: "manual", categoria, tipo: "", nome: dados.nome, disciplina: dados.disciplina, pavimento: dados.pavimento, ambiente: dados.ambiente,
      etapa: dados.etapa, quantidade: dados.quantidade, unidade: dados.unidade, observacao: dados.observacao, memoria_calculo: (dados.memoria_calculo ?? null) as never,
      atributos: {}, confianca: 100, status_revisao: "corrigido", origem_info: "usuario", ref, editado_manual: true,
    }).select("id").single(),
  );
  await registrarRevisao(novo.id, "adicionado", null, { ...dados });
}

export const historicoElementoQuery = (elementoId: string) => ({
  queryKey: ["ia", "historico", elementoId],
  queryFn: async () => ok(await supabase.from("analise_revisoes").select("*").eq("elemento_id", elementoId).order("created_at", { ascending: false })),
});

export async function aprovarConfiaveis(versaoId: string, limite: number) {
  ok(await supabase.from("modelo_elementos").update({ status_revisao: "aprovado" }).eq("versao_id", versaoId).eq("status_revisao", "pendente").gte("confianca", limite));
}

export async function responderPendencia(id: string, resposta: string) {
  ok(await supabase.from("analise_pendencias").update({ resposta, resolvida: true }).eq("id", id));
}
export async function editarPendencia(id: string, patch: { resposta?: string | null; resolvida?: boolean }) {
  ok(await supabase.from("analise_pendencias").update(patch).eq("id", id));
}

/** Recoloca a etapa na fila e tira a versão do estado "erro" (senão o orquestrador não a executa). */
export async function tentarNovamente(tarefaId: string) {
  const t = ok(await supabase.from("agente_tarefas").update({ status: "pendente", erro: null, tentativas: 0, lease_ate: null }).eq("id", tarefaId).select("versao_id").single());
  const v = ok(await supabase.from("analise_versoes").update({ status: "processando" }).eq("id", t.versao_id).eq("status", "erro").select("analise_id"));
  if (v[0]) ok(await supabase.from("analises").update({ status: "processando" }).eq("id", v[0].analise_id).eq("status", "erro"));
}

type CronoEtapa = { nome: string; inicio: string; fim: string; servicos: { nome: string; inicio: string; fim: string; quantidade: string }[] };
type MaterialPrevisto = { nome: string; unidade: string; etapa: string; quantidade_prevista: number; elementos: string[] };

/** Envia o resultado aprovado para a obra. Idempotente: substitui o que veio desta mesma análise. */
export async function enviarParaObra(analiseId: string, obraId: string, crono: CronoEtapa[], materiais: MaterialPrevisto[]) {
  ok(await supabase.from("etapas").delete().eq("obra_id", obraId).eq("origem_analise_id", analiseId));
  ok(await supabase.from("obra_materiais_previstos").delete().eq("obra_id", obraId).eq("origem_analise_id", analiseId));
  const { count } = await supabase.from("etapas").select("id", { count: "exact", head: true }).eq("obra_id", obraId);
  let ordem = count ?? 0;
  for (const e of crono) {
    const etapa = ok(await supabase.from("etapas").insert({ obra_id: obraId, nome: e.nome, ordem: ordem++, inicio: e.inicio, fim: e.fim, origem_analise_id: analiseId }).select("id").single());
    if (e.servicos.length) {
      ok(
        await supabase.from("servicos").insert(
          e.servicos.map((s, i) => ({ etapa_id: etapa.id, nome: s.nome, inicio: s.inicio, fim: s.fim, quantidade: s.quantidade, ordem: i, origem_analise_id: analiseId })),
        ),
      );
    }
  }
  if (materiais.length) {
    ok(
      await supabase.from("obra_materiais_previstos").insert(
        materiais.map((m) => ({ obra_id: obraId, origem_analise_id: analiseId, origem_elemento_id: m.elementos[0] ?? null, material: m.nome, unidade: m.unidade, quantidade: m.quantidade_prevista, etapa: m.etapa })),
      ),
    );
  }
  ok(await supabase.from("analises").update({ status: "enviada", enviada_obra_em: new Date().toISOString() }).eq("id", analiseId));
}

export type Comparacao = Tables<"analise_comparacoes">;
export const comparacaoQuery = (versaoId: string) =>
  queryOptions({
    queryKey: ["ia", "comparacao", versaoId],
    queryFn: async () => ok(await supabase.from("analise_comparacoes").select("*").eq("versao_nova_id", versaoId).maybeSingle()) as Comparacao | null,
  });

/** Substitui um PDF por uma nova revisão: envia o arquivo, refaz o inventário de páginas desse documento. O arquivo anterior permanece guardado. */
export async function enviarRevisaoDocumento(analiseId: string, documentoId: string, file: File, onProgresso?: (msg: string) => void) {
  const caminho = `${analiseId}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
  onProgresso?.(`Enviando ${file.name}…`);
  ok(await supabase.storage.from("projetos").upload(caminho, file));
  const paginas = await extrairPaginasPdf(file, (n, t) => onProgresso?.(`Indexando página ${n}/${t}`));
  ok(await supabase.from("analise_paginas").delete().eq("documento_id", documentoId));
  ok(await supabase.from("analise_documentos").update({ nome: file.name, caminho, paginas: paginas.length, consolidado: null }).eq("id", documentoId));
  const linhas = [];
  for (const p of paginas) {
    let imagem_path: string | null = null;
    if (p.imagem) {
      onProgresso?.(`Enviando imagem — página ${p.numero}/${paginas.length}`);
      const path = `${analiseId}/paginas/${documentoId}-${Date.now()}-${p.numero}.jpg`;
      const up = await supabase.storage.from("projetos").upload(path, p.imagem, { contentType: "image/jpeg", upsert: true });
      if (!up.error) imagem_path = path;
      if (!up.error && p.recortes.length) {
        onProgresso?.(`Enviando recortes ampliados — página ${p.numero}/${paginas.length}`);
        await enviarRecortes(path, p.recortes);
      }
    }
    linhas.push({ analise_id: analiseId, documento_id: documentoId, numero: p.numero, texto: p.texto, imagem_path });
  }
  for (let i = 0; i < linhas.length; i += 50) ok(await supabase.from("analise_paginas").insert(linhas.slice(i, i + 50)));
}
