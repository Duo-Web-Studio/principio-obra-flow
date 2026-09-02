# Trocar favicon para um "P" da Princípio

## Objetivo
Substituir o favicon padrão da Lovable por um ícone com a letra "P", usando a identidade visual da Princípio Construtora, para que a aba do navegador exiba o marca própria.

## Passos

1. Gerar um ícone quadrado (512×512) com a letra "P" em branco ou laranja (#FD5902) sobre fundo escuro (#050505), tipografia Barlow Condensed, estilo minimalista e arredondado.
2. Redimensionar para 64×64 com padding, salvando em `public/favicon.png`.
3. Atualizar `src/routes/__root.tsx` trocando o link de `/favicon.ico` para `/favicon.png`.
4. Remover o arquivo antigo `public/favicon.ico`.

## Arquivos afetados
- `public/favicon.png` (novo)
- `public/favicon.ico` (removido)
- `src/routes/__root.tsx` (link do favicon)

## Validação
- Recarregar a aba do preview e confirmar que o ícone da aba mudou para o "P".
- Verificar que não há erro 404 no favicon.
