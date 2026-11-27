# Parar o loop do coordenador estrutural (Palmas)

## O que está acontecendo
- O coordenador **estrutural** da Palmas tenta gerar uma resposta enorme (~55 mil tokens de saída, 6 a 7 minutos por tentativa).
- O servidor corta a conexão antes de terminar, então a tarefa nunca é concluída e o resultado é perdido.
- Como a tarefa fica "presa", ela volta para a fila a cada ~90 s e começa tudo de novo, às vezes duas execuções ao mesmo tempo.
- Desde 04:29 foram cerca de 9 tentativas, a mais cara com ~12 créditos cada, sem nenhum resultado salvo. Não há limite de tentativas nessa etapa.

## O que vou fazer
1. **Pausar a Palmas agora**, para parar o gasto imediatamente (o resultado já pronto fica guardado).
2. **Limite de tentativas por etapa:** depois de 2 falhas/cortes, a etapa vira "erro" e a análise pausa com aviso na tela, em vez de repetir para sempre.
3. **Sem execuções duplicadas:** a etapa em andamento renova sua "reserva" enquanto espera a IA, então outra execução não começa por cima.
4. **Coordenador em partes:** o estrutural (e os demais coordenadores) processa um documento por vez, salvando o progresso entre partes, como a leitura já faz. Cada chamada fica pequena e termina dentro do tempo.
5. **Resposta mais curta:** limite de tamanho de saída e pedido para agrupar itens iguais (ex.: vigas iguais numa linha com quantidade).
6. Botão "Tentar novamente" para etapas em erro, reaproveitando o que já foi salvo.

## Detalhes técnicos
- `agente_tarefas`: nova coluna `tentativas`; `passo.server.ts` incrementa ao assumir a tarefa e marca `erro` + pausa a versão ao passar de 2.
- Heartbeat de `lease_ate` (a cada 30 s) durante `gerarObjeto`.
- Coordenadores de disciplina incrementais (`continuar` + progresso em `saida`), por documento consolidado.
- `max_output_tokens` nos coordenadores (~12k) e prompt de agrupamento.
- Testes unitários: limite de tentativas e retomada incremental.
- Nenhuma análise real será rodada sem sua autorização.
