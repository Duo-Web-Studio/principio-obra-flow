import { describe, expect, it } from "vitest";
import { parseAtributos } from "./atributos";

describe("parseAtributos", () => {
  it("lê pares chave: valor", () => {
    expect(parseAtributos("material: concreto armado; fck: 25 MPa")).toEqual({ material: "concreto armado", fck: "25 MPa" });
  });

  it("não descarta texto sem chave (material e medidas soltos)", () => {
    expect(parseAtributos("madeira maciça, 90x210")).toEqual({ descricao: "madeira maciça, 90x210" });
    expect(parseAtributos("Largura: 1,50 m; duas folhas; material: alumínio e vidro 4 mm.")).toEqual({
      Largura: "1,50 m",
      material: "alumínio e vidro 4 mm",
      descricao: "duas folhas",
    });
  });

  it("mantém valores com dois-pontos e ignora vazios", () => {
    expect(parseAtributos("escala: 1:50; ;")).toEqual({ escala: "1:50" });
    expect(parseAtributos("")).toEqual({});
  });
});
