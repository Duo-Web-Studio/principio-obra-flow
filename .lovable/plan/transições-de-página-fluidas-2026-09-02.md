# Transições de página fluidas

## Problema
Hoje, ao navegar, a página antiga permanece visível enquanto a nova é preparada e então troca de forma brusca — sem nenhuma animação de saída/entrada. A sensação é de "recarregamento".

## O que será feito

1. **Pré-carregamento ao passar o mouse** (`src/router.tsx`)
   - Ativar `defaultPreload: "intent"` no router: ao passar o cursor (ou tocar) sobre um link, a rota de destino já começa a carregar, então o clique é praticamente instantâneo.

2. **Transição animada entre rotas** (`src/routes/__root.tsx`)
   - Envolver o `<Outlet />` com `AnimatePresence` (motion) usando a rota atual como chave.
   - Animação: a página nova entra com fade suave + deslize vertical leve (~12px) e a anterior sai ao mesmo tempo (crossfade), duração curta (~250ms), sem pular scroll.
   - Garantir `scrollRestoration` já ativo e scroll para o topo ao trocar de página principal.

3. **Estado de carregamento visível**
   - Adicionar uma barra de progresso fina no topo (cor laranja da marca) exibida apenas quando uma navegação demora mais que ~150ms — feedback instantâneo sem "tela congelada".

## Detalhes técnicos
- `createRouter({ defaultPreload: "intent", defaultPreloadStaleTime: 0 })`.
- `AnimatePresence mode="popLayout"` + `motion.div` com `key = location.pathname` dentro do `AppShell`.
- Barra de progresso: componente leve ouvindo `router.subscribe("onResolved"/"onBeforeNavigate")` ou estado de `isLoading` do router.
- Sem mudanças em páginas individuais, dados ou rotas — apenas a camada de navegação/layout.
