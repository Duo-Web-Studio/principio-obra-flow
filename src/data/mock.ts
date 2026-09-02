import obraAurora from "@/assets/obra-aurora.jpg";
import obraHorizonte from "@/assets/obra-horizonte.jpg";
import obraValeVerde from "@/assets/obra-vale-verde.jpg";

/** Data de referência da demo (HOJE) */
export const TODAY = new Date(2026, 11, 2); // 02/12/2026

export const currentUser = {
  name: "Carlos Mendes",
  role: "Engenheiro Responsável",
  initials: "CM",
};

export type ObraStatus = "Em andamento" | "Concluída" | "Planejada";

export interface Obra {
  id: string;
  nome: string;
  local: string;
  tipo: string;
  area: string;
  inicio: string;
  previsao: string;
  responsavel: string;
  progresso: number;
  status: ObraStatus;
  imagem: string;
  custoPrevisto: number;
  materiaisPrevistos: number;
  comprasRealizadas: number;
  previsto: number;
}

export const obras: Obra[] = [
  {
    id: "residencial-aurora",
    nome: "Residencial Aurora",
    local: "Rio Verde - GO",
    tipo: "Edifício Residencial",
    area: "4.850 m²",
    inicio: "10/08/2026",
    previsao: "15/07/2027",
    responsavel: "Eng. Carlos Mendes",
    progresso: 32,
    previsto: 34,
    status: "Em andamento",
    imagem: obraAurora,
    custoPrevisto: 3480000,
    materiaisPrevistos: 1240000,
    comprasRealizadas: 486500,
  },
  {
    id: "edificio-horizonte",
    nome: "Edifício Horizonte",
    local: "Goiânia - GO",
    tipo: "Edifício Residencial",
    area: "12.300 m²",
    inicio: "02/03/2026",
    previsao: "30/09/2027",
    responsavel: "Eng. Mariana Costa",
    progresso: 68,
    previsto: 66,
    status: "Em andamento",
    imagem: obraHorizonte,
    custoPrevisto: 9850000,
    materiaisPrevistos: 3620000,
    comprasRealizadas: 2480000,
  },
  {
    id: "casa-vale-verde",
    nome: "Casa Vale Verde",
    local: "Jataí - GO",
    tipo: "Residência Unifamiliar",
    area: "420 m²",
    inicio: "15/01/2026",
    previsao: "20/08/2026",
    responsavel: "Eng. Carlos Mendes",
    progresso: 100,
    previsto: 100,
    status: "Concluída",
    imagem: obraValeVerde,
    custoPrevisto: 1120000,
    materiaisPrevistos: 410000,
    comprasRealizadas: 418200,
  },
];

export type EtapaStatus = "Concluído" | "Em andamento" | "Não iniciado" | "Planejado";

export interface Servico {
  id: string;
  nome: string;
  inicio: string;
  fim: string;
  progresso: number;
  responsavel: string;
  quantidade: string;
  status: EtapaStatus;
}

export interface Etapa {
  id: string;
  numero: number;
  nome: string;
  progresso: number;
  status: EtapaStatus;
  responsavel: string;
  inicio: string; // ISO
  fim: string; // ISO
  materiaisPrevistos: number;
  servicos: Servico[];
}

