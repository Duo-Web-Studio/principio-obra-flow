/** Itens contados (un, pç, cj...) não recebem perda fracionada: arredonda para cima a quantidade inteira. */
export function quantidadeComPerdaPrevista(q: number, unidade: string, perda: number) {
  if (/^(un|und|unid|unidade|p[çc]|pe[çc]a|cj|conj|jg|vb)\.?s?$/i.test(unidade.trim())) return Math.ceil(q);
  return Math.round(q * (1 + perda) * 100) / 100;
}
