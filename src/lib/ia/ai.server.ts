import { createOpenAI } from "@ai-sdk/openai";
import { NoObjectGeneratedError, Output, streamText } from "ai";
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
  opts?: { imagemUrl?: string | undefined; uso?: Uso; esforco?: "low" | "medium"; rapido?: boolean },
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
  const result = opts?.imagemUrl
    ? streamText({
        ...common,
        messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image", image: new URL(opts.imagemUrl) }] }],
      })
    : streamText({ ...common, prompt });
  try {
    const out = (await result.output) as T;
    if (opts?.uso) opts.uso.tokens += (await result.usage).totalTokens ?? 0;
    return out;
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
