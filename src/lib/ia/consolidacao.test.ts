import { describe, expect, it } from "vitest";
import { agruparEmLotes, consolidarPaginaUnica } from "./consolidacao";

const item = (ref: string, nome: string, quantidade: number | null = 1) => ({
  ref, categoria: "elemento", tipo: "esquadria", subtipo: "", nome, pavimento: "Térreo", ambiente: "Sala",
  quantidade, unidade: "un", atributos: "material: madeira", origem_info: "extraido", trecho: nome,
});

describe("consolidarPaginaUnica", () => {
  it("mantém todos os itens, com a página de origem", () => {
    const r = consolidarPaginaUnica(3, [item("P1", "Porta P1"), item("J1", "Janela J1")], []);
    expect(r.itens).toHaveLength(2);
    expect(r.itens[0]).toMatchObject({ ref: "P1", atributos: "material: madeira", paginas: [3] });
  });

  it("remove só repetições idênticas", () => {
    const r = consolidarPaginaUnica(1, [item("P1", "Porta P1"), item("P1", "Porta P1"), item("P1", "Porta P1", 2)], []);
    expect(r.itens.map((i) => i.quantidade)).toEqual([1, 2]);
  });

  it("marca referência localizada quando o código está na página", () => {
    const r = consolidarPaginaUnica(1, [item("D-04", "Detalhe D-04")], ["Ver detalhe D-04", "ver HID-03", "ver HID-03"]);
    expect(r.referencias).toEqual([
      { ref: "Ver detalhe D-04", localizado: true, descricao: "Ver detalhe D-04" },
      { ref: "ver HID-03", localizado: false, descricao: "ver HID-03" },
    ]);
  });
});

describe("agruparEmLotes", () => {
  it("respeita o tamanho máximo e mantém a ordem", () => {
    expect(agruparEmLotes([30, 20, 40, 10, 50], (x) => x, 60)).toEqual([[30, 20], [40, 10], [50]]);
  });
  it("item maior que o máximo fica sozinho", () => {
    expect(agruparEmLotes([100, 5, 5], (x) => x, 60)).toEqual([[100], [5, 5]]);
  });
  it("lista vazia não gera lotes", () => expect(agruparEmLotes([], () => 1, 10)).toEqual([]));
});
