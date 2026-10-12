import { describe, expect, it } from "vitest";
import { planejarMateriais } from "./estoque";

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

  it("atendido quando o estoque cobre o previsto", () => {
    const [l] = planejarMateriais([{ material: "Brita", unidade: "m³", quantidade: 5, etapa: "", comprar_ate: "2026-10-13" }], [{ material: "Brita", unidade: "m³", tipo: "entrada", quantidade: 8 }], hoje);
    expect(l!.comprar).toBe(0);
    expect(l!.status).toBe("Atendido");
  });
});
