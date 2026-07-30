import {
  cp,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, extname, resolve, sep } from "node:path";

const root = process.cwd();
const serverDirectory = resolve(root, "dist", "server");
const pagesDirectory = resolve(root, "dist", "client");
const workerEntry = resolve(pagesDirectory, "_worker.js");
const workerModuleEntry = resolve(pagesDirectory, "index.js");
const generatedWorkerConfig = resolve(serverDirectory, "wrangler.json");
const copiedWorkerConfig = resolve(pagesDirectory, "wrangler.json");
const generatedDeployConfig = resolve(root, ".wrangler", "deploy");
const assetReferencePattern = /["'(]\/?(assets\/[^"'()\s]+?\.(?:css|js|woff2?))/g;

async function listFiles(directory) {
  const files = [];

  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(path)));
    } else {
      files.push(path);
    }
  }

  return files;
}

function assetFamily(assetPath) {
  const extension = extname(assetPath);
  const stem = basename(assetPath, extension);
  const hashSeparator = stem.lastIndexOf("-");
  return `${hashSeparator === -1 ? stem : stem.slice(0, hashSeparator)}${extension}`;
}

async function ensureReferencedAssetsExist() {
  const files = await listFiles(pagesDirectory);
  const manifests = files.filter(
    (path) =>
      path.endsWith(".json") ||
      path.endsWith(".html") ||
      path.endsWith("__vite_rsc_assets_manifest.js") ||
      path === workerEntry ||
      path === workerModuleEntry,
  );
  const referencedAssets = new Set();

  for (const manifest of manifests) {
    const content = await readFile(manifest, "utf8");
    for (const match of content.matchAll(assetReferencePattern)) {
      referencedAssets.add(match[1]);
    }
  }

  const availableAssets = files
    .filter((path) => path.startsWith(`${resolve(pagesDirectory, "assets")}${sep}`))
    .map((path) => path.slice(pagesDirectory.length + 1).replaceAll(sep, "/"));

  for (const assetPath of referencedAssets) {
    const expectedPath = resolve(pagesDirectory, ...assetPath.split("/"));

    try {
      if ((await stat(expectedPath)).isFile()) {
        continue;
      }
    } catch {
      // Vinext may emit a server manifest with a different content hash than
      // the client asset on Linux. The matching file is aliased below.
    }

    const expectedFamily = assetFamily(assetPath);
    const candidates = availableAssets.filter(
      (candidate) =>
        dirname(candidate) === dirname(assetPath) &&
        assetFamily(candidate) === expectedFamily,
    );

    if (candidates.length !== 1) {
      throw new Error(
        `Missing build asset "${assetPath}" and found ${candidates.length} compatible files.`,
      );
    }

    const sourcePath = resolve(pagesDirectory, ...candidates[0].split("/"));
    await mkdir(dirname(expectedPath), { recursive: true });
    await cp(sourcePath, expectedPath, { force: true });
    console.log(`Created Pages asset alias: ${assetPath} -> ${candidates[0]}`);
  }
}

function contentTypeFor(assetPath) {
  const extension = extname(assetPath).toLowerCase();
  return (
    {
      ".css": "text/css; charset=utf-8",
      ".gif": "image/gif",
      ".ico": "image/x-icon",
      ".jpeg": "image/jpeg",
      ".jpg": "image/jpeg",
      ".js": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".png": "image/png",
      ".svg": "image/svg+xml",
      ".webp": "image/webp",
      ".woff": "font/woff",
      ".woff2": "font/woff2",
    }[extension] ?? "application/octet-stream"
  );
}

async function embedStaticAssetsInWorker() {
  const assetsDirectory = resolve(pagesDirectory, "assets");
  const assetFiles = await listFiles(assetsDirectory);
  const embeddedAssets = {};

  for (const assetFile of assetFiles) {
    const relativePath = assetFile
      .slice(pagesDirectory.length + 1)
      .replaceAll(sep, "/");
    embeddedAssets[`/${relativePath}`] = {
      body: (await readFile(assetFile)).toString("base64"),
      contentType: contentTypeFor(assetFile),
    };
  }

  const workerSource = await readFile(workerEntry, "utf8");
  const exportMarker = "export { worker_entry_default as default };";
  if (!workerSource.includes(exportMarker)) {
    throw new Error("Could not locate the generated Worker default export.");
  }

  const embeddedWorkerSource = workerSource.replace(
    exportMarker,
    `const __vigEmbeddedAssets = ${JSON.stringify(embeddedAssets)};
function __vigDecodeAsset(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
const __vigAppWorker = worker_entry_default;
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const asset = __vigEmbeddedAssets[url.pathname];
    if (asset) {
      return new Response(__vigDecodeAsset(asset.body), {
        headers: {
          "Cache-Control": "public, max-age=31536000, immutable",
          "Content-Type": asset.contentType,
        },
      });
    }
    return __vigAppWorker.fetch(request, env, ctx);
  },
};`,
  );

  await writeFile(workerEntry, embeddedWorkerSource);
  console.log(`Embedded ${assetFiles.length} static assets in the Pages Worker.`);
}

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

await ensureReferencedAssetsExist();
await embedStaticAssetsInWorker();

console.log("Cloudflare Pages output prepared in dist/client.");
