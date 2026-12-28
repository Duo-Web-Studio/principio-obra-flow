import { describe, expect, it } from "vitest";
import { agruparParaCompra, materialDeCompra } from "./material-compra";

describe("materialDeCompra", () => {
  it("converte metros de aço em kg pela massa nominal da bitola", () => {
    expect(materialDeCompra("Aço 50A Ø10 mm — barras N1", "m", 10)).toMatchObject({ nome: "Aço CA-50 Ø10 mm", unidade: "kg", quantidade: 6.17, conversao: "10 m × 0,617 kg/m", resumo: false });
  });
  it("reconhece bitola decimal e classe CA-60", () => {
    expect(materialDeCompra("Aço 50A Ø12,5 mm — N2", "m", 100)?.quantidade).toBe(96.3);
    expect(materialDeCompra("Aço CA-60 Ø5 mm estribos", "m", 100)?.nome).toBe("Aço CA-60 Ø5 mm");
  });
  it("kgf de quadro de aço é massa em kg e marca o total de resumo", () => {
    expect(materialDeCompra("Aço 50A Ø16 mm — total do quadro", "kgf", 252)).toMatchObject({ unidade: "kg", quantidade: 252, resumo: true });
  });
  it("não mexe no que não reconhece", () => {
    expect(materialDeCompra("Concreto fck 30 MPa", "m³", 3)).toBeNull();
    expect(materialDeCompra("Aço 50A — total de referência", "kg", 1412)).toBeNull();
    expect(materialDeCompra("Aço 50A Ø11 mm", "m", 10)).toBeNull();
    expect(materialDeCompra("Aço 50A Ø10 mm", "un", 4)).toBeNull();
  });
});

describe("agruparParaCompra", () => {
  it("junta as posições do mesmo aço num item em kg", () => {
    const { agrupados, soltos } = agruparParaCompra([
      { nome: "Aço 50A Ø10 mm — barras N1", unidade: "m", quantidade: 10 },
      { nome: "Aço 50A Ø10 mm — N2", unidade: "m", quantidade: 20 },
      { nome: "Areia média", unidade: "m³", quantidade: 2 },
    ]);
    expect(agrupados).toHaveLength(1);
    expect(agrupados[0]).toMatchObject({ nome: "Aço CA-50 Ø10 mm", unidade: "kg", quantidade: 18.51, ignorados: [] });
    expect(soltos.map((s) => s.nome)).toEqual(["Areia média"]);
  });
  it("com quadro resumo, conta só o resumo e lista as posições deixadas de fora", () => {
    const { agrupados } = agruparParaCompra([
      { nome: "Aço 50A Ø12,5 mm — soma dos resumos", unidade: "m", quantidade: 1000 },
      { nome: "Aço 50A Ø12,5 mm — N1", unidade: "m", quantidade: 293.85 },
    ]);
    expect(agrupados[0]?.quantidade).toBe(963);
    expect(agrupados[0]?.ignorados.map((i) => i.nome)).toEqual(["Aço 50A Ø12,5 mm — N1"]);
  });
});
