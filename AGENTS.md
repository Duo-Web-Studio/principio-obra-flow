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
- Roles in `user_roles` (`admin`, `compras`); first signed-in user claims admin via `claim_first_admin()` rpc — why: no public signup, admin creates accounts via `src/lib/equipe.functions.ts`.
- Obras/etapas/serviços are read/written with the browser client under RLS via `src/lib/obras-api.ts` (single `["obras"]` query, derived progress/status) — why: RLS enforces admin-only writes; no duplicate server layer.
- Progress, previsto and status are computed from service dates/progress, never stored — why: single source of truth.
- Materiais, Compras, Notas, Acompanhamento and Relatórios still use demo mocks; Análise IA demo pages remain alongside the real multiagent flow.
- Login temporarily disabled via `AUTH_DISABLED` in `src/lib/auth-config.ts` + tmp_anon_* RLS policies — why: user request during testing; revert both together.
- Análise IA multiagente is hierarchical page → document → discipline → integrated obra: `analise_paginas` read/reviewed per page by `leitura`, `consolidacao` merges per PDF, one coordinator per discipline (registry `src/lib/ia/agentes.ts`) writes the central model, then `integrador` assigns canonical `pavimento_ref`/`ambiente_ref`, `decompositor` derives services/materials with `memoria_calculo` linked by `decompoe` relations, followed by quantificador, dependências, three auditors and `comparador` (writes `analise_comparacoes`); incremental agents return `continuar` and keep progress in their task `saida` — why: no single prompt holds all projects, resumable, full traceability.
- Analysis results reach the obra only after a human links the analysis (`analises.vinculada_obra`); then `src/lib/ia/sincronizar-obra.ts` merges etapas/serviços/materiais by `origem_ref`, preserving manual edits (`editado_manual`) and flagging removed-with-progress services instead of deleting — why: human approval gate plus automatic planning updates without losing field work.
- Document classification comes from content: upload has one free area per main discipline; `triagem` profiles every PDF (`analise_documentos.perfil`, open subject list) and only flags—never moves—files whose content diverges from the user's discipline (`src/lib/ia/classificacao.ts`) — why: firms organize projects differently; filename/upload slot is only a hint.
- Análise IA advances server-side via `/api/public/ia/processar` (pg_cron every 2 min, shared step logic in `src/lib/ia/passo.server.ts`) as well as from the open page — why: long analyses must not depend on a browser tab.
- Material stock is derived from `estoque_movimentos` (entradas/saídas) against `obra_materiais_previstos` in `src/lib/estoque.ts` — why: balance is never stored, single source of truth.
- Análise IA reads PDF only; DWG upload was removed by user decision — old `formato`/`pdf_equivalente_id` columns stay unused.
- Human edits on `modelo_elementos` set `editado_manual` (manual additions use `agente='manual'`; exclusions set `removido_revisao`, never delete); reruns keep edited rows, copy them to new versions, and drop AI duplicates by `ref` with a divergence pendência (`passo.server.ts`) — why: field corrections must survive reprocessing.
