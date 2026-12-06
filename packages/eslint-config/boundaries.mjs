/**
 * Monorepo boundary rules (docs/architecture/monorepo-boundaries.md): apps never import from each
 * other, and packages never import from apps. Shared code moves to a package once two consumers need it.
 */
const message =
  "Apps never import from another app, and packages never import from apps " +
  "(docs/architecture/monorepo-boundaries.md). Move shared code to packages/*.";

export const boundaries = {
  name: "hantopik/boundaries",
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          { group: ["**/apps/**", "hantopik-web", "hantopik-web/**", "hantopik-admin", "hantopik-admin/**"], message },
          // A relative path that climbs out of one app into a sibling app, e.g. ../../admin/lib/x.
          { regex: "^(\\.\\./)+(web|admin|api)(/|$)", message },
        ],
      },
    ],
  },
};
