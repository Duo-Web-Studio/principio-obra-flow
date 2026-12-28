import { createOpenAI } from "@ai-sdk/openai";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import type { z } from "zod";

// Modelo mais avançado — usado por todos os agentes de leitura e interpretação.
// Ids da API da OpenAI (sem o prefixo "openai/" que o gateway da Lovable usava); sobrescreva por env.
const MODELO_AVANCADO_PADRAO = "gpt-6-astra";
/** Modelo mais barato para etapas mecânicas (triagem, leitura e revisão de página). */
const MODELO_RAPIDO_PADRAO = "gpt-6-luna";

export type Uso = { tokens: number };

/** Chamada estruturada direto à API da OpenAI (Responses API). Retorna null em falha de formato. */
export async function gerarObjeto<T>(
  schema: z.ZodType<T>,
  system: string,
  prompt: string,
  opts?: { imagemUrl?: string | undefined; imagemUrls?: string[]; uso?: Uso; esforco?: "low" | "medium"; rapido?: boolean; maxTokens?: number },
): Promise<T | null> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new Error("OPENAI_API_KEY não configurada");
  const provider = createOpenAI({ apiKey });
  const modelo = opts?.rapido
    ? process.env["OPENAI_MODELO_RAPIDO"] || MODELO_RAPIDO_PADRAO
    : process.env["OPENAI_MODELO_AVANCADO"] || MODELO_AVANCADO_PADRAO;
  const common = {
    model: provider.responses(modelo),
    system,
    output: Output.object({ schema }),
    ...(opts?.maxTokens ? { maxOutputTokens: opts.maxTokens } : {}),
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: opts?.esforco ?? "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  } as const;
  // Resposta completa de uma vez (sem streaming): evita remontar o JSON parcial a cada pedaço,
  // o que estourava o limite de CPU do servidor em pranchas densas.
  try {
    const imagens = [...(opts?.imagemUrl ? [opts.imagemUrl] : []), ...(opts?.imagemUrls ?? [])];
    const result = imagens.length
      ? await generateText({
          ...common,
          messages: [{ role: "user", content: [{ type: "text", text: prompt }, ...imagens.map((u) => ({ type: "image" as const, image: new URL(u) }))] }],
        })
      : await generateText({ ...common, prompt });
    if (opts?.uso) opts.uso.tokens += result.usage.totalTokens ?? 0;
    return result.output as T;
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error) && error.text) {
      try {
        return schema.parse(JSON.parse(error.text));
      } catch {
        return null;
      }
    }
    throw error;
  }
}
