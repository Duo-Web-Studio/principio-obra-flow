import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type StatusExec = "Concluído" | "Em andamento" | "Não iniciado" | "Planejado";
export type StatusObra = "Concluída" | "Em andamento" | "Planejada";

export interface ServicoView {
  id: string;
  etapaId: string;
  nome: string;
  inicio: string | null; // ISO
  fim: string | null;
  progresso: number;
  responsavel: string;
  quantidade: string;
  ordem: number;
  status: StatusExec;
  removidoRevisao: boolean;
  daAnalise: boolean;
}

export interface EtapaView {
  id: string;
  obraId: string;
  numero: number;
  nome: string;
  responsavel: string;
  ordem: number;
  inicioManual: string | null;
  fimManual: string | null;
  inicio: string | null; // ISO efetivo
  fim: string | null;
  progresso: number;
  previsto: number;
  status: StatusExec;
  servicos: ServicoView[];
}

export interface ObraView {
  id: string;
  nome: string;
  local: string;
  tipo: string;
  area: string;
  inicio: string | null;
  previsao: string | null;
  responsavel: string;
  custoPrevisto: number;
  imagemPath: string | null;
  imagem: string;
  arquivada: boolean;
  progresso: number;
  previsto: number;
  status: StatusObra;
  etapas: EtapaView[];
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const fmtDate = (iso: string | null | undefined) => (iso ? iso.split("-").reverse().join("/") : "—");

const dayMs = 86400000;
const toMs = (iso: string) => new Date(`${iso}T00:00:00`).getTime();

function expectedPct(inicio: string | null, fim: string | null, today: string) {
  if (!inicio || !fim) return 0;
  const s = toMs(inicio);
  const f = toMs(fim) + dayMs;
  const t = toMs(today);
  if (t <= s) return 0;
  if (t >= f) return 100;
  return Math.round(((t - s) / (f - s)) * 100);
}

function statusExec(progresso: number, inicio: string | null, today: string): StatusExec {
  if (progresso >= 100) return "Concluído";
  if (progresso > 0) return "Em andamento";
  if (inicio && inicio > today) return "Planejado";
  return "Não iniciado";
}

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

type ObraRow = Tables<"obras"> & { etapas: (Tables<"etapas"> & { servicos: Tables<"servicos">[] })[] };

export function buildObra(row: ObraRow, imagem: string): ObraView {
  const today = todayISO();
  const etapas: EtapaView[] = [...row.etapas]
    .sort((a, b) => a.ordem - b.ordem || a.created_at.localeCompare(b.created_at))
    .map((e, i) => {
      const servicos: ServicoView[] = [...e.servicos]
        .sort((a, b) => a.ordem - b.ordem || a.created_at.localeCompare(b.created_at))
        .map((s) => ({
          id: s.id,
          etapaId: e.id,
          nome: s.nome,
          inicio: s.inicio,
          fim: s.fim,
          progresso: s.progresso,
          responsavel: s.responsavel,
          quantidade: s.quantidade,
          ordem: s.ordem,
          status: statusExec(s.progresso, s.inicio, today),
          removidoRevisao: s.removido_revisao,
          daAnalise: !!s.origem_analise_id,
        }));
      const inicios = servicos.map((s) => s.inicio).filter(Boolean) as string[];
      const fins = servicos.map((s) => s.fim).filter(Boolean) as string[];
      const inicio = e.inicio ?? (inicios.length ? inicios.sort()[0]! : null);
      const fim = e.fim ?? (fins.length ? fins.sort().at(-1)! : null);
      const progresso = avg(servicos.map((s) => s.progresso));
      const previsto = servicos.length ? avg(servicos.map((s) => expectedPct(s.inicio, s.fim, today))) : expectedPct(inicio, fim, today);
      return {
        id: e.id,
        obraId: row.id,
        numero: i + 1,
        nome: e.nome,
        responsavel: e.responsavel,
        ordem: e.ordem,
        inicioManual: e.inicio,
        fimManual: e.fim,
        inicio,
        fim,
        progresso,
        previsto,
        status: statusExec(progresso, inicio, today),
        servicos,
      };
    });
  const progresso = avg(etapas.map((e) => e.progresso));
  const previsto = avg(etapas.map((e) => e.previsto));
  const status: StatusObra =
    etapas.length && progresso >= 100 ? "Concluída" : progresso > 0 || (row.inicio && row.inicio <= today) ? "Em andamento" : "Planejada";
  return {
    id: row.id,
    nome: row.nome,
    local: row.local,
    tipo: row.tipo,
    area: row.area,
    inicio: row.inicio,
    previsao: row.previsao,
    responsavel: row.responsavel,
    custoPrevisto: Number(row.custo_previsto),
    imagemPath: row.imagem_url,
    imagem,
    arquivada: row.arquivada,
    progresso,
    previsto,
    status,
    etapas,
  };
}

async function fetchObras(): Promise<ObraView[]> {
  const { data, error } = await supabase
    .from("obras")
    .select("*, etapas(*, servicos(*))")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as ObraRow[];
  const paths = rows.map((r) => r.imagem_url).filter(Boolean) as string[];
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data: signed } = await supabase.storage.from("obras-capas").createSignedUrls(paths, 60 * 60 * 6);
    signed?.forEach((s) => s.path && s.signedUrl && urls.set(s.path, s.signedUrl));
  }
  return rows.map((r) => buildObra(r, r.imagem_url ? urls.get(r.imagem_url) ?? "" : ""));
}

