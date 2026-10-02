# Análise de Projetos IA — Entrega 2 (Fases 7 a 12)

Continua a partir da Entrega 1 (leitura página por página, consolidação por PDF e coordenadores por disciplina). Nada da base atual é removido: as tarefas retomáveis, versões, pendências, revisões, aprovação humana e o envio para a obra continuam iguais.

## Fluxo depois desta entrega

```text
Páginas -> Documentos -> Coordenadores por disciplina
   -> Integrador da obra (modelo único com todas as disciplinas)
   -> Compatibilizador entre disciplinas
   -> Decompositor construtivo (elemento -> serviços -> materiais)
   -> Quantificador com memória de cálculo
   -> Dependências -> Planejamento -> Cronograma -> Compras / Previsão
   -> Auditores (cobertura, técnico, rastreabilidade)
```

## Fase 7 — Modelo único da obra
- Novo agente **Integrador**: junta o resultado de todos os coordenadores num só modelo por pavimento e ambiente (ex.: "Banheiro social, 2º pav." mostra parede, piso, pontos hidráulicos, tomadas e iluminação juntos).
- Elementos iguais vindos de disciplinas diferentes são ligados, não duplicados.
- Nova aba **Obra integrada**: árvore Pavimento > Ambiente > Elementos de todas as disciplinas.

## Fase 8 — Compatibilização entre disciplinas
- Compatibilizador passa a cruzar o modelo integrado: ponto hidráulico sem ambiente, tomada em parede inexistente, prumada atravessando viga, divergência de cotas/áreas entre arquitetônico e estrutural, item do memorial sem correspondência no projeto.
- Cada conflito vira pendência com as fontes (documento/página) de ambos os lados e severidade.

## Fase 9 — Decompositor construtivo e quantificador
- **Decompositor**: transforma cada elemento em serviços e materiais (ex.: parede de alvenaria -> marcação, elevação, chapisco, reboco, pintura; blocos, argamassa, cimento).
- **Quantificador**: calcula quantidades com memória de cálculo visível (fórmula, medidas usadas, descontos de vãos, perdas) e marca cada valor como Extraído / Derivado por cálculo / Inferido.
- Medida ausente = quantidade "não identificada" + pendência; nunca é inventada.
- Nova aba **Quantitativos** com memória de cálculo por item e link para a fonte.

## Fase 10 — Dependências, planejamento e cronograma
- Dependências entre serviços (fundação antes de estrutura, tubulação embutida antes do reboco etc.) salvas como relações.
- Planejamento e cronograma passam a usar essas dependências e os quantitativos para sequência e duração.

## Fase 11 — Auditores
- **Cobertura**: toda página e todo elemento chegou ao modelo? O que ficou de fora vira pendência.
- **Técnico**: quantidades fora do esperado para a área da obra, materiais incompatíveis.
- **Rastreabilidade**: todo item tem fonte ou justificativa de cálculo/inferência.
- Resultado alimenta a confiança geral e o status "Completa" / "Concluída com pendências".

## Fase 12 — Comparação de revisões (R00 x R01)
- Ao enviar nova revisão de um documento, cria nova versão e compara: elementos adicionados, removidos e alterados.
- Propaga impactos: serviços, materiais, etapas e cronograma afetados ficam destacados.
- Nova aba **Comparar versões** com o diff e reprocessamento só dos agentes afetados.

## Detalhes técnicos
- `src/lib/ia/agentes.ts`: novos agentes `integrador`, `decompositor`, `quantificador`, `dependencias`, `auditor_cobertura`, `auditor_tecnico`, `auditor_rastreabilidade`, `comparador`; DAG atualizado (substitui `quantitativos` e `auditor` atuais, mantendo ids antigos legíveis nas versões existentes).
- Migração: `modelo_elementos` ganha `ambiente_ref`/`pavimento_ref` normalizados e `memoria_calculo jsonb`; `modelo_relacoes.tipo` passa a incluir `integra`, `conflita`, `decompoe`, `depende`; nova tabela `analise_comparacoes` (versao_base, versao_nova, diff jsonb, impactos jsonb) com GRANTs, RLS de equipe e tmp_anon_* enquanto o login estiver desligado.
- Agentes pesados (integrador, decompositor, quantificador) são incrementais por pavimento/disciplina, retornando `continuar`, para caber no limite de tempo por passo.
- `analise-ia.projeto.$id.tsx`: abas Obra integrada, Quantitativos, Comparar versões; aba Disciplinas permanece default.
- `enviarParaObra` passa a usar os quantitativos e dependências novos; continua idempotente.
- `AGENTS.md`: regra da hierarquia atualizada com a camada de integração.
- Teste E2E com o PDF hidráulico de exemplo + uma segunda revisão alterada para validar a comparação.

## Pontos de atenção
- Cada nova camada é mais uma rodada de IA: análises demoram e consomem mais créditos.
- Materiais/Compras/Notas Fiscais continuam com dados de exemplo; conectá-los aos materiais previstos fica para uma entrega seguinte.
