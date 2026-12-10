import {copyFile, mkdir} from "node:fs/promises";

await mkdir("public/vendor", {recursive:true});
await Promise.all([
  copyFile("node_modules/three/build/three.module.min.js","public/vendor/three.module.min.js"),
  copyFile("node_modules/three/LICENSE","public/vendor/three.LICENSE.txt")
]);
