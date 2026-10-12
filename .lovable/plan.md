# Análise IA nunca voltar do zero

## O que aconteceu (confirmado nos registros)
- A análise de teste terminou a 1ª versão completa (24/24 etapas).
- Ao adicionar 2 documentos, o sistema criou a versão 2 e marcou **todas** as etapas seguintes para refazer (consolidação, 7 coordenadores, integrador, quantitativos, auditores...). Só a leitura das páginas antigas foi aproveitada.
- A página passou a mostrar a versão nova com 2/24, dando a impressão de que tudo recomeçou. O resultado anterior sumiu da tela enquanto isso.
- Além disso, se a página é atualizada no meio de uma etapa, essa etapa fica "travada" por até 6 minutos antes de ser retomada.

## O que vai mudar
1. **Reaproveitar tudo o que não mudou** ao adicionar, substituir ou excluir documentos:
   - consolidação refeita só para os documentos novos/alterados; os demais copiam o resultado anterior;
   - só os coordenadores das disciplinas afetadas rodam de novo; os outros copiam elementos, fontes e pendências da versão anterior (inclusive edições manuais);
   - etapas finais (integrador, quantitativos, auditorias, planejamento) rodam em cima do modelo já pronto, sem recomeçar a leitura.
2. **A tela nunca mostra "zero"**: enquanto a nova versão processa, os resultados da versão anterior continuam visíveis, com um aviso "Atualizando com 2 novos documentos — X de Y etapas". A troca só acontece quando a nova versão termina.
3. **Atualizar a página não perde nada**: o progresso de cada etapa já fica salvo; a retomada após a página fechar passa a ocorrer em até ~2 minutos (pelo processamento em segundo plano), sem refazer etapas concluídas nem páginas já lidas. Uma trava no banco impede que a página e o processamento em segundo plano executem a mesma etapa ao mesmo tempo.
4. **Teste**: repetir na obra de teste — adicionar documentos, atualizar a página no meio, fechar a aba — e conferir que nenhuma etapa concluída é refeita e que o resultado anterior continua visível.

## Detalhes técnicos
- `orquestrador.functions.ts`: ao criar versão com `preservarLeitura`/`documentoId`, calcular disciplinas afetadas pelos documentos alterados; marcar tarefas não afetadas como `concluido` com `saida` copiada e duplicar `modelo_elementos`/`modelo_fontes`/`modelo_relacoes`/`analise_pendencias` dessas disciplinas para a nova versão.
- `consolidacao`: processar só documentos sem `consolidado` válido.
- `passo.server.ts`: substituir o check "executando há >6 min" por lease atômica (`update ... where status='pendente' or lease expirada returning`), lease curto renovado durante a etapa; reduzir tempo de travamento para ~90 s.
- Rota da análise: exibir resultados da última versão concluída enquanto `versao_atual` está `processando`, com faixa de progresso.
- Teste unitário para cálculo de disciplinas afetadas.
