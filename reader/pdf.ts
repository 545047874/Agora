// PDF.js ships ESM and a dedicated worker. They are copied by Vite, never loaded from a CDN.
type Page = {
  getTextContent(): Promise<{
    items: Array<{ str?: string; hasEOL?: boolean }>;
  }>;
  getViewport(options: { scale: number }): { width: number; height: number };
  render(options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }): { promise: Promise<void>; cancel(): void };
  cleanup(): void;
};
export type Pdf = {
  numPages: number;
  getPage(n: number): Promise<Page>;
  destroy(): Promise<void>;
};
export async function openPdf(blob: Blob): Promise<Pdf> {
  const url = "/pdfjs/pdf.min.mjs";
  const lib = await import(/* @vite-ignore */ url);
  lib.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const task = lib.getDocument({
    data: await blob.arrayBuffer(),
    isEvalSupported: false,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
  });
  try {
    return await task.promise;
  } catch (e) {
    await task.destroy();
    throw e;
  }
}
export async function extract(file: File, progress: (msg: string) => void) {
  if (file.size > 50 * 1024 * 1024) throw Error("请选择 50 MB 以内的 PDF。");
  const pdf = await openPdf(file);
  try {
    const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      progress("正在解析第 " + n + " / " + pdf.numPages + " 页");
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      pages.push(
        items
          .map(
            (item) =>
              (item.str || "").replace(/[\u2F00-\u2FDF]/g, (c) =>
                c.normalize("NFKC"),
              ) + (item.hasEOL ? "\n" : ""),
          )
          .join("")
          .trim(),
      );
      page.cleanup();
    }
    const offsets: number[] = [];
    let body = "";
    for (const page of pages) {
      if (offsets.length) body += "\n\n";
      offsets.push(body.length);
      body += page;
    }
    return { body, offsets };
  } finally {
    await pdf.destroy();
  }
}
