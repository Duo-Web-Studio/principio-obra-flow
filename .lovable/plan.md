# Compras e Notas Fiscais

Novo módulo dentro do sistema atual, usando a mesma sidebar, cards, tabelas, tipografia e cores já existentes. Nada do que já existe é alterado, exceto a inclusão do item no menu.

## Menu

Novo item na sidebar (e no menu inferior do celular), com ícone de recibo/nota, logo abaixo de "Compras": **Compras e Notas Fiscais**.

## Páginas

1. **Dashboard do módulo** — título "Compras e Notas Fiscais" com o texto "Centralize e organize as compras e documentos fiscais de todas as obras", cinco cards no topo (Compras no mês R$ 186.420,00 · Notas arquivadas 248 · Obras com movimentação 8 · Fornecedores 34 · Pendências 12) e os botões **Nova compra** e **Arquivar nota fiscal**.
   Abas: Visão geral · Compras · Notas fiscais · Fornecedores · Pendências.
   - Visão geral: gastos por obra, por setor, por categoria, evolução mensal e principais fornecedores (poucos gráficos, leitura clara) + alertas (compra sem nota há 5 dias, nota sem comprovante, compra aguardando entrega, nova compra na obra).
   - Compras: tabela com Data, Obra, Setor, Fornecedor, Descrição, Categoria, Valor, Nota fiscal, Status e menu de ações (visualizar, editar, arquivar documento, vincular etapa, marcar como pago, duplicar, excluir).
   - Notas fiscais: lista de documentos fiscais com status próprio.
   - Fornecedores: tabela com CNPJ, telefone, nº de compras, total comprado, última compra; ao abrir, o perfil do fornecedor com compras, notas, obras atendidas e documentos.
   - Pendências: tipo, obra, descrição, responsável, data, status e ação sugerida.

2. **Página da obra** — seleção da obra e cards (Total comprado, Notas fiscais, Fornecedores, Última compra, Pendências), lista de setores clicáveis com valor e nº de compras, e a área **Arquivo da Obra**: uma pasta digital com os setores e os documentos arquivados dentro de cada um.

3. **Página do setor** — apenas as compras e documentos daquele setor da obra.

4. **Detalhe da compra** — dados da compra, itens, totais, documentos relacionados, etapa vinculada, centro de custo e histórico de alterações.

## Formulários

- **Nova compra**: obra, setor, categoria, fornecedor (existente ou novo), descrição, data, valor, forma de pagamento, número da nota, número do pedido, centro de custo, etapa relacionada e observações; tabela de itens (descrição, quantidade, unidade, valor unitário, total) com subtotal, descontos, frete, outros custos e valor final calculados automaticamente.
- **Arquivar nota fiscal**: upload de PDF/JPG/PNG, campos obrigatórios (obra, setor, categoria, fornecedor, data, número, valor, documento) e vínculo opcional a uma compra existente.

## Busca, filtros e visualização

Busca por número da nota, fornecedor, produto, descrição, obra e número do pedido. Filtros por obra, setor, categoria, fornecedor, status, período, valor e tipo de documento. Ao clicar numa nota abre um painel lateral com todos os dados, o documento anexado, a compra relacionada e os itens.

## Status

Compras: Solicitada, Aprovada, Comprada, Aguardando entrega, Entregue, Pago, Cancelada.
Documentos: Arquivada, Pendente, Vinculada, Sem comprovante, Pagamento pendente, Conferida.
Ambos usam o mesmo estilo de etiqueta já usado no sistema.

## Dados da demonstração

4 obras (Residencial Jardim das Palmeiras, Edifício Central, Casa Alto da Serra, Reforma Comercial Centro), 12 fornecedores, 50 compras com itens, 40 notas fiscais, 13 setores, 11 categorias, centros de custo e pendências — nenhuma tela vazia.

## Responsividade

Tabelas com rolagem horizontal elegante no notebook/tablet e convertidas em cards no celular, seguindo o padrão já adotado nas telas de cronograma e compras.

## Detalhes técnicos

- `src/types/compras.ts`: Purchase, PurchaseItem, Invoice, PurchaseDocument, Supplier, Sector, PurchaseCategory, CostCenter, PurchaseHistoryEntry, Pendency — campos conforme especificado, com `etapaId` opcional para ligação ao cronograma e `plannedQuantity` reservado para o cruzamento futuro com a Análise IA.
- `src/data/compras-mock.ts`: dados fictícios determinísticos.
- `src/lib/compras-store.tsx`: provider isolado (montado ao lado do DemoProvider) com criação de compra, arquivamento de nota, vínculo de etapa, marcação de pagamento, duplicação, exclusão e registro automático de histórico.
- `src/components/compras/`: PurchaseTable, PurchaseCard, PurchaseForm, PurchaseItemsEditor, InvoiceArchiveDialog, InvoiceDetailSheet, DocumentCard, SupplierTable, SectorGrid, ObraArchive, PendencyList, PurchaseStatusBadge, DocumentStatusBadge, FiltersBar, SpendCharts.
- Rotas: `src/routes/compras-notas.index.tsx`, `compras-notas.obra.$obraId.tsx`, `compras-notas.obra.$obraId_.setor.$setorId.tsx`, `compras-notas.compra.$compraId.tsx`, `compras-notas.fornecedor.$fornecedorId.tsx` — cada uma com o próprio `head()`.
- Gráficos com o `chart` (Recharts) já presente em `src/components/ui`; uploads permanecem locais na demonstração (sem backend).
