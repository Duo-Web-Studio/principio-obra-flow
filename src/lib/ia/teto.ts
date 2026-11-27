/** Limite de tokens por versão de análise: 40 mil por página, mínimo de 250 mil. */
export function tetoTokens(paginas: number) {
  return Math.max(250_000, paginas * 40_000);
}
export function excedeuTeto(gasto: number, paginas: number) {
  return gasto >= tetoTokens(paginas);
}
