// Extração de texto de PDF no navegador, com marcadores de página para rastreabilidade.
export async function extrairTextoPdf(file: File): Promise<{ texto: string; paginas: number }> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const partes: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const linhas = content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
    partes.push(`[[PÁGINA ${i}]]\n${linhas.replace(/\s+/g, " ").trim()}`);
  }
  return { texto: partes.join("\n\n"), paginas: doc.numPages };
}
