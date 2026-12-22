import { describe, expect, it } from "vitest";
import { agruparPerguntas, confiancaComplementada, textoRespostas } from "./complementacao";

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