export const etapas: Etapa[] = [
  {
    id: "preliminares",
    numero: 1,
    nome: "Serviços preliminares",
    progresso: 100,
    status: "Concluído",
    responsavel: "Equipe de Canteiro",
    inicio: "2026-08-10",
    fim: "2026-08-28",
    materiaisPrevistos: 28400,
    servicos: [
      { id: "prel-1", nome: "Limpeza do terreno", inicio: "10/08/2026", fim: "14/08/2026", progresso: 100, responsavel: "Equipe de Canteiro", quantidade: "1.900 m²", status: "Concluído" },
      { id: "prel-2", nome: "Instalação do canteiro", inicio: "15/08/2026", fim: "22/08/2026", progresso: 100, responsavel: "Equipe de Canteiro", quantidade: "1 un", status: "Concluído" },
      { id: "prel-3", nome: "Locação da obra", inicio: "23/08/2026", fim: "28/08/2026", progresso: 100, responsavel: "Topografia", quantidade: "1.250 m²", status: "Concluído" },
    ],
  },
  {
    id: "fundacao",
    numero: 2,
    nome: "Fundação",
    progresso: 100,
    status: "Concluído",
    responsavel: "Equipe de Fundação",
    inicio: "2026-08-24",
    fim: "2026-09-30",
    materiaisPrevistos: 186000,
    servicos: [
      { id: "fund-1", nome: "Escavação de sapatas", inicio: "24/08/2026", fim: "05/09/2026", progresso: 100, responsavel: "Equipe de Fundação", quantidade: "48 un", status: "Concluído" },
      { id: "fund-2", nome: "Armação e concretagem", inicio: "06/09/2026", fim: "22/09/2026", progresso: 100, responsavel: "Equipe de Fundação", quantidade: "186 m³", status: "Concluído" },
      { id: "fund-3", nome: "Vigas baldrame", inicio: "20/09/2026", fim: "30/09/2026", progresso: 100, responsavel: "Equipe de Fundação", quantidade: "92 m", status: "Concluído" },
    ],
  },
  {
    id: "estrutura",
    numero: 3,
    nome: "Estrutura",
    progresso: 78,
    status: "Em andamento",
    responsavel: "Equipe de Estrutura",
    inicio: "2026-09-28",
    fim: "2026-12-20",
    materiaisPrevistos: 412000,
    servicos: [
      { id: "estr-1", nome: "Pilares e vigas térreo", inicio: "28/09/2026", fim: "18/10/2026", progresso: 100, responsavel: "Equipe de Estrutura", quantidade: "64 m³", status: "Concluído" },
      { id: "estr-2", nome: "Laje 1º pavimento", inicio: "19/10/2026", fim: "08/11/2026", progresso: 100, responsavel: "Equipe de Estrutura", quantidade: "1.210 m²", status: "Concluído" },
      { id: "estr-3", nome: "Laje 2º pavimento", inicio: "09/11/2026", fim: "30/11/2026", progresso: 92, responsavel: "Equipe de Estrutura", quantidade: "1.210 m²", status: "Em andamento" },
      { id: "estr-4", nome: "Laje 3º pavimento", inicio: "01/12/2026", fim: "20/12/2026", progresso: 20, responsavel: "Equipe de Estrutura", quantidade: "1.210 m²", status: "Em andamento" },
    ],
  },
  {
    id: "alvenaria",
    numero: 4,
    nome: "Alvenaria",
    progresso: 34,
    status: "Em andamento",
    responsavel: "Equipe de Alvenaria",
    inicio: "2026-11-21",
    fim: "2027-01-18",
    materiaisPrevistos: 92400,
    servicos: [
      { id: "alv-terreo", nome: "Alvenaria térreo", inicio: "21/11/2026", fim: "30/11/2026", progresso: 100, responsavel: "Equipe de Alvenaria", quantidade: "260 m²", status: "Concluído" },
      { id: "alv-1", nome: "Alvenaria 1º pavimento", inicio: "28/11/2026", fim: "10/12/2026", progresso: 72, responsavel: "Equipe de Alvenaria", quantidade: "275 m²", status: "Em andamento" },
      { id: "alv-2", nome: "Alvenaria 2º pavimento", inicio: "08/12/2026", fim: "20/12/2026", progresso: 0, responsavel: "Equipe de Alvenaria", quantidade: "275 m²", status: "Planejado" },
      { id: "alv-3", nome: "Alvenaria 3º pavimento", inicio: "21/12/2026", fim: "18/01/2027", progresso: 0, responsavel: "Equipe de Alvenaria", quantidade: "275 m²", status: "Não iniciado" },
    ],
  },
  {
    id: "eletrica",
    numero: 5,
    nome: "Instalações elétricas",
    progresso: 12,
    status: "Em andamento",
    responsavel: "Equipe Elétrica",
    inicio: "2026-11-25",
    fim: "2027-02-10",
    materiaisPrevistos: 148000,
    servicos: [
      { id: "ele-1", nome: "Infraestrutura embutida lajes", inicio: "25/11/2026", fim: "10/12/2026", progresso: 45, responsavel: "Equipe Elétrica", quantidade: "2.400 m", status: "Em andamento" },
      { id: "ele-2", nome: "Instalação elétrica térreo", inicio: "14/12/2026", fim: "28/12/2026", progresso: 0, responsavel: "Equipe Elétrica", quantidade: "1.450 m", status: "Planejado" },
      { id: "ele-3", nome: "Instalação elétrica pavimentos", inicio: "02/01/2027", fim: "10/02/2027", progresso: 0, responsavel: "Equipe Elétrica", quantidade: "4.200 m", status: "Não iniciado" },
    ],
  },
  {
    id: "hidraulica",
    numero: 6,
    nome: "Instalações hidráulicas",
    progresso: 8,
    status: "Em andamento",
    responsavel: "Equipe Hidráulica",
    inicio: "2026-11-28",
    fim: "2027-02-15",
    materiaisPrevistos: 132000,
    servicos: [
      { id: "hid-1", nome: "Prumadas de esgoto", inicio: "28/11/2026", fim: "12/12/2026", progresso: 30, responsavel: "Equipe Hidráulica", quantidade: "180 m", status: "Em andamento" },
      { id: "hid-2", nome: "Instalação hidráulica térreo", inicio: "18/12/2026", fim: "08/01/2027", progresso: 0, responsavel: "Equipe Hidráulica", quantidade: "280 m", status: "Planejado" },
    ],
  },
  {
    id: "cobertura",
    numero: 7,
    nome: "Cobertura",
    progresso: 0,
    status: "Não iniciado",
    responsavel: "Equipe de Cobertura",
    inicio: "2026-12-23",
    fim: "2027-01-25",
    materiaisPrevistos: 96000,
    servicos: [
      { id: "cob-1", nome: "Impermeabilização cobertura", inicio: "23/12/2026", fim: "06/01/2027", progresso: 0, responsavel: "Equipe de Cobertura", quantidade: "1.210 m²", status: "Planejado" },
      { id: "cob-2", nome: "Estrutura metálica e telhas", inicio: "07/01/2027", fim: "25/01/2027", progresso: 0, responsavel: "Equipe de Cobertura", quantidade: "1.320 m²", status: "Não iniciado" },
    ],
  },
  {
    id: "revestimentos",
    numero: 8,
    nome: "Revestimentos",
    progresso: 0,
    status: "Não iniciado",
    responsavel: "Equipe de Acabamento",
    inicio: "2027-01-12",
    fim: "2027-02-28",
    materiaisPrevistos: 84000,
    servicos: [
      { id: "rev-1", nome: "Chapisco e reboco interno", inicio: "12/01/2027", fim: "10/02/2027", progresso: 0, responsavel: "Equipe de Acabamento", quantidade: "3.900 m²", status: "Não iniciado" },
      { id: "rev-2", nome: "Revestimento cerâmico", inicio: "01/02/2027", fim: "28/02/2027", progresso: 0, responsavel: "Equipe de Acabamento", quantidade: "1.480 m²", status: "Não iniciado" },
    ],
  },
  {
    id: "pintura",
    numero: 9,
    nome: "Pintura",
    progresso: 0,
    status: "Não iniciado",
    responsavel: "Equipe de Pintura",
    inicio: "2027-02-08",
    fim: "2027-02-28",
    materiaisPrevistos: 38000,
    servicos: [
      { id: "pin-1", nome: "Massa corrida e selador", inicio: "08/02/2027", fim: "18/02/2027", progresso: 0, responsavel: "Equipe de Pintura", quantidade: "3.900 m²", status: "Não iniciado" },
      { id: "pin-2", nome: "Pintura acrílica", inicio: "19/02/2027", fim: "28/02/2027", progresso: 0, responsavel: "Equipe de Pintura", quantidade: "3.900 m²", status: "Não iniciado" },
    ],
  },
  {
    id: "acabamentos",
    numero: 10,
    nome: "Acabamentos",
    progresso: 0,
    status: "Não iniciado",
    responsavel: "Equipe de Acabamento",
    inicio: "2027-02-15",
    fim: "2027-02-28",
    materiaisPrevistos: 23200,
    servicos: [
      { id: "aca-1", nome: "Esquadrias e louças", inicio: "15/02/2027", fim: "28/02/2027", progresso: 0, responsavel: "Equipe de Acabamento", quantidade: "124 un", status: "Não iniciado" },
    ],
  },
];

