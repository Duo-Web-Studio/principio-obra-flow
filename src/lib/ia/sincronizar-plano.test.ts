import { describe, expect, it } from "vitest";
import { parseQuantidade, planejarSincronizacao, refDe, materiaisNaoEditados } from "./sincronizar-plano";

const crono = [{ nome: "Alvenaria", inicio: "2026-11-01", fim: "2026-11-20", servicos: [{ nome: "Reboco interno", inicio: "2026-11-05", fim: "2026-11-15", quantidade: "312,4 m²" }] }];
const etapa = { id: "e1", nome: "Alvenaria", origem_ref: refDe("Alvenaria") };

describe("planejarSincronizacao", () => {
  it("preserva datas e progresso de serviço editado na obra, atualizando só a quantidade", () => {
    const p = planejarSincronizacao(crono, [etapa], [{ id: "s1", etapa_id: "e1", nome: "Reboco interno", origem_ref: refDe("Alvenaria", "Reboco interno"), progresso: 40, editado_manual: true, quantidade: "300 m²" }]);
    expect(p.servicosAtualizar[0]!.patch).toEqual({ quantidade: "312,4 m²", removido_revisao: false });
  });

  it("marca como removido na revisão um serviço com progresso que sumiu", () => {
    const p = planejarSincronizacao([], [etapa], [{ id: "s1", etapa_id: "e1", nome: "Chapisco", origem_ref: null, progresso: 10, editado_manual: false, quantidade: "" }]);
    expect(p.servicosMarcarRemovido).toEqual(["s1"]);
    expect(p.servicosRemover).toEqual([]);
    expect(p.etapasRemover).toEqual([]);
  });

  it("apaga serviço sem progresso que sumiu e a etapa vazia", () => {
    const p = planejarSincronizacao([], [etapa], [{ id: "s1", etapa_id: "e1", nome: "Chapisco", origem_ref: null, progresso: 0, editado_manual: false, quantidade: "" }]);
    expect(p.servicosRemover).toEqual(["s1"]);
    expect(p.etapasRemover).toEqual(["e1"]);
  });

  it("é idempotente: segunda execução não cria nada", () => {
    const p = planejarSincronizacao(crono, [etapa], [{ id: "s1", etapa_id: "e1", nome: "Reboco interno", origem_ref: refDe("Alvenaria", "Reboco interno"), progresso: 0, editado_manual: false, quantidade: "312,4 m²" }]);
    expect(p.etapasCriar).toHaveLength(0);
    expect(p.servicosCriar).toHaveLength(0);
    expect(p.resumo.alterados).toBe(0);
  });

  it("lê quantidade em formato brasileiro", () => {
    expect(parseQuantidade("1.312,4 m²")).toEqual({ num: 1312.4, unidade: "m²" });
  });
});

describe("materiaisNaoEditados", () => {
  it("não recria material da análise que alguém já ajustou à mão", () => {
    const mats = [
      { nome: "Concreto", unidade: "m³", etapa: "Fundação" },
      { nome: "Aço CA-50", unidade: "kg", etapa: "Fundação" },
    ];
    const r = materiaisNaoEditados(mats, [refDe("Fundação", "Concreto", "m³"), null]);
    expect(r.map((m) => m.nome)).toEqual(["Aço CA-50"]);
  });
});
