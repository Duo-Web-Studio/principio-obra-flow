import { describe, expect, it } from "vitest";
import { codigosDe, gradeRecortes, recortesPara, type Recorte } from "./recortes";

describe("gradeRecortes", () => {
  it("página pequena vira um recorte só", () => {
    expect(gradeRecortes(1000, 800)).toEqual([{ x: 0, y: 0, w: 1000, h: 800 }]);
  });
  it("cobre a página inteira com sobreposição e sem passar da borda", () => {
    const g = gradeRecortes(6740, 4768, 1536, 160);
    const xs = [...new Set(g.map((r) => r.x))];
    const ys = [...new Set(g.map((r) => r.y))];
    expect(xs[0]).toBe(0);
    expect(xs.at(-1)! + 1536).toBe(6740);
    expect(ys.at(-1)! + 1536).toBe(4768);
    for (let i = 1; i < xs.length; i++) expect(xs[i - 1]! + 1536).toBeGreaterThanOrEqual(xs[i]! + 160);
    expect(g).toHaveLength(xs.length * ys.length);
  });
});

describe("recortesPara", () => {
  const r = (path: string, texto: string): Recorte => ({ path, x: 0, y: 0, w: 1, h: 1, texto });
  const recs = [r("a", "SAPATA S1 corte A-A 20 40"), r("b", "S12 S23 detalhe"), r("c", "S23 quadro de aço"), r("d", "notas gerais")];
  it("casa o código como palavra inteira e cobre todos com poucos recortes", () => {
    expect(recortesPara(recs, ["S1", "S23", "S12"]).map((x) => x.path)).toEqual(["b", "a"]);
  });
  it("sem códigos ou sem achados, nada", () => {
    expect(recortesPara(recs, [])).toEqual([]);
    expect(recortesPara(recs, ["P9"])).toEqual([]);
  });
  it("respeita o máximo", () => {
    expect(recortesPara(recs, ["S1", "S12"], 1)).toHaveLength(1);
  });
});

describe("codigosDe", () => {
  it("separa códigos de refs compostas", () => {
    expect(codigosDe("S28/S29>7")).toEqual(["S28", "S29"]);
    expect(codigosDe("S35–S38>1")).toEqual(["S35", "S38"]);
    expect(codigosDe("V204>2")).toEqual(["V204"]);
    expect(codigosDe("07/XX>1")).toEqual([]);
  });
});