export interface MaterialEtapa {
  material: string;
  previsto: string;
  disponivel: string;
  necessidade: string;
  quantidadeNum: number;
  disponivelNum: number;
}

export const materiaisAlvenaria2: MaterialEtapa[] = [
  { material: "Bloco cerâmico", previsto: "3.850 un", disponivel: "1.200 un", necessidade: "2.650 un", quantidadeNum: 3850, disponivelNum: 1200 },
  { material: "Cimento CP II", previsto: "42 sacos", disponivel: "18 sacos", necessidade: "24 sacos", quantidadeNum: 42, disponivelNum: 18 },
  { material: "Areia média", previsto: "7,5 m³", disponivel: "2,5 m³", necessidade: "5 m³", quantidadeNum: 7.5, disponivelNum: 2.5 },
  { material: "Argamassa", previsto: "36 sacos", disponivel: "12 sacos", necessidade: "24 sacos", quantidadeNum: 36, disponivelNum: 12 },
];

export type MaterialStatus = "Disponível" | "Planejar" | "Comprar" | "Comprado";

export interface MaterialPlan {
  id: string;
  nome: string;
  etapa: string;
  etapaId: string;
  servicoId: string;
  diasParaNecessidade: number;
  previsto: string;
  estoque: string;
  comprar: string;
  status: MaterialStatus;
  unidade: string;
  precoMedio: string;
  consumoMensal: string;
  historico: { data: string; fornecedor: string; quantidade: string; valor: string }[];
  etapasRelacionadas: string[];
}

