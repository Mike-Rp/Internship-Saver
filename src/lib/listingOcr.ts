/// <reference types="vite/client" />
import { createWorker, OEM, PSM } from "tesseract.js";
import { listingHints } from "./listingText";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import english from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";

export async function readListingText(
  images: string[],
  signal: AbortSignal,
  progress: (index: number) => void,
) {
  signal.throwIfAborted();
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    langPath: english.slice(0, english.lastIndexOf("/")),
    workerPath,
    corePath,
    workerBlobURL: false,
    cacheMethod: "none",
    errorHandler: () => {},
  });
  const stop = () => void worker.terminate();
  signal.addEventListener("abort", stop);
  try {
    signal.throwIfAborted();
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    const pages: string[] = [];
    for (const [index, image] of images.entries()) {
      signal.throwIfAborted();
      progress(index);
      const text = (await worker.recognize(image)).data.text.trim();
      if (text && !pages.includes(text)) pages.push(text);
    }
    const text = pages.join("\n");
    const hints = listingHints(text);
    if (hints.title && !hints.organization && images.length && !signal.aborted) {
      // Retry small, underlined company names with a larger, single-block header.
      try {
        const source = new Image();
        source.src = images[0];
        await source.decode();
        const header = document.createElement("canvas");
        const height = Math.min(source.height, Math.round(source.width * 0.38));
        header.width = Math.min(source.width * 2, 2800);
        header.height = Math.round((height * header.width) / source.width);
        const ctx = header.getContext("2d");
        if (ctx && !signal.aborted) {
          ctx.drawImage(source, 0, 0, source.width, height, 0, 0, header.width, header.height);
          await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
          const retry = listingHints((await worker.recognize(header)).data.text);
          if (retry.organization) return text + "\nCompany: " + retry.organization;
        }
      } catch {
        signal.throwIfAborted();
        // Keep the first pass if the optional header scan fails.
      }
    }
    return text;
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
