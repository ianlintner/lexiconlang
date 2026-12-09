import { open, realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { loadPack } from "./pack.js";
import { PackValidationError, type LoadedPack, type LoadPackOptions } from "./types.js";
import { MANIFEST_MAX_BYTES } from "./validate.js";

export interface LoadPackFileOptions extends LoadPackOptions {
  /** Trusted base directory; asset/dependency paths must stay inside it. */
  root?: string;
}

/** Node-only filesystem entry point. Kept out of the browser-safe main export. */
export async function loadPackFile(path: string, options: LoadPackFileOptions = {}): Promise<LoadedPack> {
  const root = resolve(options.root ?? ".");
  const file = resolve(root, path);
  const [realRoot, realFile] = await Promise.all([realpath(root).catch(() => root), realpath(file).catch(() => file)]);
  if (!isInside(realRoot, realFile)) throw new PackValidationError([{ code: "SCHEMA", pointer: "", message: `pack path escapes trusted root: ${path}` }]);
  const maxBytes = options.maxBytes ?? MANIFEST_MAX_BYTES;
  // Check the size before reading: an oversized or device file under the pack
  // root must never be loaded fully into memory.
  const handle = await open(realFile, "r");
  let text: string;
  try {
    const { size } = await handle.stat();
    if (size > maxBytes) {
      throw new PackValidationError([{ code: "LIMIT", pointer: "", message: `manifest exceeds ${maxBytes} bytes` }]);
    }
    text = await handle.readFile("utf8");
  } finally {
    await handle.close();
  }
  const resolver = options.resolver ?? {
    async resolve() { throw new PackValidationError([{ code: "DEPENDENCY", pointer: "/depends", message: "no resolver configured for pack dependencies" }]); },
    async readAsset() { throw new PackValidationError([{ code: "INTEGRITY", pointer: "", message: "no resolver configured for pack assets" }]); },
  };
  return loadPack(text, { ...options, resolver });
}

function isInside(root: string, path: string): boolean {
  return path === root || path.startsWith(root.endsWith(sep) ? root : root + sep);
}
