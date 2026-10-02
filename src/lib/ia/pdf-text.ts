// Extração no navegador: texto e imagem de cada página, para leitura página por página.
export type PaginaExtraida = { numero: number; texto: string; imagem: Blob | null };

export async function extrairPaginasPdf(file: File, onPagina?: (n: number, total: number) => void): Promise<PaginaExtraida[]> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out: PaginaExtraida[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    onPagina?.(i, doc.numPages);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const texto = content.items.map((it) => ("str" in it ? it.str : "")).join(" ").replace(/\s+/g, " ").trim();
    let imagem: Blob | null = null;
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
      imagem = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    } catch {
      imagem = null;
    }
    out.push({ numero: i, texto, imagem });
  }
  return out;
}
