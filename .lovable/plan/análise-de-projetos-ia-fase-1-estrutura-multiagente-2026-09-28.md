# Análise de Projetos IA — Fase 1: Estrutura multiagente

Esta fase monta a base completa: agentes, modelo central da obra, tarefas, confiança, versões, aprovação humana e integração com as obras. Os agentes vêm com uma leitura inicial simples. A leitura aprofundada de cada especialidade será melhorada depois, agente por agente, como o documento pede.

## O que o usuário vai ver
- **Nova análise ligada a uma obra real**: escolher a obra, enviar os PDFs (e os DWG junto). Todo DWG precisa ter um PDF equivalente, e o sistema avisa quando faltar.
- **Painel de processamento real**: mostra cada agente trabalhando (Triagem, Arquitetônico, Estrutural, Hidráulico/Sanitário, Elétrico, Complementares, Memoriais, Quantitativos, Compatibilização, Auditor, Planejamento, Cronograma, Compras, Previsão de materiais), com status, tempo e erros.
- **Modelo da obra**: pavimentos, ambientes, elementos, materiais e serviços encontrados. Cada item mostra o documento e a página de origem, além do nível de confiança.
- **Pendências e perguntas**: inconsistências entre projetos e perguntas da IA, que o usuário responde na própria tela.
- **Aprovação humana**: aprovar, corrigir ou rejeitar itens. Itens com confiança baixa ficam bloqueados até alguém revisar.
- **Versões**: cada novo envio ou reprocessamento gera uma versão, com comparação do que mudou. Reprocessar refaz só os agentes afetados.
- **Enviar para a obra** (depois da aprovação):
  - cria as **etapas e os serviços** na obra, e o cronograma é calculado a partir deles;
  - salva a **lista de materiais** prevista da obra, que servirá de base para Materiais e Compras quando esses módulos forem ligados aos dados reais.
- As análises de exemplo que já existem continuam visíveis como demonstração.

## Fora desta fase
- Leitura aprofundada de cada especialidade (será aprimorada por agente).
- Leitura direta de DWG (usa o PDF equivalente).
- Ligar Materiais, Compras e Estoque aos dados reais (fase própria).

## Detalhes técnicos
**Banco (novas tabelas, RLS igual às obras + as políticas temporárias de acesso anônimo enquanto o login estiver desligado):**
- `analises` (obra_id, status, versao_atual), `analise_versoes` (numero, status, resumo, confianca)
- `analise_documentos` (arquivo no bucket privado `projetos`, disciplina, tipo, paginas, pdf_equivalente_id)
- `agente_tarefas` (versao_id, agente, status, depende_de[], entrada/saida jsonb, erro, iniciado/finalizado): é a fila de tarefas e o canal entre agentes
- Modelo central: `modelo_elementos` (tipo, nome, pavimento, ambiente, etapa, atributos jsonb, dimensões, quantidade, unidade, confianca, status_revisao, agente), `modelo_relacoes` (origem, destino, tipo), `modelo_fontes` (elemento_id, documento_id, pagina, trecho)
- `analise_pendencias` (tipo inconsistência/pergunta, severidade, resposta, resolvida)
- `analise_revisoes` (histórico de aprovar/corrigir/rejeitar, com valores antes e depois)
- `obra_materiais_previstos` (obra_id, material, unidade, quantidade, etapa, origem_elemento_id)
- Colunas `origem_analise_id` em `etapas`/`servicos`, para rastrear e não duplicar ao reenviar

**Execução:**
- `src/lib/ia/agents/`: um módulo por agente, com contrato comum (`id`, `dependsOn`, `run(ctx)` que lê e grava no modelo central). O orquestrador resolve a ordem pelas dependências.
- O orquestrador roda em server functions (`createServerFn`). O navegador dispara um passo por vez, e cada passo processa as tarefas prontas. Isso evita estourar tempo e permite retomar de onde parou. A tela acompanha pelo realtime/polling de `agente_tarefas`.
- Leitura inicial: o texto do PDF é extraído no navegador (pdfjs) e enviado ao agente. Os agentes especialistas usam o Lovable AI (`openai/gpt-6-astra`, Responses API, saída estruturada) com prompts curtos, que serão refinados depois.
- Confiança: vem de cada agente e é ajustada pelo Auditor. Um limite configurável define o que exige revisão.
- Reprocessamento: invalida as tarefas do agente afetado e das que dependem dele.
- Integração: a server function `enviarParaObra` usa as funções de `obras-api` para criar etapas/serviços e grava os materiais previstos. É idempotente por `origem_analise_id`.
- UI: reaproveitar os componentes atuais em `src/components/analise/`, trocando a store de exemplo por consultas reais para as análises novas.
- Registrar em `AGENTS.md` a regra da arquitetura multiagente.