export const materiais: MaterialPlan[] = [
  {
    id: "bloco-ceramico",
    nome: "Bloco cerâmico 14x19x29",
    etapa: "Alvenaria 2º pavimento",
    etapaId: "alvenaria",
    servicoId: "alv-2",
    diasParaNecessidade: 6,
    previsto: "3.850 un",
    estoque: "1.200 un",
    comprar: "2.650 un",
    status: "Comprar",
    unidade: "un",
    precoMedio: "R$ 2,18 / un",
    consumoMensal: "≈ 6.400 un / mês",
    etapasRelacionadas: ["Alvenaria térreo", "Alvenaria 1º pavimento", "Alvenaria 2º pavimento", "Alvenaria 3º pavimento"],
    historico: [
      { data: "18/11/2026", fornecedor: "Cerâmica Rio Verde", quantidade: "4.000 un", valor: "R$ 8.720" },
      { data: "02/11/2026", fornecedor: "Cerâmica Rio Verde", quantidade: "4.200 un", valor: "R$ 9.030" },
    ],
  },
  {
    id: "cimento-cp2",
    nome: "Cimento CP II 50 kg",
    etapa: "Alvenaria 2º pavimento",
    etapaId: "alvenaria",
    servicoId: "alv-2",
    diasParaNecessidade: 6,
    previsto: "42 sacos",
    estoque: "18 sacos",
    comprar: "24 sacos",
    status: "Comprar",
    unidade: "sacos",
    precoMedio: "R$ 38,90 / saco",
    consumoMensal: "≈ 110 sacos / mês",
    etapasRelacionadas: ["Estrutura", "Alvenaria", "Revestimentos"],
    historico: [
      { data: "20/11/2026", fornecedor: "Constrular", quantidade: "120 sacos", valor: "R$ 4.668" },
      { data: "28/10/2026", fornecedor: "Center Material", quantidade: "150 sacos", valor: "R$ 5.700" },
      { data: "05/10/2026", fornecedor: "Constrular", quantidade: "150 sacos", valor: "R$ 5.850" },
    ],
  },
  {
    id: "areia-media",
    nome: "Areia média lavada",
    etapa: "Alvenaria 2º pavimento",
    etapaId: "alvenaria",
    servicoId: "alv-2",
    diasParaNecessidade: 6,
    previsto: "7,5 m³",
    estoque: "2,5 m³",
    comprar: "5 m³",
    status: "Comprar",
    unidade: "m³",
    precoMedio: "R$ 128,00 / m³",
    consumoMensal: "≈ 22 m³ / mês",
    etapasRelacionadas: ["Fundação", "Estrutura", "Alvenaria", "Revestimentos"],
    historico: [
      { data: "15/11/2026", fornecedor: "Areial Santa Luzia", quantidade: "12 m³", valor: "R$ 1.536" },
    ],
  },
  {
    id: "argamassa",
    nome: "Argamassa de assentamento",
    etapa: "Alvenaria 2º pavimento",
    etapaId: "alvenaria",
    servicoId: "alv-2",
    diasParaNecessidade: 6,
    previsto: "36 sacos",
    estoque: "12 sacos",
    comprar: "24 sacos",
    status: "Comprar",
    unidade: "sacos",
    precoMedio: "R$ 24,50 / saco",
    consumoMensal: "≈ 90 sacos / mês",
    etapasRelacionadas: ["Alvenaria", "Revestimentos"],
    historico: [
      { data: "19/11/2026", fornecedor: "Casa do Construtor", quantidade: "60 sacos", valor: "R$ 1.470" },
    ],
  },
  {
    id: "cabo-25",
    nome: "Cabo flexível 2,5 mm²",
    etapa: "Instalação elétrica térreo",
    etapaId: "eletrica",
    servicoId: "ele-2",
    diasParaNecessidade: 12,
    previsto: "1.450 m",
    estoque: "500 m",
    comprar: "950 m",
    status: "Planejar",
    unidade: "m",
    precoMedio: "R$ 2,85 / m",
    consumoMensal: "≈ 1.800 m / mês",
    etapasRelacionadas: ["Instalação elétrica térreo", "Instalação elétrica pavimentos"],
    historico: [
      { data: "22/11/2026", fornecedor: "Eletro Goiás", quantidade: "500 m", valor: "R$ 1.425" },
    ],
  },
  {
    id: "eletroduto",
    nome: "Eletroduto corrugado 25 mm",
    etapa: "Instalação elétrica térreo",
    etapaId: "eletrica",
    servicoId: "ele-2",
    diasParaNecessidade: 12,
    previsto: "800 m",
    estoque: "800 m",
    comprar: "0",
    status: "Comprado",
    unidade: "m",
    precoMedio: "R$ 1,90 / m",
    consumoMensal: "≈ 900 m / mês",
    etapasRelacionadas: ["Instalação elétrica térreo"],
    historico: [{ data: "22/11/2026", fornecedor: "Eletro Goiás", quantidade: "800 m", valor: "R$ 1.520" }],
  },
  {
    id: "tubo-pvc-50",
    nome: "Tubo PVC esgoto 50 mm",
    etapa: "Instalação hidráulica térreo",
    etapaId: "hidraulica",
    servicoId: "hid-2",
    diasParaNecessidade: 16,
    previsto: "280 m",
    estoque: "300 m",
    comprar: "0",
    status: "Disponível",
    unidade: "m",
    precoMedio: "R$ 11,40 / m",
    consumoMensal: "≈ 240 m / mês",
    etapasRelacionadas: ["Prumadas de esgoto", "Instalação hidráulica térreo"],
    historico: [{ data: "10/11/2026", fornecedor: "Hidro Center", quantidade: "300 m", valor: "R$ 3.420" }],
  },
  {
    id: "manta-asfaltica",
    nome: "Manta asfáltica 4 mm",
    etapa: "Impermeabilização cobertura",
    etapaId: "cobertura",
    servicoId: "cob-1",
    diasParaNecessidade: 21,
    previsto: "1.300 m²",
    estoque: "0 m²",
    comprar: "1.300 m²",
    status: "Planejar",
    unidade: "m²",
    precoMedio: "R$ 34,00 / m²",
    consumoMensal: "—",
    etapasRelacionadas: ["Impermeabilização cobertura"],
    historico: [],
  },
];

