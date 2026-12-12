import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { refundPack } from "./frozen-cases.mjs";

await mkdir("public/vendor", { recursive: true });
await Promise.all([
  writeFile("public/refund-benchmark.json", JSON.stringify(refundPack())),
  build({
    entryPoints: ["scene/main.js"],
    outfile: "public/vendor/village.js",
    bundle: true,
    format: "esm",
    target: "es2020",
    minify: true,
    legalComments: "eof",
  }),
  copyFile("node_modules/@babylonjs/core/license.md", "public/vendor/babylon.LICENSE.txt"),
  copyFile("node_modules/three/LICENSE", "public/vendor/three.LICENSE.txt"),
]);
