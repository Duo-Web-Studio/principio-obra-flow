# Leitura só por PDF e edição completa do que a IA gerou

## 1. Somente PDF

- Envio de projetos (nova análise, adicionar documentos, nova revisão) aceita só PDF. Ao soltar outro tipo de arquivo, aparece a mensagem "Apenas PDF".
- Sai o aviso "falta o PDF equivalente do DWG" e somem as menções a DWG nas telas da Análise IA.
- Análises antigas continuam abrindo normalmente.

## 2. Editar os quantitativos e a análise gerada

Hoje só dá para corrigir o nome, a quantidade e a unidade de um item. Passa a ser possível:

- **Editar qualquer item** (elemento, serviço ou material): nome, quantidade, unidade, etapa, pavimento, ambiente, disciplina e uma observação.
- **Editar a memória de cálculo**: mudar a fórmula e os valores usados. A quantidade é recalculada automaticamente, e você ainda pode digitar o valor final à mão.
- **Adicionar um item que a IA não encontrou** e **excluir um item errado**. A exclusão é marcada como "removido na revisão" e fica no histórico; nada é apagado de verdade.
- **Editar as pendências**: responder, marcar como resolvida ou reabrir. A ia deve encontrar todos os itens 
- **Histórico de cada item**: quem alterou, o valor antes e depois, e a data.
- Itens editados ficam marcados como "Editado manualmente" nas tabelas e nos totais.

## 3. Proteção das edições

- Ao reprocessar a análise ou adicionar documentos, as edições manuais são mantidas: a IA não sobrescreve itens editados e só avisa quando a nova leitura encontrou um valor diferente.
- Quando a análise já está vinculada à obra, as quantidades editadas atualizam o cronograma e os materiais previstos (já existe essa atualização automática).

## Detalhes técnicos

- Aceitar só `.pdf` em `UploadDisciplinas`, nos diálogos de documento e em `criarAnalise`; remover a lógica de DWG sem PDF equivalente nas rotas; manter as colunas antigas sem uso.
- `modelo_elementos`: novas colunas `editado_manual boolean default false` e `removido_revisao boolean default false`; os itens criados à mão usam `agente = 'manual'`.
- Expandir `revisarElemento` para todos os campos e para `memoria_calculo`, com um avaliador seguro de fórmula (só números e + − × ÷ e parênteses), mais testes unitários.
- Em `passo.server.ts`, guardar os elementos com `editado_manual` (e os do agente `manual`) antes de limpar as saídas de um agente e reaplicá-los por `ref`; criar uma pendência quando o novo valor da IA divergir.
- A sincronização com a obra passa a ignorar itens `removido_revisao`.