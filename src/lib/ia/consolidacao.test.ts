import { describe, expect, it } from "vitest";
import { consolidarPaginaUnica } from "./consolidacao";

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
