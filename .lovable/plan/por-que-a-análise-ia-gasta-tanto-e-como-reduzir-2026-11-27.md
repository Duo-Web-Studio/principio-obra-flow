# Por que a Análise IA gasta tanto, e como reduzir

## O que os números mostram (teste "AUDITORIA E2E R00")
- 6 páginas de PDF consumiram cerca de **374 mil tokens** em 2 rodadas (213 mil na 1ª, 162 mil na 2ª).
- Isso dá cerca de 60 mil tokens por página — muito acima do necessário para projetos pequenos.

## Motivos, do maior para o menor
1. **Modelo mais caro disponível em todas as etapas.** Todos os agentes usam o modelo topo de linha, com "raciocínio" forçado. Raciocínio gera tokens ocultos que são cobrados mesmo sem aparecer na resposta.
2. **A 2ª rodada refez tudo.** Ao adicionar 2 documentos, todas as disciplinas foram reprocessadas do zero (a correção para refazer só a disciplina afetada veio depois e ainda não foi testada).
3. **Etapas que repetem o mesmo conteúdo.** Cada página é lida, depois revisada (texto inteiro reenviado), depois consolidada por documento, depois pelo coordenador da disciplina, depois pelo integrador e pelo decompositor. O mesmo texto passa pela IA 5 ou 6 vezes.
4. **Decompositor é o maior consumidor** (74 mil tokens), seguido do arquitetônico (55 mil) e estrutural (44 mil): recebem listas longas de itens e respondem com listas longas.
5. **Pausas e retomadas** podem repetir a etapa que estava em andamento.

Observação: não consigo ver o valor em créditos de cada chamada da IA (o registro detalhado veio vazio); os números acima são os tokens que o próprio sistema anotou.

## O que proponho mudar
1. **Modelo por tipo de tarefa:** modelo rápido e barato para triagem, leitura de página, revisão e consolidação; modelo avançado só para coordenadores, compatibilização e decompositor.
2. **Raciocínio desligado** nas etapas mecânicas (leitura, revisão, triagem).
3. **Revisão só quando necessário:** pular a revisão da página quando a leitura vier com confiança alta e sem itens duvidosos.
4. **Enviar menos texto:** decompositor e coordenadores recebem só os campos essenciais de cada item, sem trechos repetidos.
5. **Reprocessar só o que mudou:** confirmar que adicionar um documento refaz apenas a disciplina dele (e não as demais).
6. **Limite de gasto por análise:** um teto de tokens; ao atingir, a análise pausa sozinha e avisa na tela, com o total gasto visível.

## Detalhes técnicos
- `src/lib/ia/ai.server.ts`: aceitar `modelo` e `raciocinio` por chamada; padrão barato (ex.: google/gemini-3-flash) com `reasoningEffort` mínimo; avançado só onde indicado.
- `src/lib/ia/agentes.server.ts`: mapear modelo por agente; leitura/revisão sem `forceReasoning`; regra de pular revisão; compactar entrada do decompositor/coordenadores.
- `passo.server.ts`: somar `agente_tarefas.tokens` + `analise_paginas.tokens` por versão; pausar ao exceder teto (campo em `analises`) e mostrar total na página da análise.
- Teste unitário para a regra de teto e para a escolha de modelo por agente.
- Nenhuma análise será rodada para testar sem sua autorização.
