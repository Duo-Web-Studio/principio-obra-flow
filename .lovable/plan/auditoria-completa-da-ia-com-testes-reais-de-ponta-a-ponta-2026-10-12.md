# Auditoria completa da IA, com testes reais de ponta a ponta

## Cenário controlado
- Crio uma **obra de teste isolada** ("AUDITORIA IA — teste"), sem tocar nas obras reais. No fim, apago apenas o que a auditoria criou.
- Crio **projetos de teste em PDF**, tecnicamente coerentes, para uma casa térrea pequena, junto com um **gabarito** que traz os resultados esperados calculados à mão:
  - Arquitetônico: planta com cotas, quadro de esquadrias e acabamentos, um corte.
  - Estrutural: fundações, pilares, vigas, laje e tabela de aço.
  - Hidrossanitário e elétrico: tubulações, conexões, pontos e circuitos.
  - Um PDF com nome genérico ("documento_07.pdf") e conteúdo misto.
  - Um PDF duplicado e outro incompleto (sem cotas).
  - **Conflitos plantados**: uma viga cruzando uma janela, uma divergência de cota entre pranchas e um tubo atravessando um pilar.
  - **Erros controlados** para o auditor: uma quantidade sem origem e um item duplicado.
- Limitação, declarada desde já: são projetos sintéticos. Mostram se a IA lê e calcula corretamente, mas não substituem projetos reais de construtoras.

## Bateria de testes (execução real, com evidências)
1. **Arquitetura**: confiro todos os agentes do grafo e suas dependências, se fazem chamadas reais à IA, se usam algum dado fixo ou de exemplo, se o progresso fica salvo e como tratam falhas.
2. **Envio e interpretação**: primeira análise com os PDFs principais; classificação pelo conteúdo; todas as páginas lidas; nome genérico identificado.
3. **Quantitativos**: comparo cada item com o gabarito (valor esperado, valor encontrado e erro %); confiro unidades, fórmulas, duplicidades, rastreabilidade e se a IA inventou medidas onde faltavam dados.
4. **Compatibilização**: a IA encontra os 3 conflitos plantados? Cita as pranchas de onde tirou cada conclusão?
5. **Auditor**: detecta os erros controlados?
6. **Planejamento e cronograma**: vinculo a análise à obra de teste e confiro etapas, serviços, dependências e se prazos estimados aparecem separados dos confirmados.
7. **Materiais e compras**: confiro se os materiais previstos chegam à tela Materiais. Compras e Notas ainda usam dados de exemplo, e isso será registrado como desconexão.
8. **Persistência**: interrompo e retomo a análise; adiciono arquivos depois; envio nova revisão de um documento; reprocesso; consulto versões anteriores; confiro o isolamento entre obras e que edições manuais não se perdem.
9. **Desempenho**: tempo total e por agente, número de chamadas, tokens e custo, todos tirados dos registros reais da IA; inclui uma nova tentativa após uma falha provocada.
10. **Resultado final nas telas**: confiro com Playwright a coerência entre Modelo, Quantitativos, Obra integrada, Cronograma e Materiais. Relatórios e exportação ainda usam dados de exemplo, e isso também será registrado.

## Correções
- Problemas pontuais e seguros são corrigidos durante a auditoria e testados de novo.
- Mudanças grandes ou arriscadas não são feitas: entram no relatório como proposta.
- Nada será publicado.

## Entrega
Um relatório técnico no chat, com:
- veredito: pronta, pronta com ressalvas ou não pronta;
- resultado de cada agente;
- integrações verificadas;
- problemas por gravidade;
- correções feitas;
- tabela de precisão contra o gabarito;
- tempos e custos;
- pendências;
- evidências (identificadores das execuções).

Também salvo em Files os PDFs de teste e o gabarito.

## Detalhes técnicos
- PDFs gerados com reportlab, com texto pesquisável e desenho vetorial, e conferidos visualmente; o gabarito vai em markdown/xlsx em /mnt/documents.
- O envio usa o fluxo real do navegador com Playwright (a extração de páginas roda no navegador), seguido de `executarPasso` pela própria página e pela rota agendada.
- Métricas vêm de `agente_tarefas` (tempos, tokens) e dos registros do AI Gateway (chamadas, custo).
- Para provocar a falha, marco uma tarefa como `erro` só na obra de teste e uso a nova tentativa.
- Limpeza: apago a análise e a obra de teste por id; os arquivos ficam no armazenamento, que não pode ser limpo por SQL.
