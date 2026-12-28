// Extração no navegador: texto e imagem de cada página, para leitura página por página.
import type { PDFPageProxy } from "pdfjs-dist";
import { ESCALA_RECORTE, gradeRecortes, LADO_MIN_RECORTE } from "./recortes";

export type RecorteExtraido = { blob: Blob; x: number; y: number; w: number; h: number; texto: string };
export type PaginaExtraida = { numero: number; texto: string; imagem: Blob | null; recortes: RecorteExtraido[] };


/** Limite de área do canvas grande (px): acima disso a escala dos recortes é reduzida. */
const AREA_MAX = 40_000_000;

const paraBlob = (canvas: HTMLCanvasElement) => new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));

/** Pranchas maiores que A3 ganham recortes ampliados, cada um com o texto que contém. */
async function renderizarRecortes(page: PDFPageProxy, itens: { str: string; transform: number[] }[]): Promise<RecorteExtraido[]> {
  const base = page.getViewport({ scale: 1 });
  if (Math.max(base.width, base.height) < LADO_MIN_RECORTE) return [];
  const escala = Math.min(ESCALA_RECORTE, Math.sqrt(AREA_MAX / (base.width * base.height)));
  const vp = page.getViewport({ scale: escala });
  const grande = document.createElement("canvas");
  grande.width = Math.round(vp.width);
  grande.height = Math.round(vp.height);
  const g = grande.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, grande.width, grande.height);
  await page.render({ canvasContext: g, viewport: vp, canvas: grande } as Parameters<typeof page.render>[0]).promise;
  const pontos = itens.filter((it) => it.str.trim()).map((it) => {
    const [x, y] = vp.convertToViewportPoint(it.transform[4]!, it.transform[5]!);
    return { x, y, str: it.str };
  });
  const out: RecorteExtraido[] = [];
  for (const r of gradeRecortes(grande.width, grande.height)) {
    const c = document.createElement("canvas");
    c.width = r.w;
    c.height = r.h;
    c.getContext("2d")!.drawImage(grande, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    const blob = await paraBlob(c);
    if (!blob) continue;
    const texto = pontos.filter((p) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h).map((p) => p.str).join(" ").replace(/\s+/g, " ").trim();
    out.push({ blob, ...r, texto });
  }
  grande.width = grande.height = 0;
  return out;
}

async function abrirPdf(dados: ArrayBuffer) {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs.getDocument({ data: new Uint8Array(dados) }).promise;
}

export async function extrairPaginasPdf(file: File | Blob, onPagina?: (n: number, total: number) => void, opts?: { soRecortes?: boolean }): Promise<PaginaExtraida[]> {
  const doc = await abrirPdf(await file.arrayBuffer());
  const out: PaginaExtraida[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    onPagina?.(i, doc.numPages);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const itens = content.items.filter((it): it is typeof it & { str: string; transform: number[] } => "str" in it);
    const texto = itens.map((it) => it.str).join(" ").replace(/\s+/g, " ").trim();
    let imagem: Blob | null = null;
    if (!opts?.soRecortes) {
      try {
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(3, 1600 / Math.max(base.width, base.height));
        const vp = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas } as Parameters<typeof page.render>[0]).promise;
        imagem = await paraBlob(canvas);
      } catch {
        imagem = null;
      }
    }
    let recortes: RecorteExtraido[] = [];
    try {
      recortes = await renderizarRecortes(page, itens);
    } catch {
      recortes = [];
    }
    out.push({ numero: i, texto, imagem, recortes });
  }
  return out;
}
