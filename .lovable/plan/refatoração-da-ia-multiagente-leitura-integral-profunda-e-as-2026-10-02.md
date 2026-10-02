# Refatoração da IA multiagente — leitura integral, profunda e associativa

O que já existe é mantido: fila de tarefas, grafo de dependências, modelo central, fontes, pendências, versões, revisão humana e envio para a obra. O que muda é o centro do processo: deixa de ser "um agente por disciplina lê tudo de uma vez" e passa a ser **página → documento → disciplina → obra**.

## Entrega 1 (este plano): Fases 1 a 6 da especificação

### 1. Envio organizado por disciplina e tipo de documento
- A tela "Nova análise" mostra blocos por disciplina (Arquitetônico, Estrutural, Hidráulico/Sanitário, Elétrico, Dados/CFTV, Complementares), cada um com seus campos (Planta baixa, Cortes, Fachadas, Água fria, Esgoto, Iluminação, CFTV, Rack…).
- Cada campo aceita vários PDFs/DWGs; nenhum arquivo substitui outro.
- A lista de disciplinas e campos fica salva no banco, já com o padrão da especificação, pronta para o administrador editar no futuro (a tela de edição fica para uma próxima etapa).
- A disciplina Dados/CFTV é adicionada.

### 2. Inventário de documentos e páginas
- Cada documento e **cada página** passa a ter registro próprio, com status: Pendente, Lendo, Interpretada, Revisada, Validada, Ilegível ou Erro.
- Ao enviar, o navegador extrai o texto de cada página e também gera uma imagem da página, para que plantas sem texto selecionável também sejam lidas.
- Painel de cobertura por disciplina: documentos, páginas, processadas, validadas, pendências e situação ("Concluída" ou "Requer revisão").

### 3. Leitura página por página
- Um leitor analisa uma página por vez (imagem + texto) e extrai elementos técnicos estruturados, como ambientes, pontos, tubulações, circuitos, câmeras, cotas, notas e referências a detalhes. Ele não produz resumos.
- Cada item é salvo assim que é lido, com documento, página, trecho e origem. Se houver falha ou interrupção, o processo continua da última página confirmada.

### 4. Revisor de página
- Uma segunda leitura compara a página original com o que foi extraído. Se encontrar omissões, a página volta para leitura (no máximo 2 vezes). Depois disso, a página fica como Validada ou gera uma pendência.

### 5. Consolidador de documento
- Depois que todas as páginas de um PDF são lidas, o consolidador junta as informações repetidas em várias páginas num único elemento e liga referências como "ver detalhe D-04".

### 6. Coordenadores de disciplina
- Haverá um coordenador por disciplina: Arquitetônico, Estrutural, Hidráulico/Sanitário, Elétrico, Dados/CFTV e Complementares. Cada um recebe os resultados consolidados de **todos** os PDFs da sua disciplina e monta um projeto único.
- Ele reconstrói as redes da disciplina: quadro → circuito → eletroduto → cabo → ponto; câmera → local → cabo → switch → rack; prumadas e redes hidráulicas.
- Ele também registra pendências automáticas, por exemplo: "circuito C12 sem proteção localizada" ou "detalhe H07 referenciado e não enviado".
- Novas disciplinas entram só com cadastro, sem mudar a estrutura.

### Regras aplicadas desde já
- Cada informação é marcada como **Extraído do projeto**, **Derivado por cálculo**, **Inferido pela IA** ou **Informado pelo usuário**.
- Regra contra invenção: material, altura ou detalhe que não aparece no projeto vira "não identificado" e gera pendência. Nada é presumido.
- A análise só recebe o status "Completa" quando todas as páginas foram validadas. Caso contrário, fica como "Concluída com pendências".

### Tela de resultado
- Abas por disciplina com documentos, páginas, cobertura, pendências e elementos, com contagens específicas como circuitos, quadros, pontos e câmeras.
- Ao abrir um elemento, aparecem a página de origem, o tipo de informação, as relações e a confiança.
- O status de cada etapa aparece na tela: Indexando, Lendo, Interpretando, Associando, Validando, Consolidando etc.

## Entrega 2 (próximo plano): Fases 7 a 12
Grafo profundo da obra (ambiente único com todas as disciplinas), integrador e compatibilizador entre disciplinas, decompositor construtivo, quantificador com memória de cálculo, dependências, planejamento e cronograma, auditores de cobertura, técnico e de rastreabilidade, e comparação de revisões (R00 × R01) com propagação de impactos. Até lá, os agentes atuais de quantitativos, compatibilização, planejamento e cronograma continuam funcionando, alimentados pelos novos coordenadores.

## Pontos de atenção
- **Modelo de IA:** a especificação pede GPT-5. Todos os agentes de leitura e interpretação vão usar o modelo mais avançado disponível na plataforma (sucessor do GPT-5). Nenhum agente de leitura usa um modelo inferior.
- **Custo e tempo:** como a leitura é feita página por página e cada página passa por revisão, cada página faz pelo menos 2 chamadas à IA. Uma obra com 150 páginas leva bastante tempo e consome créditos de forma proporcional. O consumo aparece por análise.
- **Navegador aberto:** o processamento continua sendo conduzido pela página aberta. Se ela for fechada, a análise volta de onde parou quando for aberta de novo.
- **Login desligado:** as novas tabelas recebem as mesmas permissões temporárias das atuais.

## Detalhes técnicos
- Novas tabelas, todas com grants e RLS, seguindo o padrão atual de admin/compras mais as permissões `tmp_anon_*`:
  - `disciplinas_config` e `tipos_documento_config`, com dados iniciais;
  - `analise_paginas` (documento_id, numero, texto, imagem_path, status, tentativas, erro, tokens);
  - `pagina_extracoes` (saída bruta estruturada por página).
- Alterações em `analise_documentos`: `tipo_documento_id` e `conjunto` (disciplina). Alterações em `modelo_elementos`: `subdisciplina`, `subtipo`, `setor`, `atributos jsonb`, `origem_info` (extraido|derivado|inferido|usuario), `nivel` (pagina|documento|disciplina) e `consolidado_em` (para apontar o elemento consolidado). Alterações em `modelo_fontes`: `pagina_id`. Alterações em `modelo_relacoes`: `tipo` para redes.
- Imagens das páginas são geradas com `pdfjs` no navegador (JPEG ~1600px) e enviadas ao bucket `projetos`. O leitor recebe a imagem por URL assinada mais o texto da página.
- Tarefas em `agente_tarefas` ganham escopo (`documento_id`/`pagina_id`) para criar tarefas finas por página e por documento. O orquestrador escolhe tarefas prontas em blocos, com concorrência limitada e retry controlado; todas são idempotentes, apagando antes de regravar o próprio escopo.
- Novo DAG: inventário → leitor_pagina (N) → revisor_pagina (N) → consolidador_documento (por PDF) → coordenador_{disciplina} → agentes atuais (quantitativos, compatibilização, auditor, planejamento, cronograma, compras, previsão). Os antigos especialistas de leitura única são substituídos pelos coordenadores.
- Os coordenadores recebem só extrações consolidadas, nunca o texto bruto completo, para respeitar a regra de contexto hierárquico.
- Tokens são registrados por tarefa (custo por agente, documento e página).
- `AGENTS.md` será atualizado com a nova regra da hierarquia página → documento → disciplina → obra.
