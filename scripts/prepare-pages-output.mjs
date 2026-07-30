import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { resolve, sep } from "node:path";

const root = process.cwd();
const serverDirectory = resolve(root, "dist", "server");
const pagesDirectory = resolve(root, "dist", "client");
const workerEntry = resolve(pagesDirectory, "_worker.js");
const generatedWorkerConfig = resolve(serverDirectory, "wrangler.json");
const copiedWorkerConfig = resolve(pagesDirectory, "wrangler.json");
const generatedDeployConfig = resolve(root, ".wrangler", "deploy");

if (!generatedDeployConfig.startsWith(`${root}${sep}`)) {
  throw new Error("Refusing to clean a Wrangler path outside the project.");
}

await mkdir(pagesDirectory, { recursive: true });
await rm(workerEntry, { force: true });
await rm(generatedWorkerConfig, { force: true });
await rm(copiedWorkerConfig, { force: true });
await rm(generatedDeployConfig, { recursive: true, force: true });

for (const entry of await readdir(serverDirectory, { withFileTypes: true })) {
  const source = resolve(serverDirectory, entry.name);
  const target = resolve(
    pagesDirectory,
    entry.name === "index.js" ? "_worker.js" : entry.name,
  );
  await cp(source, target, {
    recursive: entry.isDirectory(),
    force: true,
  });
}

console.log("Cloudflare Pages output prepared in dist/client.");
