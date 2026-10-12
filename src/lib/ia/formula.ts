// Avaliador seguro de fórmulas da memória de cálculo: só números, + − × ÷ e parênteses.
// Aceita vírgula decimal ("3,5"), "x"/"×"/"*" para multiplicar e "÷"/"/" para dividir.
// Texto descritivo antes de "=" é ignorado ("área = 12 × 3"). Retorna null se não for uma conta válida.
export function avaliarFormula(entrada: string): number | null {
  if (!entrada) return null;
  let s = entrada.includes("=") ? entrada.slice(entrada.lastIndexOf("=") + 1) : entrada;
  s = s.replace(/(\d)\.(?=\d{3}(\D|$))/g, "$1").replace(/,/g, ".").replace(/[×xX*]/g, "*").replace(/[÷/]/g, "/").replace(/[−–]/g, "-").replace(/\s+/g, "");
  if (!s || /[^0-9.+\-*/()]/.test(s)) return null;
  let i = 0;
  const peek = () => s[i];
  const num = (): number => {
    if (peek() === "(") { i++; const v = expr(); if (peek() !== ")") throw 0; i++; return v; }
    if (peek() === "-") { i++; return -num(); }
    if (peek() === "+") { i++; return num(); }
    const m = /^\d+(\.\d+)?|^\.\d+/.exec(s.slice(i));
    if (!m) throw 0;
    i += m[0].length;
    return Number(m[0]);
  };
  const termo = (): number => {
    let v = num();
    while (peek() === "*" || peek() === "/") {
      const op = s[i++];
      const d = num();
      if (op === "/" && d === 0) throw 0;
      v = op === "*" ? v * d : v / d;
    }
    return v;
  };
  const expr = (): number => {
    let v = termo();
    while (peek() === "+" || peek() === "-") v = s[i++] === "+" ? v + termo() : v - termo();
    return v;
  };
  try {
    const v = expr();
    if (i !== s.length || !Number.isFinite(v)) return null;
    return Math.round(v * 1000) / 1000;
  } catch {
    return null;
  }
}

/** Aplica a perda (%) sobre o resultado da fórmula. */
export function quantidadeComPerda(base: number | null, perda: number) {
  if (base == null) return null;
  return Math.round(base * (1 + (Number(perda) || 0) / 100) * 1000) / 1000;
}
