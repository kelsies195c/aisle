import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { library } from "../src/lib/library";

const outDir = resolve(process.cwd(), "src/generated");
mkdirSync(outDir, { recursive: true });
const spec = library.toSpec();
writeFileSync(resolve(outDir, "spec.json"), JSON.stringify(spec, null, 2) + "\n", "utf8");
console.log(`Generated src/generated/spec.json (${Object.keys(spec.components).length} components)`);
