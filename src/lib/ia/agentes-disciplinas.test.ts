import { describe, expect, it } from "vitest";
import { agentesAfetadosPorDisciplinas } from "./agentes";

describe("agentesAfetadosPorDisciplinas", () => {
  const s = agentesAfetadosPorDisciplinas(["hidraulico"]);
  it("refaz só o coordenador da disciplina recebida", () => {
    expect(s.has("hidraulico")).toBe(true);
    expect(s.has("arquitetonico")).toBe(false);
    expect(s.has("estrutural")).toBe(false);
  });
  it("não refaz leitura nem triagem já é refeita só para os novos", () => expect(s.has("triagem")).toBe(true));
  it("refaz as etapas finais", () => expect(s.has("quantitativos")).toBe(true));
});
