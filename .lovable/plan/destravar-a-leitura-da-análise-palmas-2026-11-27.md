# Destravar a leitura da "Análise Palmas"

## O que está acontecendo (verificado)
- A análise está na etapa de leitura: 4 páginas validadas, 2 em erro, 2 presas em "lendo" desde 04:05. Nenhuma etapa seguinte começou.
- O processamento automático foi derrubado duas vezes (04:09 e 04:14) com "excedeu o limite de processamento do servidor". Ele lê 4 páginas ao mesmo tempo e recebe as respostas da IA em pedaços, refazendo a montagem do resultado a cada pedaço. Com pranchas densas (ex.: planta de forma com dezenas de vigas), isso estoura o limite e mata tudo no meio.
- Quando isso acontece, as páginas ficam em "lendo" e só voltam a ser tentadas depois de 6 minutos. Como cada nova tentativa cai no mesmo problema, a leitura parece parada.
- As 2 páginas em erro gastaram as 3 tentativas ("Leitura/Revisão sem resultado válido"): a resposta veio cortada ou vazia para pranchas muito cheias.

## O que vou mudar
1. **Respostas da IA de uma vez só**: trocar o recebimento em pedaços por resposta completa, eliminando o trabalho repetido que estoura o limite.
2. **Menos páginas por rodada**: ler 2 páginas por vez (em vez de 4) e rodar no máximo 2 etapas em paralelo.
3. **Retomada rápida das páginas**: página presa em "lendo"/"revisando" volta a ser tentada em ~2 minutos (não 6).
4. **Pranchas densas**: se a leitura vier cortada, tentar de novo pedindo a resposta em partes (itens divididos por grupo), em vez de desistir.
5. **Botão "Tentar novamente"** nas páginas em erro, na tela da análise, para recolocar essas páginas na fila sem refazer as já validadas.
6. Depois de publicado, as 2 páginas em erro da Palmas voltam para a fila e a análise continua sozinha.

## O que não muda
Modelos de IA, limite de gasto, pausa/retomada e edições manuais continuam iguais.

## Detalhes técnicos
- `ai.server.ts`: usar `generateText` + `Output.object` (sem streaming/partial parsing); manter fallback `NoObjectGeneratedError`.
- `agentes.server.ts`: `PAG_LOTE=2`, `TRAVADA_MS` de página = 2 min; em `!r` na leitura, segunda tentativa com `maxOutputTokens` maior e instrução de dividir em lotes.
- `passo.server.ts`: `PARALELO=2`.
- Server fn `retentarPaginas(analiseId)` reseta páginas `erro` → `pendente`, `tentativas=0`; reabre a tarefa `leitura` se já concluída.
- Validar com teste unitário existente + checar logs do servidor após próxima execução (usa créditos da análise que você já iniciou).
