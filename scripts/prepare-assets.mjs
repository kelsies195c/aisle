// Copies browser-local OCR runtime assets (tesseract.js worker, LSTM WASM cores, and eng traineddata)
// into public/tesseract/ so OCR runs completely offline with zero runtime CDN requests.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const tess = path.join(root, "public", "tesseract");

fs.mkdirSync(path.join(tess, "core"), { recursive: true });
fs.mkdirSync(path.join(tess, "lang"), { recursive: true });

fs.copyFileSync(
  path.join(root, "node_modules/tesseract.js/dist/worker.min.js"),
  path.join(tess, "worker.min.js"),
);

const coreDir = path.join(root, "node_modules/tesseract.js-core");
let engines = 0;
for (const f of fs.readdirSync(coreDir)) {
  if (!/^tesseract-core.*lstm.*\.(wasm\.js|wasm)$/.test(f)) continue;
  fs.copyFileSync(path.join(coreDir, f), path.join(tess, "core", f));
  engines++;
}

fs.copyFileSync(
  path.join(root, "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"),
  path.join(tess, "lang", "eng.traineddata.gz"),
);

console.log(`[assets] tesseract OCR ready (${engines} engine files) -> public/tesseract/`);