export interface PrevisaoConsumo {
  materialId: string;
  nome: string;
  estoqueAtual: number;
  consumo30d: number;
  estoqueMinimo: number;
  unidade: string;
  diasAteMinimo: number;
  serie: { dia: string; estoque: number; consumo: number }[];
}

function buildSerie(estoque: number, consumoDia: number, dias = 30) {
  const serie: { dia: string; estoque: number; consumo: number }[] = [];
  let e = estoque;
  let acc = 0;
  for (let d = 0; d <= dias; d += 3) {
    serie.push({ dia: d === 0 ? "Hoje" : `+${d}d`, estoque: Math.max(0, Math.round(e)), consumo: Math.round(acc) });
    e -= consumoDia * 3;
    acc += consumoDia * 3;
  }
  return serie;
}

export const previsoesConsumo: PrevisaoConsumo[] = [
  { materialId: "cimento-cp2", nome: "Cimento CP II", estoqueAtual: 128, consumo30d: 86, estoqueMinimo: 50, unidade: "sacos", diasAteMinimo: 24, serie: buildSerie(128, 86 / 30) },
  { materialId: "bloco-ceramico", nome: "Bloco cerâmico", estoqueAtual: 1200, consumo30d: 6400, estoqueMinimo: 2000, unidade: "un", diasAteMinimo: 0, serie: buildSerie(1200, 6400 / 30) },
  { materialId: "areia-media", nome: "Areia média", estoqueAtual: 2.5, consumo30d: 22, estoqueMinimo: 6, unidade: "m³", diasAteMinimo: 0, serie: buildSerie(2.5, 22 / 30) },
  { materialId: "cabo-25", nome: "Cabo 2,5 mm²", estoqueAtual: 500, consumo30d: 1450, estoqueMinimo: 300, unidade: "m", diasAteMinimo: 5, serie: buildSerie(500, 1450 / 30) },
];

