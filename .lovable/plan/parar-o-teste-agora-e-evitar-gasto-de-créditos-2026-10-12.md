# Parar o teste agora e evitar gasto de créditos

## Ação imediata
- Parar a análise de teste "AUDITORIA E2E R00": marcar a versão 2 e a análise como **pausadas**, para que o processamento em segundo plano (que roda a cada 2 minutos) não chame mais a IA.
- As etapas que estiverem no meio terminam a chamada atual, mas nenhuma nova etapa começa.
- Não rodar mais nenhuma etapa da auditoria sem você pedir.

## Proteção para o futuro
- Botão **Pausar análise** / **Retomar** na página da análise, para você interromper o gasto a qualquer momento.
- O processamento em segundo plano e a página aberta ignoram análises pausadas.
- O que já foi feito fica salvo; ao retomar, continua de onde parou.

## Detalhes técnicos
- Status `pausada` em `analises.status` e `analise_versoes.status`; `/api/public/ia/processar` e `executarPassoVersao` saem sem executar quando a versão não está `processando`.
- Liberar as reservas das tarefas em andamento (status volta para `pendente`) ao pausar.