export const obrasQuery = queryOptions({ queryKey: ["obras"], queryFn: fetchObras, staleTime: 30_000 });

export const invalidateObras = (qc: QueryClient) => qc.invalidateQueries({ queryKey: ["obras"] });

const check = <T,>(res: { error: { message: string } | null; data?: T | null }) => {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
};

export interface ObraInput {
  nome: string;
  local: string;
  tipo: string;
  area: string;
  inicio: string | null;
  previsao: string | null;
  responsavel: string;
  custo_previsto: number;
}

export async function uploadCapa(file: File) {
  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("obras-capas").upload(path, file, { contentType: file.type });
  if (error) throw new Error(error.message);
  return path;
}

export async function createObra(input: ObraInput, capa?: File | null) {
  const imagem_url = capa ? await uploadCapa(capa) : null;
  const { data: u } = await supabase.auth.getUser();
  return check<{ id: string }>(
    await supabase.from("obras").insert({ ...input, imagem_url, created_by: u.user?.id ?? null }).select("id").single(),
  );
}

export async function updateObra(id: string, input: Partial<ObraInput> & { arquivada?: boolean }, capa?: File | null) {
  const patch: Partial<ObraInput> & { arquivada?: boolean; imagem_url?: string } = { ...input };
  if (capa) patch.imagem_url = await uploadCapa(capa);
  check(await supabase.from("obras").update(patch).eq("id", id));
}

export async function deleteObra(id: string) {
  check(await supabase.from("obras").delete().eq("id", id));
}

export interface EtapaInput {
  nome: string;
  responsavel: string;
  inicio: string | null;
  fim: string | null;
}

export async function createEtapa(obraId: string, ordem: number, input: EtapaInput) {
  check(await supabase.from("etapas").insert({ obra_id: obraId, ordem, ...input }));
}
export async function updateEtapa(id: string, input: Partial<EtapaInput>) {
  check(await supabase.from("etapas").update(input).eq("id", id));
}
export async function deleteEtapa(id: string) {
  check(await supabase.from("etapas").delete().eq("id", id));
}
export async function reorderEtapas(ids: string[]) {
  await Promise.all(ids.map((id, i) => supabase.from("etapas").update({ ordem: i }).eq("id", id).then(check)));
}