export type PedidoStatus = "Necessidade identificada" | "Cotação" | "Aprovado" | "Comprado" | "Recebido";
export const pedidoColunas: PedidoStatus[] = ["Necessidade identificada", "Cotação", "Aprovado", "Comprado", "Recebido"];

export interface Fornecedor {
  nome: string;
  valor: number;
  prazo: string;
}

export interface Pedido {
  id: string;
  numero: string;
  etapa: string;
  itens: { nome: string; quantidade: string }[];
  necessarioAte: string;
  dataPrevista: string;
  status: PedidoStatus;
  fornecedores: Fornecedor[];
  fornecedorEscolhido?: string;
  valor?: number;
  novo?: boolean;
}

export const pedidos: Pedido[] = [
  {
    id: "p023",
    numero: "#023",
    etapa: "Alvenaria 2º pavimento",
    itens: [
      { nome: "Bloco cerâmico", quantidade: "3.850 un" },
      { nome: "Cimento CP II", quantidade: "42 sacos" },
      { nome: "Areia média", quantidade: "7,5 m³" },
      { nome: "Argamassa", quantidade: "36 sacos" },
    ],
    necessarioAte: "05/12/2026",
    dataPrevista: "04/12/2026",
    status: "Cotação",
    fornecedores: [
      { nome: "Constrular", valor: 14820, prazo: "2 dias" },
      { nome: "Casa do Construtor", valor: 15240, prazo: "1 dia" },
      { nome: "Center Material", valor: 14570, prazo: "2 dias" },
    ],
  },
  {
    id: "p022",
    numero: "#022",
    etapa: "Laje 3º pavimento",
    itens: [
      { nome: "Aço CA-50 10 mm", quantidade: "2.400 kg" },
      { nome: "Concreto usinado 30 MPa", quantidade: "58 m³" },
    ],
    necessarioAte: "03/12/2026",
    dataPrevista: "03/12/2026",
    status: "Aprovado",
    fornecedorEscolhido: "Aço Forte",
    valor: 48200,
    fornecedores: [
      { nome: "Aço Forte", valor: 48200, prazo: "3 dias" },
      { nome: "Gerdau Distribuição", valor: 49800, prazo: "5 dias" },
    ],
  },
  {
    id: "p021",
    numero: "#021",
    etapa: "Instalação elétrica",
    itens: [
      { nome: "Cabos flexíveis", quantidade: "500 m" },
      { nome: "Eletrodutos", quantidade: "800 m" },
      { nome: "Caixas 4x2", quantidade: "180 un" },
    ],
    necessarioAte: "25/11/2026",
    dataPrevista: "22/11/2026",
    status: "Comprado",
    fornecedorEscolhido: "Eletro Goiás",
    valor: 3860,
    fornecedores: [
      { nome: "Eletro Goiás", valor: 3860, prazo: "1 dia" },
      { nome: "Center Material", valor: 4120, prazo: "2 dias" },
    ],
  },
  {
    id: "p020",
    numero: "#020",
    etapa: "Prumadas de esgoto",
    itens: [
      { nome: "Tubo PVC 50 mm", quantidade: "300 m" },
      { nome: "Tubo PVC 100 mm", quantidade: "120 m" },
      { nome: "Conexões diversas", quantidade: "1 lote" },
    ],
    necessarioAte: "12/11/2026",
    dataPrevista: "10/11/2026",
    status: "Recebido",
    fornecedorEscolhido: "Hidro Center",
    valor: 6140,
    fornecedores: [{ nome: "Hidro Center", valor: 6140, prazo: "2 dias" }],
  },
  {
    id: "p019",
    numero: "#019",
    etapa: "Alvenaria 1º pavimento",
    itens: [
      { nome: "Bloco cerâmico", quantidade: "4.000 un" },
      { nome: "Argamassa", quantidade: "60 sacos" },
    ],
    necessarioAte: "20/11/2026",
    dataPrevista: "18/11/2026",
    status: "Recebido",
    fornecedorEscolhido: "Cerâmica Rio Verde",
    valor: 10190,
    fornecedores: [{ nome: "Cerâmica Rio Verde", valor: 10190, prazo: "2 dias" }],
  },
];

