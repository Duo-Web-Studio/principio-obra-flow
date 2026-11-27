import { createOpenAI } from "@ai-sdk/openai";
import { generateText, NoObjectGeneratedError, Output } from "ai";
import type { z } from "zod";

// Modelo mais avançado disponível — usado por todos os agentes de leitura e interpretação.
const MODELO_AVANCADO = "openai/gpt-6-astra";
/** Modelo mais barato para etapas mecânicas (triagem, leitura e revisão de página). */
const MODELO_RAPIDO = "openai/gpt-6-luna";

export type Uso = { tokens: number };

/** Chamada estruturada ao Lovable AI Gateway (Responses API, em streaming). Retorna null em falha de formato. */
export async function gerarObjeto<T>(
  schema: z.ZodType<T>,
  system: string,
  prompt: string,
  opts?: { imagemUrl?: string | undefined; uso?: Uso; esforco?: "low" | "medium"; rapido?: boolean; maxTokens?: number },
): Promise<T | null> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("LOVABLE_API_KEY não configurada");
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const common = {
    model: provider.responses(opts?.rapido ? MODELO_RAPIDO : MODELO_AVANCADO),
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
    const result = opts?.imagemUrl
      ? await generateText({
          ...common,
          messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image", image: new URL(opts.imagemUrl) }] }],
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
