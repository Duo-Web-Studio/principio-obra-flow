# Abrir o documento que a IA analisou (Hidráulico)

Hoje a aba **Documentos** do resultado da análise só lista os arquivos (nome, tipo, disciplina, revisão, elementos, situação). Não é possível abrir nem baixar o projeto que foi enviado para a IA. Também não existe nenhum arquivo real por trás da lista — os oito documentos são apenas dados de demonstração.

## O que será feito

1. **Criar os arquivos de projeto da demonstração**, começando pelo hidráulico (`Hidraulico_R01.pdf`), com aparência de prancha técnica real: carimbo com obra, disciplina, revisão e data, planta dos dois pavimentos com a rede de água fria e esgoto, cotas, legenda de tubulações e peças, e uma folha de quantitativos. O mesmo modelo serve depois para as outras disciplinas.

2. **Tornar cada linha da lista de documentos clicável.** Ao clicar, abre uma janela com:
   - visualização do documento página a página;
   - dados do arquivo (tipo, tamanho, revisão, disciplina, situação);
   - o que a IA extraiu dele: elementos identificados, materiais e serviços ligados àquele documento, com a confiança de cada um;
   - botões **Abrir em nova aba** e **Baixar**.

3. **Filtro por disciplina na aba Documentos**, para achar rapidamente o hidráulico quando a obra tiver muitos arquivos.

4. **Ligar as origens já existentes ao documento.** Onde hoje aparece "Projeto hidráulico · HID-02 · pág. 2", o clique passa a abrir o documento na janela acima.

Quando a análise for usada com arquivos enviados por você, a mesma janela mostra o arquivo real enviado — nenhuma mudança extra será necessária.

## Detalhes técnicos

- Geração do PDF de demonstração com ReportLab; arquivo salvo em `public/projetos-demo/` e referenciado por `AnalysisDocument.fileUrl` (campo novo, opcional, em `src/types/analysis.ts`).
- Novo componente `src/components/analise/DocumentViewer.tsx` (Dialog + `<iframe>` para PDF; para DWG, prévia SVG simulada já existente + aviso de formato CAD, sem visualizador nativo).
- Aba Documentos em `src/routes/analise-ia.$analiseId.tsx` recebe o filtro de disciplina e o estado do documento selecionado.
- `SourceReference` ganha callback opcional para abrir o documento correspondente.
- Sem alterações em outras telas, dados ou identidade visual.
