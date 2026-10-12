import { describe, expect, it } from "vitest";
import { decidirDisciplina, unirAssuntos } from "./classificacao";

describe("decidirDisciplina", () => {
  it("arquivo sem disciplina recebe a disciplina identificada pelo conteúdo", () => {
    expect(decidirDisciplina("nao_classificado", "estrutural", 90)).toEqual({ disciplina: "estrutural", divergente: false, pendente_revisao: false });
  });
  it("arquivo sem disciplina com baixa certeza fica pendente de revisão", () => {
    expect(decidirDisciplina("nao_classificado", "estrutural", 40)).toMatchObject({ disciplina: "nao_classificado", pendente_revisao: true });
  });
  it("divergência com a escolha do usuário não move o arquivo, só sinaliza", () => {
    expect(decidirDisciplina("eletrico", "hidraulico", 92)).toEqual({ disciplina: "eletrico", divergente: true, pendente_revisao: true });
  });
  it("conteúdo coerente com a escolha do usuário não gera pendência", () => {
    expect(decidirDisciplina("hidraulico", "hidraulico", 85)).toEqual({ disciplina: "hidraulico", divergente: false, pendente_revisao: false });
  });
});

describe("unirAssuntos", () => {
  it("vários assuntos no mesmo arquivo, sem duplicar", () => {
    expect(unirAssuntos(["Fundações", "Pilares"], ["fundacoes", "Vigas", "Lajes"])).toEqual(["Fundações", "Pilares", "Vigas", "Lajes"]);
  });
});