export interface ServicoInput {
  nome: string;
  inicio: string | null;
  fim: string | null;
  progresso: number;
  responsavel: string;
  quantidade: string;
}
export async function createServico(etapaId: string, ordem: number, input: ServicoInput) {
  check(await supabase.from("servicos").insert({ etapa_id: etapaId, ordem, ...input }));
}
export async function updateServico(id: string, input: Partial<ServicoInput>) {
  check(await supabase.from("servicos").update({ ...input, editado_manual: true, removido_revisao: false }).eq("id", id));
}
export async function deleteServico(id: string) {
  check(await supabase.from("servicos").delete().eq("id", id));
}

export const materiaisObraQuery = (obraId: string) =>
  queryOptions({
    queryKey: ["obras", "materiais", obraId],
    queryFn: async () => check<Tables<"obra_materiais_previstos">[]>(await supabase.from("obra_materiais_previstos").select("*").eq("obra_id", obraId).order("material")),
  });

export const ultimaSincObraQuery = (obraId: string) =>
  queryOptions({
    queryKey: ["obras", "sinc", obraId],
    queryFn: async () =>
      check<(Tables<"obra_sincronizacoes"> & { analises: { nome: string } | null }) | null>(
        await supabase.from("obra_sincronizacoes").select("*, analises(nome)").eq("obra_id", obraId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ),
  });

export const movimentosObraQuery = (obraId: string) =>
  queryOptions({
    queryKey: ["obras", "estoque", obraId],
    queryFn: async () => check<Tables<"estoque_movimentos">[]>(await supabase.from("estoque_movimentos").select("*").eq("obra_id", obraId).order("data", { ascending: false })),
  });

export type TipoMovimento = "entrada" | "saida" | "descarte";

export async function registrarMovimento(input: { obra_id: string; material: string; unidade: string; tipo: TipoMovimento; quantidade: number; data: string; observacao: string; servico_id?: string | null }) {
  check(await supabase.from("estoque_movimentos").insert(input));
}

/** Uso de material num serviço: quantidade utilizada (saída) e descartada (perda), num só registro de tela. */
export async function registrarConsumoServico(input: { obra_id: string; servico_id: string; material: string; unidade: string; utilizado: number; descartado: number; data: string; observacao: string }) {
  const base = { obra_id: input.obra_id, servico_id: input.servico_id, material: input.material, unidade: input.unidade, data: input.data, observacao: input.observacao };
  const linhas = [
    ...(input.utilizado > 0 ? [{ ...base, tipo: "saida", quantidade: input.utilizado }] : []),
    ...(input.descartado > 0 ? [{ ...base, tipo: "descarte", quantidade: input.descartado }] : []),
  ];
  if (!linhas.length) throw new Error("Informe a quantidade utilizada ou descartada.");
  check(await supabase.from("estoque_movimentos").insert(linhas));
}

export async function deleteMovimento(id: string) {
  check(await supabase.from("estoque_movimentos").delete().eq("id", id));
}

// ---- Levantamento de materiais (manual ou vindo da Análise IA) ----
export type MaterialPrevistoRow = Tables<"obra_materiais_previstos">;

export interface MaterialLevantamentoInput {
  material: string;
  unidade: string;
  quantidade: number;
  etapa_id: string | null;
  etapa: string;
  servico_id: string | null;
  memoria_calculo: string;
  perda: number;
  comprar_ate: string | null;
}

export const invalidateMateriais = (qc: QueryClient, obraId: string) => qc.invalidateQueries({ queryKey: ["obras", "materiais", obraId] });

export async function createMaterialPrevisto(obraId: string, input: MaterialLevantamentoInput) {
  check(await supabase.from("obra_materiais_previstos").insert({ ...input, obra_id: obraId, editado_manual: true }));
}

/** Ajuste à mão: a linha deixa de pertencer à análise (a sincronização não a apaga nem recria por cima). */
export async function updateMaterialPrevisto(id: string, input: MaterialLevantamentoInput) {
  check(await supabase.from("obra_materiais_previstos").update({ ...input, editado_manual: true, origem_analise_id: null }).eq("id", id));
}

export async function deleteMaterialPrevisto(id: string) {
  check(await supabase.from("obra_materiais_previstos").delete().eq("id", id));
}
