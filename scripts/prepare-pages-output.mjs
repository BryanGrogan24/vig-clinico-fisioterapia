import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { resolve, sep } from "node:path";

const root = process.cwd();
const serverDirectory = resolve(root, "dist", "server");
const pagesDirectory = resolve(root, "dist", "client");
const workerEntry = resolve(pagesDirectory, "_worker.js");
const workerModuleEntry = resolve(pagesDirectory, "index.js");
const generatedWorkerConfig = resolve(serverDirectory, "wrangler.json");
const copiedWorkerConfig = resolve(pagesDirectory, "wrangler.json");
const generatedDeployConfig = resolve(root, ".wrangler", "deploy");

if (!generatedDeployConfig.startsWith(`${root}${sep}`)) {
  throw new Error("Refusing to clean a Wrangler path outside the project.");
}

await mkdir(pagesDirectory, { recursive: true });
await rm(workerEntry, { force: true });
await rm(workerModuleEntry, { force: true });
await rm(generatedWorkerConfig, { force: true });
await rm(copiedWorkerConfig, { force: true });
await rm(generatedDeployConfig, { recursive: true, force: true });

for (const entry of await readdir(serverDirectory, { withFileTypes: true })) {
  const source = resolve(serverDirectory, entry.name);
  if (entry.name === "index.js") {
    await cp(source, workerEntry, { force: true });
    await cp(source, workerModuleEntry, { force: true });
    continue;
  }
  const target = resolve(pagesDirectory, entry.name);
  await cp(source, target, {
    recursive: entry.isDirectory(),
    force: true,
  });
}

console.log("Cloudflare Pages output prepared in dist/client.");
