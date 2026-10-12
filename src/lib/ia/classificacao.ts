// Regras de classificação por conteúdo: a disciplina escolhida no envio é só ponto de partida.
export type PerfilDocumento = {
  disciplina_predominante: string;
  finalidade: string;
  assuntos: string[];
  disciplinas_secundarias: string[];
  confianca: number;
  pendente_revisao: boolean;
  divergente: boolean;
  revisado_usuario?: boolean;
};

export const NAO_CLASSIFICADO = "nao_classificado";
export const CONFIANCA_MINIMA = 70;

/** Decide a disciplina final de um documento a partir da escolha do usuário e do que a IA identificou no conteúdo. */
export function decidirDisciplina(usuario: string, detectada: string, confianca: number) {
  const segura = confianca >= CONFIANCA_MINIMA && detectada !== NAO_CLASSIFICADO;
  if (usuario === NAO_CLASSIFICADO) {
    return { disciplina: segura ? detectada : NAO_CLASSIFICADO, divergente: false, pendente_revisao: !segura };
  }
  // Nunca move sozinho um arquivo que o usuário colocou numa disciplina: só sinaliza.
  const divergente = segura && detectada !== usuario;
  return { disciplina: usuario, divergente, pendente_revisao: divergente || confianca < CONFIANCA_MINIMA };
}

/** Une assuntos/disciplinas encontrados nas páginas, sem duplicar (comparação sem acento/maiúsculas). */
export function unirAssuntos(...listas: string[][]) {
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const vistos = new Map<string, string>();
  for (const l of listas) for (const s of l) if (s?.trim() && !vistos.has(norm(s))) vistos.set(norm(s), s.trim());
  return [...vistos.values()];
}
