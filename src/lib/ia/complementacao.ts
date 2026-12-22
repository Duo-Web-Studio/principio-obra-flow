// Regras puras do agente complementador (itens sem medida → busca no projeto, cálculo ou pergunta ao usuário).

/** Chave para juntar perguntas iguais escritas de jeitos levemente diferentes. */
export const chavePergunta = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Agrupa as faltas por pergunta: uma pendência por dado que falta, com todos os itens que dependem dele. */
export function agruparPerguntas(faltas: { pergunta: string; ref: string; nome: string }[]) {
  const grupos = new Map<string, { pergunta: string; itens: { ref: string; nome: string }[] }>();
  for (const f of faltas) {
    const p = f.pergunta.trim();
    if (!p) continue;
    const k = chavePergunta(p);
    const g = grupos.get(k) ?? { pergunta: p, itens: [] };
    if (!g.itens.some((i) => i.ref === f.ref)) g.itens.push({ ref: f.ref, nome: f.nome });
    grupos.set(k, g);
  }
  return [...grupos.values()].sort((a, b) => b.itens.length - a.itens.length);
}

/** Confiança de um item complementado: parte da confiança do elemento de origem. Medida dada pelo usuário não perde pontos. */
export function confiancaComplementada(origem: number, origemInfo: string) {
  const desconto = origemInfo === "usuario" ? 0 : origemInfo === "extraido" ? 3 : 8;
  return Math.max(0, Math.min(100, Math.round(origem - desconto)));
}

/** Respostas do usuário às perguntas do complementador, no formato entregue à IA. */
export function textoRespostas(pendencias: { titulo: string; resposta: string | null }[]) {
  return pendencias
    .filter((p) => p.resposta?.trim() && p.resposta.trim() !== "Marcada como resolvida")
    .map((p) => `- ${p.titulo} → ${p.resposta!.trim()}`)
    .join("\n");
}

/** Lotes por prancha: itens da mesma página vão juntos (a IA recebe a imagem dessa página). Itens sem página formam lotes só de texto. */
export function lotesPorPagina<T>(itens: T[], paginaDe: (i: T) => string | null, tamanho: number, max: number) {
  const grupos = new Map<string, T[]>();
  for (const i of itens) {
    const k = paginaDe(i) ?? "";
    grupos.set(k, [...(grupos.get(k) ?? []), i]);
  }
  const out: { pagina: string | null; itens: T[] }[] = [];
  for (const [k, g] of grupos) for (let j = 0; j < g.length; j += tamanho) out.push({ pagina: k || null, itens: g.slice(j, j + tamanho) });
  return out.slice(0, Math.max(0, max));
}

/** Contexto do modelo para um lote: primeiro os elementos da mesma prancha, depois os demais, até o limite de caracteres. */
export function contextoModelo<T>(els: T[], linha: (e: T) => string, daPagina: (e: T) => boolean, limite: number) {
  const ordenados = [...els.filter(daPagina), ...els.filter((e) => !daPagina(e))];
  let s = "";
  let omitidos = 0;
  for (const e of ordenados) {
    const l = `${linha(e)}\n`;
    if (s.length + l.length > limite) {
      omitidos++;
      continue;
    }
    s += l;
  }
  return omitidos ? `${s}(… ${omitidos} elemento(s) omitido(s) por tamanho)\n` : s;
}
