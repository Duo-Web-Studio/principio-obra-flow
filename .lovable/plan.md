# O que falta para o sistema funcionar por completo

## Situação verificada hoje
- O sistema abre sem erros e os testes automáticos da Análise IA passam (10 de 10).
- O login está **desligado**: qualquer pessoa com o link pode ver e alterar os dados.
- A análise de teste "Análise teste1" está parada em "processando", com 2 páginas ainda não lidas: a leitura só avança enquanto a página fica aberta.
- Obras, etapas, cronograma, usuários e Análise IA já usam dados reais.
- Painel inicial, Materiais, Compras e Notas, Acompanhamento, Relatórios, busca global e partes da página da obra ainda mostram **dados de exemplo**.

## O que falta, por prioridade

1. **Análise IA continuar sozinha**: processar em segundo plano, sem depender da página aberta, e retomar análises paradas. Depois, apagar a análise de teste.
2. **Religar o login**: reativar a entrada com e-mail e senha, remover o acesso aberto e conferir os avisos de segurança pendentes.
3. **Materiais reais**: tela de Materiais lendo os materiais previstos vindos da análise e do cronograma, com estoque (entradas e saídas).
4. **Compras e Notas Fiscais reais**: salvar compras, fornecedores e notas, com envio dos arquivos das notas, ligados à obra, à etapa e ao material.
5. **Painel inicial e Acompanhamento reais**: números, alertas e evolução calculados das obras.
6. **Relatórios e exportação**: relatórios e exportações em PDF/Excel com dados reais.
7. **Configurações**: o administrador poder editar as disciplinas da Análise IA.
8. **Testes que faltam na Análise IA**: os cenários B, D e E com projetos reais, que você precisa enviar.
9. **Limitações conhecidas**: leitura direta de DWG (hoje é preciso o PDF equivalente) e visualização gráfica do projeto.

## Detalhes técnicos
- Item 1: rota em `/api/public/` acionada por agendamento (`LOVABLE_CRON_SECRET` já existe), que chama o orquestrador para versões em `processando`.
- Item 2: `AUTH_DISABLED=false` e remoção das políticas `tmp_anon_*` na mesma etapa, e depois rodar a verificação de segurança.
- Itens 3 a 5: novas tabelas com RLS, ligadas a `obra_materiais_previstos`/`etapas`, e troca dos imports de `@/data/mock` e `compras-mock`.

Sugestão: fazer os itens 1 e 2 primeiro e depois seguir na ordem.
