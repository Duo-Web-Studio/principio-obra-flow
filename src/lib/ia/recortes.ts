// Recortes ampliados de pranchas grandes. A imagem inteira da página fica pequena demais para ler cotas de detalhes
// e cortes (A0 a 1600 px ≈ 1,3 px/mm); cada recorte é renderizado em alta resolução e leva o texto que contém,
// para a IA receber só os recortes onde aparecem os códigos que procura.

/** Lado (pt) a partir do qual a página ganha recortes: maior que A3 (1191 pt). */
export const LADO_MIN_RECORTE = 1300;
/** Escala de renderização dos recortes (px por pt) e tamanho de cada recorte. */
export const ESCALA_RECORTE = 2;
export const TAM_RECORTE = 1536;
const SOBREPOSICAO = 160;

export type Recorte = { path: string; x: number; y: number; w: number; h: number; texto: string };

/** Caminho do índice de recortes de uma página, derivado do caminho da imagem da página. */
export const caminhoRecortes = (imagemPath: string) => `${imagemPath.replace(/\.jpg$/, "")}-recortes.json`;

/** Grade de recortes (em px na escala dos recortes) com sobreposição, cobrindo a página inteira. */
export function gradeRecortes(largura: number, altura: number, tam = TAM_RECORTE, sobre = SOBREPOSICAO) {
  const passos = (total: number) => {
    if (total <= tam) return [0];
    const n = Math.ceil((total - sobre) / (tam - sobre));
    const passo = (total - tam) / (n - 1);
    return Array.from({ length: n }, (_, i) => Math.round(i * passo));
  };
  return passos(altura).flatMap((y) => passos(largura).map((x) => ({ x, y, w: Math.min(tam, largura), h: Math.min(tam, altura) })));
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Escolhe os recortes que mais contêm os códigos procurados (palavra inteira: "S1" não casa com "S12").
 * Retorna até `max` recortes, do que cobre mais códigos para o que cobre menos.
 */
export function recortesPara(recortes: Recorte[], codigos: string[], max = 4) {
  const cods = [...new Set(codigos.map((c) => c.trim()).filter((c) => c.length >= 2))];
  if (!cods.length) return [];
  const res = cods.map((c) => new RegExp(`(^|[^\\p{L}\\p{N}])${escapar(c)}(?![\\p{L}\\p{N}])`, "iu"));
  const pontuados = recortes
    .map((r) => ({ r, achados: res.map((re, i) => (re.test(r.texto) ? cods[i]! : null)).filter((x): x is string => !!x) }))
    .filter((p) => p.achados.length);
  const escolhidos: Recorte[] = [];
  const cobertos = new Set<string>();
  // Guloso: a cada passo, o recorte que acrescenta mais códigos ainda não cobertos.
  while (escolhidos.length < max) {
    let melhor: (typeof pontuados)[number] | undefined;
    let ganho = 0;
    for (const p of pontuados) {
      if (escolhidos.includes(p.r)) continue;
      const g = p.achados.filter((a) => !cobertos.has(a)).length;
      if (g > ganho) [melhor, ganho] = [p, g];
    }
    if (!melhor) break;
    escolhidos.push(melhor.r);
    for (const a of melhor.achados) cobertos.add(a);
  }
  return escolhidos;
}

/** Códigos de projeto num texto de referência: "S28/S29" → S28, S29; "S35–S38" → S35, S38; "V204>1" → V204. */
export function codigosDe(ref: string) {
  return [...new Set((ref.split(">")[0] ?? "").split(/[\s/,;–—-]+/).map((s) => s.trim()).filter((s) => /^[A-Za-z]{1,4}\d{1,4}[A-Za-z]?$/.test(s)))];
}
