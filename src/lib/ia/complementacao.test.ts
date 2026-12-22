import { describe, expect, it } from "vitest";
import { agruparPerguntas, confiancaComplementada, contextoModelo, lotesPorPagina, textoRespostas } from "./complementacao";

describe("agruparPerguntas", () => {
  it("junta a mesma pergunta escrita de formas parecidas e ordena pelo número de itens", () => {
    const g = agruparPerguntas([
      { pergunta: "Qual a espessura do contrapiso?", ref: "A>1", nome: "Argamassa de contrapiso" },
      { pergunta: "Informe o pé-direito", ref: "B>1", nome: "Pintura" },
      { pergunta: "qual a espessura do contrapiso", ref: "A>2", nome: "Execução de contrapiso" },
      { pergunta: "Qual a espessura do contrapiso?", ref: "A>1", nome: "Argamassa de contrapiso" },
    ]);
    expect(g).toHaveLength(2);
    expect(g[0]).toEqual({ pergunta: "Qual a espessura do contrapiso?", itens: [{ ref: "A>1", nome: "Argamassa de contrapiso" }, { ref: "A>2", nome: "Execução de contrapiso" }] });
  });

  it("ignora perguntas vazias", () => expect(agruparPerguntas([{ pergunta: " ", ref: "x", nome: "y" }])).toEqual([]));
});

describe("confiancaComplementada", () => {
  it("medida do usuário mantém a confiança; derivada perde pouco", () => {
    expect(confiancaComplementada(90, "usuario")).toBe(90);
    expect(confiancaComplementada(90, "extraido")).toBe(87);
    expect(confiancaComplementada(90, "derivado")).toBe(82);
    expect(confiancaComplementada(5, "derivado")).toBe(0);
  });
});

describe("textoRespostas", () => {
  it("usa só respostas reais (não o 'marcada como resolvida')", () => {
    expect(textoRespostas([
      { titulo: "Qual o pé-direito?", resposta: " 2,80 m " },
      { titulo: "Espessura do contrapiso?", resposta: "Marcada como resolvida" },
      { titulo: "Detalhe D-04?", resposta: null },
    ])).toBe("- Qual o pé-direito? → 2,80 m");
  });
});

describe("lotesPorPagina", () => {
  const itens = [
    { id: "a", p: "p1" },
    { id: "b", p: "p2" },
    { id: "c", p: "p1" },
    { id: "d", p: null },
    { id: "e", p: "p1" },
  ];
  it("junta itens da mesma prancha e respeita o tamanho do lote", () => {
    const l = lotesPorPagina(itens, (i) => i.p, 2, 10);
    expect(l.map((x) => [x.pagina, x.itens.map((i) => i.id).join("")])).toEqual([
      ["p1", "ac"],
      ["p1", "e"],
      ["p2", "b"],
      [null, "d"],
    ]);
  });
  it("limita o número de lotes por passo", () => {
    expect(lotesPorPagina(itens, (i) => i.p, 2, 2)).toHaveLength(2);
  });
});

describe("contextoModelo", () => {
  const els = [
    { ref: "A", pg: false },
    { ref: "B", pg: true },
    { ref: "C", pg: false },
  ];
  it("põe primeiro os elementos da mesma prancha", () => {
    expect(contextoModelo(els, (e) => e.ref, (e) => e.pg, 100)).toBe("B\nA\nC\n");
  });
  it("corta no limite e avisa quantos ficaram de fora", () => {
    expect(contextoModelo(els, (e) => e.ref, (e) => e.pg, 4)).toBe("B\nA\n(… 1 elemento(s) omitido(s) por tamanho)\n");
  });
});
