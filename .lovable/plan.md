# Obras novas na Análise com IA

## Problema

A tela de nova análise lista as obras a partir da lista fixa inicial do sistema. As obras que você cadastra durante o uso ficam guardadas em outro lugar, então elas nunca aparecem no campo de seleção.

## Correção

- Passar a ler a lista de obras do estado vivo do sistema (o mesmo usado pela página Obras), para que qualquer obra recém-cadastrada apareça imediatamente na seleção.
- Manter a obra de demonstração "Residencial Jardim das Palmeiras" no topo da lista, sem duplicar.
- Quando uma obra criada por você for selecionada, exibir cliente/tipo, endereço, área, responsável e status vindos dela; "Pavimentos" continua como "—" quando o dado não existir.
- Nada muda no restante do fluxo (upload, processamento, resultado) nem no visual.

## Detalhes técnicos

- `src/routes/analise-ia.nova.tsx`: trocar o import estático `obras` de `@/data/mock` por `useDemo().obras` (contexto em `src/lib/demo-store.tsx`), usado tanto no `Select` quanto na busca de `obraSelecionada`.
- Verificação: typecheck e conferência no navegador cadastrando uma obra e abrindo `/analise-ia/nova`.
