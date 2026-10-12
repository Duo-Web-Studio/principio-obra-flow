import { describe, expect, it } from "vitest";
import { avaliarFormula, quantidadeComPerda } from "./formula";

describe("avaliarFormula", () => {
  it("conta com vírgula decimal e ×", () => expect(avaliarFormula("12 × 3,5")).toBe(42));
  it("respeita precedência e parênteses", () => expect(avaliarFormula("(2 + 3) x 4 − 6 ÷ 2")).toBe(17));
  it("ignora o texto antes do =", () => expect(avaliarFormula("área parede = 4,2 * 2,8")).toBe(11.76));
  it("rejeita texto e código", () => {
    expect(avaliarFormula("alert(1)")).toBeNull();
    expect(avaliarFormula("Quantidade lida no projeto")).toBeNull();
  });
  it("rejeita divisão por zero", () => expect(avaliarFormula("5 / 0")).toBeNull());
});

describe("quantidadeComPerda", () => {
  it("aplica 10% de perda", () => expect(quantidadeComPerda(42, 10)).toBe(46.2));
});
