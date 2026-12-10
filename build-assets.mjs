import {copyFile, mkdir, writeFile} from "node:fs/promises";

import {refundPack} from "./frozen-cases.mjs";

await mkdir("public/vendor", {recursive:true});
await Promise.all([
  writeFile("public/refund-benchmark.json",JSON.stringify(refundPack())),
  copyFile("node_modules/three/build/three.module.min.js","public/vendor/three.module.min.js"),
  copyFile("node_modules/three/LICENSE","public/vendor/three.LICENSE.txt")
]);
