import { describe, expect, it } from "vitest";
import { quantidadeComPerdaPrevista } from "./perdas";

describe("quantidadeComPerdaPrevista", () => {
  it("itens contados não ficam fracionados", () => expect(quantidadeComPerdaPrevista(2, "un", 0.05)).toBe(2));
  it("materiais medidos recebem a perda", () => expect(quantidadeComPerdaPrevista(45, "m", 0.05)).toBe(47.25));
});