export const evolucaoFisica = [
  { mes: "Ago", executado: 5, previsto: 5 },
  { mes: "Set", executado: 12, previsto: 13 },
  { mes: "Out", executado: 21, previsto: 22 },
  { mes: "Nov", executado: 32, previsto: 34 },
  { mes: "Dez", executado: null, previsto: 42 },
  { mes: "Jan", executado: null, previsto: 53 },
  { mes: "Fev", executado: null, previsto: 61 },
];

export const proximasEtapas = [
  { nome: "Alvenaria 2º pavimento", dias: 6, etapaId: "alvenaria", servicoId: "alv-2" },
  { nome: "Instalação elétrica térreo", dias: 12, etapaId: "eletrica", servicoId: "ele-2" },
  { nome: "Impermeabilização cobertura", dias: 21, etapaId: "cobertura", servicoId: "cob-1" },
];

export const insights = [
  { id: 1, texto: "4 materiais precisam ser comprados nos próximos 15 dias.", to: "/materiais" },
  { id: 2, texto: "A etapa de alvenaria possui 68% dos materiais necessários disponíveis.", to: "/etapas" },
  { id: 3, texto: "O estoque de cimento pode atingir o nível mínimo em 24 dias.", to: "/materiais" },
  { id: 4, texto: "A obra está 2% abaixo do avanço físico previsto.", to: "/acompanhamento" },
];

