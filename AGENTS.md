<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- All app pages live under `src/routes/_authenticated/` (layout renders AppShell and resolves role); `/auth` and `/reset-password` are the only public routes — why: internal-only system.
- Roles in `user_roles` (`admin`, `compras`); no public signup and no self-claimed admin: the first admin is set by a DB operator with `definir_admin_inicial(email)` (service_role only, `db/banco-novo/README.md`), then the admin creates accounts via `src/lib/equipe.functions.ts`; users may update only their own `profiles.nome` — why: internal system, the first public signup must never become admin.
- Obras/etapas/serviços are read/written with the browser client under RLS via `src/lib/obras-api.ts` (single `["obras"]` query, derived progress/status) — why: RLS enforces admin-only writes; no duplicate server layer.
- Progress, previsto and status are computed from service dates/progress, never stored — why: single source of truth.
- Materiais, Compras, Notas, Acompanhamento and Relatórios still use demo mocks; Análise IA demo pages remain alongside the real multiagent flow.
- Login is on (`AUTH_DISABLED = false` in `src/lib/auth-config.ts`); the new DB has no anonymous access — `db/banco-novo/0001_seguranca_auth.sql` drops every tmp_anon_* policy and anon grant and keeps buckets private. Files in `db/banco-novo/` are for the new Supabase only, never the Lovable DB; verify with `bun run test:banco-novo` — why: migration off Lovable starts from an empty, locked-down DB.
- Análise IA multiagente is hierarchical page → document → discipline → integrated obra: `analise_paginas` read/reviewed per page by `leitura`, `consolidacao` merges per PDF, one coordinator per discipline (registry `src/lib/ia/agentes.ts`) writes the central model, then `integrador` assigns canonical `pavimento_ref`/`ambiente_ref`, `decompositor` derives services/materials with `memoria_calculo` linked by `decompoe` relations, followed by quantificador, dependências, three auditors and `comparador` (writes `analise_comparacoes`); incremental agents return `continuar` and keep progress in their task `saida` — why: no single prompt holds all projects, resumable, full traceability.
- Analysis results reach the obra only after a human links the analysis (`analises.vinculada_obra`); then `src/lib/ia/sincronizar-obra.ts` merges etapas/serviços/materiais by `origem_ref`, preserving manual edits (`editado_manual`) and flagging removed-with-progress services instead of deleting — why: human approval gate plus automatic planning updates without losing field work.
- Document classification comes from content: upload has one free area per main discipline; `triagem` profiles every PDF (`analise_documentos.perfil`, open subject list) and only flags—never moves—files whose content diverges from the user's discipline (`src/lib/ia/classificacao.ts`) — why: firms organize projects differently; filename/upload slot is only a hint.
- Análise IA advances server-side via `/api/public/ia/processar` (pg_cron every 2 min, shared step logic in `src/lib/ia/passo.server.ts`) as well as from the open page; the route requires `Authorization: Bearer $IA_PROCESSAR_SECRET` (≥32 chars, optional `_PREVIOUS` for rotation) checked in `src/lib/ia/processar.server.ts` before any DB access, failing closed with 500 when unset — why: long analyses must not depend on a browser tab, and the route uses the service role.
- Material stock is derived from `estoque_movimentos` (entradas/saídas) against `obra_materiais_previstos` in `src/lib/estoque.ts` — why: balance is never stored, single source of truth.
- Análise IA reads PDF only; DWG upload was removed by user decision — old `formato`/`pdf_equivalente_id` columns stay unused.
- Human edits on `modelo_elementos` set `editado_manual` (manual additions use `agente='manual'`; exclusions set `removido_revisao`, never delete); reruns keep edited rows, copy them to new versions, and drop AI duplicates by `ref` with a divergence pendência (`passo.server.ts`) — why: field corrections must survive reprocessing.
- Build config is our own `vite.config.ts` (no `@lovable.dev/vite-tanstack-config`); packages resolve from the public npm registry (`bunfig.toml`), and Nitro defaults to `node-server` (`NITRO_PRESET` overrides) — why: the app is installed and hosted outside Lovable.
- Secrets live only in local `.env` (gitignored) or the hosting env; `.env.example` documents every variable with placeholders — why: secrets must never enter the repo.
