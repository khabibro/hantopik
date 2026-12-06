/**
 * Flat config for internal TS packages (no React, no Next): typescript-eslint recommended plus the
 * boundary rules. Usage: import { libraryConfig } from "@hantopik/eslint-config/library";
 */
import tseslint from "typescript-eslint";
import { boundaries } from "./boundaries.mjs";

/** @param {{ ignores?: string[] }} [options] extra ignore globs for the package */
export function libraryConfig({ ignores = [] } = {}) {
  return [
    { ignores: ["node_modules/**", "dist/**", ...ignores] },
    ...tseslint.configs.recommended,
    boundaries,
  ];
}