export const projetos = [
  { id: "arq", nome: "Projeto Arquitetônico", arquivo: "arquitetonico_residencial_aurora.pdf", tamanho: "18,4 MB", status: "Processado", data: "12/08/2026" },
  { id: "est", nome: "Projeto Estrutural", arquivo: "estrutural_residencial_aurora.pdf", tamanho: "26,1 MB", status: "Processado", data: "12/08/2026" },
  { id: "ele", nome: "Projeto Elétrico", arquivo: "eletrico_residencial_aurora.pdf", tamanho: "9,7 MB", status: "Processado", data: "14/08/2026" },
  { id: "hid", nome: "Projeto Hidrossanitário", arquivo: "hidraulico_residencial_aurora.pdf", tamanho: "11,2 MB", status: "Processado", data: "14/08/2026" },
];

export const acompanhamentoEtapas = [
  { nome: "Estrutura", previsto: 80, realizado: 78, etapaId: "estrutura" },
  { nome: "Alvenaria", previsto: 38, realizado: 34, etapaId: "alvenaria" },
  { nome: "Instalações", previsto: 12, realizado: 12, etapaId: "eletrica" },
];

export const previstoRealizadoMateriais = [
  { nome: "Cimento CP II", previsto: 320, consumido: 342, unidade: "sacos", serie: [40, 52, 61, 70, 58, 61] },
  { nome: "Bloco cerâmico", previsto: 12000, consumido: 11450, unidade: "un", serie: [0, 0, 1800, 3900, 3150, 2600] },
  { nome: "Aço CA-50", previsto: 18400, consumido: 18120, unidade: "kg", serie: [2400, 5200, 4100, 3800, 2620, 0] },
  { nome: "Areia média", previsto: 96, consumido: 104, unidade: "m³", serie: [12, 22, 24, 20, 14, 12] },
];

export const relatorios = [
  { id: "andamento", titulo: "Relatório de andamento da obra", descricao: "Avanço físico, etapas em execução e desvios do cronograma.", atualizado: "Hoje, 07:40" },
  { id: "materiais", titulo: "Relatório de materiais", descricao: "Quantitativos previstos, estoque atual e necessidades futuras.", atualizado: "Hoje, 07:40" },
  { id: "compras", titulo: "Relatório de compras", descricao: "Pedidos por status, fornecedores e valores contratados.", atualizado: "Ontem, 18:12" },
  { id: "previsto", titulo: "Relatório previsto x realizado", descricao: "Comparativo de avanço e consumo de materiais.", atualizado: "Ontem, 18:12" },
  { id: "financeiro", titulo: "Relatório financeiro da obra", descricao: "Custo previsto, comprometido e realizado por etapa.", atualizado: "30/11/2026" },
];

export const buscaResultados = [
  { tipo: "Etapa", titulo: "Alvenaria 2º pavimento", detalhe: "Início em 6 dias · 275 m²", to: "/obras/residencial-aurora/etapas/alvenaria/alv-2" },
  { tipo: "Material", titulo: "Cimento CP II", detalhe: "18 sacos em estoque · comprar 24", to: "/materiais" },
  { tipo: "Compra", titulo: "Pedido #023", detalhe: "Alvenaria 2º pavimento · Cotação", to: "/compras" },
  { tipo: "Etapa", titulo: "Estrutura", detalhe: "78% concluído", to: "/etapas" },
  { tipo: "Material", titulo: "Bloco cerâmico 14x19x29", detalhe: "1.200 un em estoque", to: "/materiais" },
  { tipo: "Obra", titulo: "Residencial Aurora", detalhe: "Rio Verde - GO · 32%", to: "/obras/residencial-aurora" },
];

export const notificacoes = [
  { id: 1, titulo: "Alvenaria do 2º pavimento inicia em 6 dias", detalhe: "4 materiais precisam ser comprados", tempo: "há 12 min", lida: false },
  { id: 2, titulo: "Pedido #022 aprovado", detalhe: "Aço Forte · R$ 48.200", tempo: "há 2 h", lida: false },
  { id: 3, titulo: "Cimento próximo do estoque mínimo", detalhe: "Previsão: 24 dias", tempo: "ontem", lida: true },
];

export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export const formatNumber = (v: number) => v.toLocaleString("pt-BR");
