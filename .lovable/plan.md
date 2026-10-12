# Upload flexível e classificação inteligente de projetos

## Diagnóstico (como funciona hoje)
- A tela de nova análise mostra campos fixos por disciplina (Fundações, Formas, Pilares…). O campo escolhido vira o "tipo" do documento.
- Esse "tipo" é enviado aos leitores de página, ao consolidador e aos coordenadores ("Tipo: Formas"), o que induz a IA a procurar só aquele assunto. Ou seja, **os campos fixos influenciam a interpretação**.
- A triagem só classifica arquivos enviados em "Não sei a disciplina", usando o nome e as 2 primeiras páginas. Arquivos enviados em uma disciplina nunca têm o conteúdo conferido.
- A leitura já cobre todas as páginas e o orquestrador depende apenas da disciplina (não do subtipo). Isso será preservado.

## O que muda para o usuário
1. **Uma área livre por disciplina** (Arquitetônico, Estrutural, Hidráulico/Sanitário, Elétrico, Dados/CFTV, Complementares, Memoriais) com "Adicionar arquivos", sem subdivisões. Mantém o visual atual.
2. Na lista de arquivos: renomear o nome exibido (o original é preservado), descrição opcional, mover para outra disciplina, substituir e excluir.
3. Na análise, nova seção **"Conteúdo identificado pela IA"** por arquivo: disciplina predominante, finalidade, assuntos encontrados (vários por arquivo, ex.: fundações, pilares, vigas, lajes), outras disciplinas presentes e grau de certeza. Classificações incertas aparecem como "Pendente de revisão".
4. O usuário pode corrigir disciplina/identificação de um arquivo já analisado sem perder arquivo nem histórico; isso reprocessa só os agentes afetados.
5. **Adicionar documentos a uma análise existente**: os novos arquivos são lidos e as disciplinas afetadas são reconsolidadas, sem apagar resultados válidos (usa o reprocessamento seletivo que já existe).

## O que muda nos agentes
- **Triagem passa a analisar todos os PDFs pelo conteúdo** (amostra de páginas espalhadas pelo documento, não só as 2 primeiras). O nome do arquivo é só uma pista. Se a disciplina detectada divergir da escolhida pelo usuário, gera pendência em vez de mover sozinho.
- **Leitor de página** deixa de receber o subtipo do upload; passa a identificar os conjuntos presentes na própria página (lista aberta, sem catálogo fechado) e registra conteúdos de outras disciplinas.
- **Consolidador** agrega os assuntos de todas as páginas no perfil do documento (o que alimenta a seção "Conteúdo identificado").
- **Coordenadores** recebem também trechos de documentos de outras disciplinas que contenham conteúdo da sua disciplina (cenário D), mantendo a fonte original.
- Regras mantidas: nada inventado, pendências para ausências, rastreio até arquivo/página, GPT da arquitetura atual, sem serviço novo de CAD; DWG sem PDF continua gerando pendência honesta.

## Compatibilidade
- Nada é apagado: documentos, análises, versões e vínculos com a obra continuam. Os campos antigos de tipo ficam guardados, só não aparecem mais no envio.
- Reprocessamentos continuam sem duplicar registros (mesma limpeza por agente atual).

## Testes
- Cenários A, C e F: rodar com o `Hidraulico_R01.pdf` de exemplo renomeado de forma genérica e enviado na disciplina errada, conferindo identificação e pendências.
- Cenário E: adicionar um segundo arquivo à mesma análise e verificar que o resultado anterior permanece.
- Cenários B e D dependem de PDFs reais com várias pranchas/disciplinas, que não temos; serão informados como não testados, a menos que você envie arquivos.
- Teste automático das regras de reclassificação (divergência gera pendência, correção manual preserva arquivo).

## Detalhes técnicos
- Migração aditiva em `analise_documentos`: `nome_exibicao text`, `descricao text`, `perfil jsonb` (disciplina_predominante, finalidade, assuntos[], disciplinas_secundarias[], confianca, pendente_revisao), `substituido_por uuid`. `tipo`/`tipo_documento_id` mantidos (deprecated no envio).
- `analise-ia.nova.tsx`: um `Campo` por disciplina; `ArquivoEnvio` com `nomeExibicao`/`descricao`; `tipoId=null`.
- `ia-api.ts`: `adicionarDocumentos(analiseId, arquivos)`, `atualizarDocumento` (renomear/descrição/disciplina), `substituirDocumento` (novo registro + `substituido_por`, antigo fora da leitura).
- `agentes.server.ts`: triagem com amostra de páginas e perfil; remover `Tipo:` dos prompts de leitura; schema de leitura ganha `conjuntos[]` e `outras_disciplinas[]`; consolidação grava `perfil`; coordenador inclui itens cross-disciplina.
- Correção de disciplina chama `agentesAfetados` para reprocessar leitura do documento + coordenadores envolvidos.
- Atualizar `AGENTS.md` com a regra "classificação vem do conteúdo; disciplina do upload é só ponto de partida".
