import { describe, expect, it } from "vitest";
import { separarDuplicados } from "./duplicados";
const b = { pavimento: "Térreo", ambiente: "Sala", unidade: "m³" };
describe("separarDuplicados", () => {
  it("mesmo item lido duas vezes conta uma vez", () => {
    const r = separarDuplicados([{ ...b, id: "1", ref: "A", nome: "Laje", quantidade: 4.8 }, { ...b, id: "2", ref: "B", nome: "laje ", quantidade: 4.8 }]);
    expect(r.unicos).toHaveLength(1);
    expect(r.duplicados).toHaveLength(1);
  });
  it("quantidades diferentes são mantidas", () => {
    const r = separarDuplicados([{ ...b, id: "1", ref: "A", nome: "Laje", quantidade: 4.8 }, { ...b, id: "2", ref: "B", nome: "Laje", quantidade: 2 }]);
    expect(r.unicos).toHaveLength(2);
  });
});
