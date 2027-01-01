import {
  cpSync,
  writeFileSync,
  readdirSync,
  readFileSync,
  existsSync,
} from "node:fs";
import { createHash } from "node:crypto";
cpSync("src", "dist", { recursive: true });
for (const file of [
  "jsbarcode/dist/JsBarcode.all.min.js",
  "lucide/dist/umd/lucide.min.js",
  "tesseract.js/dist/tesseract.min.js",
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
]) {
  cpSync("node_modules/" + file, "dist/" + file.split("/").pop());
}
for (const dep of ["jsbarcode", "lucide", "tesseract.js", "tesseract.js-core"])
  for (const name of ["LICENSE", "LICENSE.md", "LICENSE.txt"]) {
    const p = "node_modules/" + dep + "/" + name;
    if (existsSync(p)) cpSync(p, "dist/" + dep + "-license.txt");
  }
const files = readdirSync("dist").filter((x) => x !== "sw.js");
const hash = createHash("sha256");
for (const x of files) hash.update(readFileSync("dist/" + x));
writeFileSync(
  "dist/sw.js",
  'const version="scanpost-' +
    hash.digest("hex").slice(0, 12) +
    '",files=' +
    JSON.stringify(["./", ...files]) +
    ";\n" +
    readFileSync("src/sw.js"),
);
