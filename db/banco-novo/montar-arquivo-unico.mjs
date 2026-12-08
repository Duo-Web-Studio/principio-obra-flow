// Monta db/banco-novo/banco-novo-completo.sql: supabase/migrations + drizzle/migrations +
// 0001_seguranca_auth.sql numa ÚNICA transação, com trava que recusa banco não vazio.
// Assim o banco novo nunca fica com os acessos tmp_anon_* abertos entre um arquivo e outro,
// e o arquivo não roda por engano no banco da Lovable.
// Uso: bun run banco-novo:montar   (o test:banco-novo falha se o arquivo estiver desatualizado)
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const ARQUIVO_UNICO = "db/banco-novo/banco-novo-completo.sql";

export function montar(raiz) {
  const pasta = (p) =>
    readdirSync(join(raiz, p))
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => `${p}/${f}`);
  const fontes = [...pasta("supabase/migrations"), ...pasta("drizzle/migrations")];

  const seg = readFileSync(join(raiz, "db/banco-novo/0001_seguranca_auth.sql"), "utf8");
  const abre = seg.match(/^BEGIN;\s*$/gm) ?? [];
  const fecha = seg.match(/^COMMIT;\s*$/gm) ?? [];
  if (abre.length !== 1 || fecha.length !== 1)
    throw new Error("0001_seguranca_auth.sql deve ter exatamente um BEGIN; e um COMMIT;");
  const segSemTransacao = seg.replace(/^BEGIN;\s*$/m, "").replace(/^COMMIT;\s*$/m, "");

  const partes = [
    `-- =====================================================================================
-- BANCO NOVO DA PRINCÍPIO — ARQUIVO ÚNICO (GERADO, não editar à mão)
-- Gerado por db/banco-novo/montar-arquivo-unico.mjs a partir de:
${[...fontes, "db/banco-novo/0001_seguranca_auth.sql"].map((f) => `--   ${f}`).join("\n")}
--
-- SOMENTE para um projeto Supabase NOVO e VAZIO. Nunca no banco da Lovable.
-- Tudo roda numa única transação: se qualquer passo falhar, nada é aplicado.
-- A trava abaixo recusa qualquer banco que já tenha tabelas no schema public.
-- Não inclui o agendador da IA (db/banco-novo/0002_agendador_ia.sql, fase final).
-- =====================================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
             WHERE s.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm'))
     OR EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace s ON s.oid = t.typnamespace
                WHERE s.nspname = 'public' AND t.typname = 'app_role') THEN
    RAISE EXCEPTION 'Este banco não está vazio (já há tabelas em public). Este arquivo é só para o Supabase novo e vazio.';
  END IF;
END $$;
`,
    ...fontes.map((f) => `\n-- >>> ${f}\n${readFileSync(join(raiz, f), "utf8").trimEnd()}\n;\n`),
    `\n-- >>> db/banco-novo/0001_seguranca_auth.sql (sem o BEGIN/COMMIT próprio)\n${segSemTransacao.trim()}\n`,
    `\nCOMMIT;\n`,
  ];
  return partes.join("");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const raiz = process.argv[2] ?? process.cwd();
  writeFileSync(join(raiz, ARQUIVO_UNICO), montar(raiz));
  console.log(`gerado ${ARQUIVO_UNICO}`);
}
