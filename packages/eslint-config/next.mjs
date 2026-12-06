/**
 * Flat config for the Next.js apps: next/core-web-vitals + next/typescript (as each app used before
 * A1) plus the boundary rules. Usage in an app's eslint.config.mjs:
 *   import { nextConfig } from "@hantopik/eslint-config/next";
 *   export default nextConfig();
 */
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";
import { boundaries } from "./boundaries.mjs";

// Resolve eslint-config-next from this package, where it is a dependency.
const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

/** @param {{ ignores?: string[] }} [options] extra ignore globs for the app */
export function nextConfig({ ignores = [] } = {}) {
  return [
    { ignores: [".next/**", "node_modules/**", "next-env.d.ts", ...ignores] },
    ...compat.extends("next/core-web-vitals", "next/typescript"),
    boundaries,
  ];
}
