/**
 * Converte o texto de atributos devolvido pela IA ("chave: valor; chave: valor") em objeto.
 * Trechos sem "chave:" (ex.: "madeira maciça, 90x210") não são descartados: vão para `descricao`,
 * para que material, medidas e especificações cheguem ao decompositor.
 */
export function parseAtributos(s: string): Record<string, string> {
  const o: Record<string, string> = {};
  const soltos: string[] = [];
  for (const par of s.split(";")) {
    const t = par.trim().replace(/\.$/, "");
    if (!t) continue;
    const i = t.indexOf(":");
    const k = i > 0 ? t.slice(0, i).trim() : "";
    const v = i > 0 ? t.slice(i + 1).trim() : "";
    if (k && v && k.length <= 40) o[k] = v;
    else soltos.push(t);
  }
  if (soltos.length) o["descricao"] = [o["descricao"], ...soltos].filter(Boolean).join("; ");
  return o;
}
