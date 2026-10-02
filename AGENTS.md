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
- Análise IA multiagente is hierarchical page → document → discipline → obra: `analise_paginas` (one row per page, text + image) is read and reviewed per page by the incremental `leitura` agent, `consolidacao` merges pages per PDF into `analise_documentos.consolidado`, and one coordinator per discipline (registry in `src/lib/ia/agentes.ts`, upload fields in `disciplinas_config`/`tipos_documento_config`) writes the central model; incremental agents return `continuar` and are resumed step-by-step by the browser over `agente_tarefas` — why: no single prompt holds all projects, resumable, full page-level traceability.
- Analysis results reach the obra only via `enviarParaObra` (idempotent by `origem_analise_id`) — why: human approval gate, no parallel planning system.
