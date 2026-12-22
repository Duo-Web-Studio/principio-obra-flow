// Formatação compartilhada (o nome do arquivo é histórico: os dados de demonstração foram removidos,
// exceto o usuário fictício das telas de demonstração da Análise IA).

export const currentUser = {
  name: "Carlos Mendes",
  role: "Engenheiro Responsável",
  initials: "CM",
};

/** Reais sem centavos em valores redondos; com centavos quando houver (notas e itens de compra). */
export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });

export const formatNumber = (v: number) => v.toLocaleString("pt-BR");
