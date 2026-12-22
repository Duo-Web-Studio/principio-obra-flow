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
