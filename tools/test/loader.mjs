// Test-only loader: resolve the browser import-map specifiers to the vendored three.js.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: pathToFileURL(path.join(ROOT, 'vendor/three/three.module.min.js')).href, shortCircuit: true };
  if (spec.startsWith('three/addons/')) return { url: pathToFileURL(path.join(ROOT, 'vendor/three', spec.slice(6))).href, shortCircuit: true };
  return next(spec, ctx);
}
