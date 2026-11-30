import { describe, expect, it, vi } from "vitest";
import { tratarProcessar } from "./processar.server";

const SEGREDO = "a".repeat(32) + "-segredo-de-teste";
const ANTERIOR = "b".repeat(32) + "-segredo-anterior";
const URL_ROTA = "http://localhost/api/public/ia/processar";

function pedido(authorization?: string) {
  return new Request(URL_ROTA, { method: "POST", headers: authorization ? { authorization } : {} });
}

function filaFalsa() {
  return vi.fn(async () => ({ ok: true as const, analises: 0, passos: 0 }));
}

describe("rota /api/public/ia/processar", () => {
  it("recusa pedido sem token e não executa a fila", async () => {
    const fila = filaFalsa();
    const r = await tratarProcessar(pedido(), { IA_PROCESSAR_SECRET: SEGREDO }, fila);
    expect(r.status).toBe(401);
    expect(fila).not.toHaveBeenCalled();
  });

  it("recusa token errado (qualquer Bearer não basta)", async () => {
    const fila = filaFalsa();
    const r = await tratarProcessar(
      pedido("Bearer qualquer-coisa"),
      { IA_PROCESSAR_SECRET: SEGREDO },
      fila,
    );
    expect(r.status).toBe(401);
    expect(fila).not.toHaveBeenCalled();
  });

  it("recusa esquema diferente de Bearer, mesmo com o segredo certo", async () => {
    const fila = filaFalsa();
    const r = await tratarProcessar(
      pedido(`Basic ${SEGREDO}`),
      { IA_PROCESSAR_SECRET: SEGREDO },
      fila,
    );
    expect(r.status).toBe(401);
    expect(fila).not.toHaveBeenCalled();
  });

  it("falha fechada quando o segredo não está configurado no servidor", async () => {
    const fila = filaFalsa();
    const r = await tratarProcessar(pedido("Bearer "), {}, fila);
    expect(r.status).toBe(500);
    const r2 = await tratarProcessar(pedido("Bearer undefined"), {}, fila);
    expect(r2.status).toBe(500);
    expect(fila).not.toHaveBeenCalled();
  });

  it("falha fechada quando o segredo configurado é curto demais", async () => {
    const fila = filaFalsa();
    const r = await tratarProcessar(pedido("Bearer curto"), { IA_PROCESSAR_SECRET: "curto" }, fila);
    expect(r.status).toBe(500);
    expect(fila).not.toHaveBeenCalled();
  });

  it("aceita o token válido e executa a fila uma vez", async () => {
    const fila = filaFalsa();
    const r = await tratarProcessar(
      pedido(`Bearer ${SEGREDO}`),
      { IA_PROCESSAR_SECRET: SEGREDO },
      fila,
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, analises: 0, passos: 0 });
    expect(fila).toHaveBeenCalledTimes(1);
  });

  it("aceita o segredo anterior durante a troca e recusa ambos quando errados", async () => {
    const env = { IA_PROCESSAR_SECRET: SEGREDO, IA_PROCESSAR_SECRET_PREVIOUS: ANTERIOR };
    const fila = filaFalsa();
    expect((await tratarProcessar(pedido(`Bearer ${ANTERIOR}`), env, fila)).status).toBe(200);
    expect((await tratarProcessar(pedido(`Bearer ${SEGREDO}x`), env, fila)).status).toBe(401);
    expect(fila).toHaveBeenCalledTimes(1);
  });
});
