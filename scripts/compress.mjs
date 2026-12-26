// Makes a small Brotli (.br) and gzip (.gz) copy of each text file in the built site, once, at build time.
// The server sends the small copy to browsers that accept it (preCompressed in server/app.ts), so pages
// load faster on phones without the server compressing anything while visitors wait.
// Uses only Node's built-in zlib: nothing to install.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const TEXT = new Set([".html", ".js", ".css", ".svg", ".json", ".xml", ".txt", ".webmanifest", ".ico"]);
const MIN_BYTES = 1024;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

const root = resolve(process.argv[2] ?? "dist/web");
let count = 0;
let before = 0;
let after = 0;
for (const path of files(root)) {
  if (!TEXT.has(extname(path)) || statSync(path).size < MIN_BYTES) continue;
  const data = readFileSync(path);
  const br = brotliCompressSync(data, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: data.length },
  });
  const gz = gzipSync(data, { level: 9 });
  // Only keep a copy that's actually smaller.
  if (br.length < data.length) writeFileSync(`${path}.br`, br);
  if (gz.length < data.length) writeFileSync(`${path}.gz`, gz);
  count++;
  before += data.length;
  after += Math.min(br.length, data.length);
}
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`compressed ${count} files: ${kb(before)} -> ${kb(after)} with Brotli`);
