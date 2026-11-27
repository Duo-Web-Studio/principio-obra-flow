import { describe, expect, it } from "vitest";
import { excedeuTeto, tetoTokens } from "./teto";

describe("teto de tokens", () => {
  it("projetos pequenos têm mínimo de 250 mil", () => expect(tetoTokens(6)).toBe(250_000));
  it("projetos grandes: 40 mil por página", () => expect(tetoTokens(20)).toBe(800_000));
  it("pausa ao atingir o teto", () => expect(excedeuTeto(250_000, 6)).toBe(true));
  it("continua abaixo do teto", () => expect(excedeuTeto(249_999, 6)).toBe(false));
});
