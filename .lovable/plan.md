# Quantitativos alimentando o cronograma automaticamente

Hoje o resultado da análise só chega à obra quando alguém clica em "Enviar para a obra", e a obra mostra apenas etapas e serviços — os materiais previstos ficam salvos, mas não aparecem no planejamento. Esta entrega liga os quantitativos ao cronograma de forma contínua.

## Como vai funcionar
1. **Primeira aprovação continua humana**: o botão "Enviar para a obra" passa a se chamar "Vincular à obra". Depois de vinculada, a análise fica conectada ao planejamento.
2. **Atualização automática**: sempre que a análise vinculada mudar — nova versão concluída, revisão R01 processada, item corrigido/aprovado/rejeitado — etapas, serviços e materiais da obra são atualizados sozinhos.
3. **Etapas e serviços a partir dos quantitativos**: cada serviço do Decompositor/Quantificador vira um serviço da etapa com a quantidade (ex.: "Reboco interno — 312,4 m²"), e a duração é estimada pela quantidade e pela ordem das dependências.
4. **Materiais dentro de cada etapa**: na obra, aba "Etapas e serviços", cada etapa mostra seus materiais previstos (quantidade, unidade, data limite de compra) e o link para a memória de cálculo na análise.
5. **Respeita o que foi feito na obra**: progresso, responsável e datas ajustadas manualmente em um serviço são preservados na atualização; só quantidade e materiais são recalculados. Serviços que sumiram da nova revisão ficam marcados como "Removido na revisão" em vez de apagados se já tiverem progresso.
6. **Aviso de mudança**: na visão geral da obra aparece "Planejamento atualizado pela análise X — 3 serviços alterados, 5 materiais" com link para o comparativo.
7. Botão "Desvincular" interrompe as atualizações automáticas.

## Detalhes técnicos
- Migração: `analises.vinculada_obra boolean default false`; `servicos` ganha `origem_ref text` (chave estável do serviço na análise), `quantidade_num numeric`, `unidade text`, `editado_manual boolean default false`, `removido_revisao boolean default false`; `obra_materiais_previstos` ganha `etapa_id uuid` (FK etapas), `comprar_ate date`, `origem_ref text`; tabela `obra_sincronizacoes` (obra_id, analise_id, versao_id, resumo jsonb, created_at) com GRANTs, RLS de equipe e tmp_anon_* enquanto o login estiver desligado.
- `src/lib/ia/sincronizar-obra.ts`: substitui `enviarParaObra` por um merge por `origem_ref` (upsert em vez de apagar e recriar), montado a partir de elementos `decompositor`/`quantitativos` + relações `depende` + saídas de `cronograma`, `compras` e `previsao_materiais`. Pura e testada.
- Disparo: ao final do orquestrador (versão concluída) e após `revisarElemento`/`aprovarConfiaveis`, se `vinculada_obra`.
- Edição manual de serviço na obra (`obras-api.ts`) marca `editado_manual = true` quando datas/progresso/responsável mudam.
- UI: `obras.$id.tsx` / `ObraStageList` mostram materiais por etapa e o aviso de sincronização; `analise-ia.projeto.$id.tsx` troca o card de envio pelo estado de vínculo.
- Testes (vitest) para a função de merge: preserva progresso editado, atualiza quantidade, marca removido em vez de apagar com progresso, idempotência.
- `AGENTS.md`: regra "Analysis results reach the obra only via enviarParaObra" passa a "via vínculo aprovado + sincronização por origem_ref".

## Fora desta entrega
- Telas Materiais, Compras e Notas Fiscais continuam com dados de exemplo; ligá-las aos materiais previstos é a etapa seguinte.
