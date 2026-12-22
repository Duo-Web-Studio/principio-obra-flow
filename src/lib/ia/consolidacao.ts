// Consolidação sem IA para PDF de uma página só: a leitura validada já é o documento inteiro.

type ItemLido = {
  ref: string; categoria: string; tipo: string; subtipo: string; nome: string; pavimento: string; ambiente: string;
  quantidade: number | null; unidade: string; atributos: string; origem_info: string; trecho: string;
};

const chave = (i: ItemLido) => [i.ref, i.nome, i.ambiente, i.quantidade ?? "", i.unidade].map((x) => String(x).trim().toLowerCase()).join("|");

/** Itens da página com `paginas: [numero]`, sem repetições idênticas; referência é "localizada" quando algum item da página tem aquele código. */
export function consolidarPaginaUnica(numero: number, itens: ItemLido[], referencias: string[]) {
  const vistos = new Set<string>();
  const unicos = itens.filter((i) => {
    const k = chave(i);
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  const codigos = unicos.map((i) => i.ref.trim()).filter((r) => r.length >= 2);
  return {
    itens: unicos.map((i) => ({ ...i, paginas: [numero] })),
    referencias: [...new Set(referencias.map((r) => r.trim()).filter(Boolean))].map((r) => ({
      ref: r,
      localizado: codigos.some((c) => r.toLowerCase().includes(c.toLowerCase())),
      descricao: r,
    })),
  };
}
