import { describe, expect, it } from "vitest";
import { planejarMateriais, resumoConsumo } from "./estoque";

const hoje = "2026-10-12";

describe("planejarMateriais", () => {
  it("comprar = previsto - consumido - estoque", () => {
    const [l] = planejarMateriais(
      [{ material: "Cimento", unidade: "sc", quantidade: 100, etapa: "Fundação", comprar_ate: "2026-11-30" }],
      [{ material: "cimento", unidade: "SC", tipo: "entrada", quantidade: 50 }, { material: "Cimento", unidade: "sc", tipo: "saida", quantidade: 20 }],
      hoje,
    );
    expect(l!.estoque).toBe(30);
    expect(l!.consumido).toBe(20);
    expect(l!.comprar).toBe(50);
    expect(l!.status).toBe("Comprar");
  });

  it("crítico quando falta comprar e a necessidade é em até 7 dias", () => {
    const [l] = planejarMateriais([{ material: "Areia", unidade: "m³", quantidade: 10, etapa: "", comprar_ate: "2026-10-19" }], [], hoje);
    expect(l!.diasParaNecessidade).toBe(7);
    expect(l!.status).toBe("Crítico");
  });

  it("descarte sai do estoque mas não atende a necessidade", () => {
    const [l] = planejarMateriais(
      [{ material: "Concreto", unidade: "m³", quantidade: 10, etapa: "", comprar_ate: null }],
      [
        { material: "Concreto", unidade: "m³", tipo: "entrada", quantidade: 10 },
        { material: "Concreto", unidade: "m³", tipo: "saida", quantidade: 8 },
        { material: "Concreto", unidade: "m³", tipo: "descarte", quantidade: 1.5 },
      ],
      hoje,
    );
    expect(l!.consumido).toBe(8);
    expect(l!.descartado).toBe(1.5);
    expect(l!.estoque).toBe(0.5);
    expect(l!.comprar).toBe(1.5); // faltam 2 para os 10 previstos, 0,5 ainda em estoque
  });

  it("atendido quando o estoque cobre o previsto", () => {
    const [l] = planejarMateriais([{ material: "Brita", unidade: "m³", quantidade: 5, etapa: "", comprar_ate: "2026-10-13" }], [{ material: "Brita", unidade: "m³", tipo: "entrada", quantidade: 8 }], hoje);
    expect(l!.comprar).toBe(0);
    expect(l!.status).toBe("Atendido");
  });
});

describe("resumoConsumo", () => {
  it("soma utilizado e descartado por material e compara ao previsto", () => {
    const r = resumoConsumo(
      [{ material: "Concreto", unidade: "m³", quantidade: 10 }],
      [
        { material: "concreto", unidade: "M³", tipo: "saida", quantidade: 9 },
        { material: "Concreto", unidade: "m³", tipo: "descarte", quantidade: 1 },
        { material: "Arame", unidade: "kg", tipo: "saida", quantidade: 2 },
        { material: "Concreto", unidade: "m³", tipo: "entrada", quantidade: 50 },
      ],
    );
    const c = r.find((l) => l.material === "Concreto")!;
    expect(c).toMatchObject({ previsto: 10, utilizado: 9, descartado: 1, total: 10, perdaPct: 10, saldoPrevisto: 1 });
    const a = r.find((l) => l.material === "Arame")!;
    expect(a).toMatchObject({ previsto: 0, utilizado: 2, descartado: 0, perdaPct: 0, saldoPrevisto: -2 });
  });
});
