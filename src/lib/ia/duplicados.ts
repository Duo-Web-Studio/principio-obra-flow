/** Itens iguais (mesmo nome, unidade, quantidade e local) lidos em páginas/agentes diferentes contam uma vez só. */
export type ItemQtd = { id: string; ref: string; nome: string; unidade: string; quantidade: number | null; pavimento: string; ambiente: string };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export function separarDuplicados<T extends ItemQtd>(itens: T[]) {
  const vistos = new Map<string, T>();
  const unicos: T[] = [];
  const duplicados: { item: T; original: T }[] = [];
  for (const it of itens) {
    if (it.quantidade == null) { unicos.push(it); continue; }
    const k = [norm(it.nome), norm(it.unidade), it.quantidade, norm(it.pavimento), norm(it.ambiente)].join("|");
    const o = vistos.get(k);
    if (o && o.ref !== it.ref) duplicados.push({ item: it, original: o });
    else { vistos.set(k, it); unicos.push(it); }
  }
  return { unicos, duplicados };
}
