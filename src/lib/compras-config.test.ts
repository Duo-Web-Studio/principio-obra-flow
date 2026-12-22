import { describe, expect, it } from "vitest";
import { parseValorBR, valorParaCampo } from "./compras-config";

describe("parseValorBR", () => {
  it("lê o padrão brasileiro e números simples", () => {
    expect(parseValorBR("1.250,50")).toBe(1250.5);
    expect(parseValorBR("1250,5")).toBe(1250.5);
    expect(parseValorBR("1250.5")).toBe(1250.5);
    expect(parseValorBR("54256.7")).toBe(54256.7);
    expect(parseValorBR("1.250")).toBe(1250);
    expect(parseValorBR("R$ 12.500")).toBe(12500);
    expect(parseValorBR("7,56")).toBe(7.56);
    expect(parseValorBR("")).toBeNaN();
    expect(parseValorBR("abc")).toBeNaN();
  });
  it("o valor sugerido no campo volta ao mesmo número", () => {
    expect(parseValorBR(valorParaCampo(54256.7))).toBe(54256.7);
  });
});
