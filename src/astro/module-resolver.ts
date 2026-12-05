import { stripComments } from "./config-parser";

export interface TsConfigPaths {
  baseUrl: string;
  paths: Record<string, string[]>;
}

export interface ImportBinding {
  localName: string;
  exportedName: string; // "*" for namespace import, "default" for default import
  specifier: string;
}

export interface ReExportBinding {
  exportedName: string; // "*" for `export * from '...'`
  sourceName: string;
  specifier: string;
}

function normalizePosixPath(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (stack.length > 0 && stack[stack.length - 1] !== "..") {
        stack.pop();
      }
    } else {
      stack.push(part);
    }
  }
  return stack.join("/");
}

function dirname(filePath: string): string {
  const clean = normalizePosixPath(filePath);
  const idx = clean.lastIndexOf("/");
  return idx >= 0 ? clean.slice(0, idx) : "";
}

/**
 * Parse JSONC `tsconfig.json` (with comments & trailing commas) to extract
 * `compilerOptions.baseUrl` and `compilerOptions.paths`.
 */
export function parseTsConfig(rawJsonc: string): TsConfigPaths {
  const withoutComments = stripComments(rawJsonc);
  const withoutTrailingCommas = withoutComments.replace(/,\s*([}\]])/g, "$1");
  try {
    const parsed = JSON.parse(withoutTrailingCommas) as {
      compilerOptions?: {
        baseUrl?: string;
        paths?: Record<string, string[]>;
      };
    };
    const baseUrl = normalizePosixPath(parsed.compilerOptions?.baseUrl ?? "");
    const paths = parsed.compilerOptions?.paths ?? {};
    return { baseUrl, paths };
  } catch {
    return { baseUrl: "", paths: {} };
  }
}

/**
 * Extract ES module imports from comment-stripped TypeScript/JavaScript source.
 */
export function extractModuleImports(cleanSource: string): Map<string, ImportBinding> {
  const bindings = new Map<string, ImportBinding>();
  const importRegex =
    /import\s+(type\s+)?([\s\S]*?)\s+from\s+(['"`])([^'"`]+)\3\s*;?/g;

  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(cleanSource)) !== null) {
    if (match[1]) continue; // skip `import type ...`
    const clause = match[2].trim();
    const specifier = match[4].trim();
    if (!clause || !specifier) continue;

    // Namespace import: `* as ns`
    const nsMatch = clause.match(/^\*\s+as\s+([A-Za-z_$][\w$]*)$/);
    if (nsMatch) {
      bindings.set(nsMatch[1], {
        localName: nsMatch[1],
        exportedName: "*",
        specifier,
      });
      continue;
    }

    // Split default import and `{ named }` block if both exist
    const braceStart = clause.indexOf("{");
    const braceEnd = clause.lastIndexOf("}");

    if (braceStart > 0) {
      const defaultPart = clause.slice(0, braceStart).replace(/,\s*$/, "").trim();
      if (/^[A-Za-z_$][\w$]*$/.test(defaultPart)) {
        bindings.set(defaultPart, {
          localName: defaultPart,
          exportedName: "default",
          specifier,
        });
      }
    } else if (braceStart < 0 && /^[A-Za-z_$][\w$]*$/.test(clause)) {
      bindings.set(clause, {
        localName: clause,
        exportedName: "default",
        specifier,
      });
      continue;
    }

    if (braceStart >= 0 && braceEnd > braceStart) {
      const namedBody = clause.slice(braceStart + 1, braceEnd);
      for (const rawItem of namedBody.split(",")) {
        const item = rawItem.trim();
        if (!item || /^type\s+/.test(item)) continue;
        const asMatch = item.match(/^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/);
        if (asMatch) {
          bindings.set(asMatch[2], {
            localName: asMatch[2],
            exportedName: asMatch[1],
            specifier,
          });
        } else if (/^[A-Za-z_$][\w$]*$/.test(item)) {
          bindings.set(item, {
            localName: item,
            exportedName: item,
            specifier,
          });
        }
      }
    }
  }

  return bindings;
}

/**
 * Extract re-exports (`export { a, b as c } from '...'` and `export * from '...'`)
 * and local export aliases (`export { localVar as exportedName }`).
 */
export function extractModuleExports(cleanSource: string): {
  exportAliases: Map<string, string>;
  reExports: ReExportBinding[];
  defaultExportExpr?: string;
} {
  const exportAliases = new Map<string, string>();
  const reExports: ReExportBinding[] = [];

  // Re-exports with `from`
  const reExportNamedRegex =
    /export\s+(?:type\s+)?\{([^}]+)\}\s+from\s+(['"`])([^'"`]+)\2\s*;?/g;
  let match: RegExpExecArray | null;
  while ((match = reExportNamedRegex.exec(cleanSource)) !== null) {
    const body = match[1];
    const specifier = match[3].trim();
    for (const rawItem of body.split(",")) {
      const item = rawItem.trim();
      if (!item || /^type\s+/.test(item)) continue;
      const asMatch = item.match(/^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/);
      if (asMatch) {
        reExports.push({
          sourceName: asMatch[1],
          exportedName: asMatch[2],
          specifier,
        });
      } else if (/^[A-Za-z_$][\w$]*$/.test(item)) {
        reExports.push({
          sourceName: item,
          exportedName: item,
          specifier,
        });
      }
    }
  }

  // `export * from '...'`
  const reExportStarRegex = /export\s+\*\s+from\s+(['"`])([^'"`]+)\1\s*;?/g;
  while ((match = reExportStarRegex.exec(cleanSource)) !== null) {
    reExports.push({
      sourceName: "*",
      exportedName: "*",
      specifier: match[2].trim(),
    });
  }

  // Local `export { a, b as c }` (no `from`)
  const localExportRegex = /export\s+\{([^}]+)\}(?!\s*from\b)\s*;?/g;
  while ((match = localExportRegex.exec(cleanSource)) !== null) {
    for (const rawItem of match[1].split(",")) {
      const item = rawItem.trim();
      if (!item || /^type\s+/.test(item)) continue;
      const asMatch = item.match(/^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/);
      if (asMatch) {
        exportAliases.set(asMatch[2], asMatch[1]);
      } else if (/^[A-Za-z_$][\w$]*$/.test(item)) {
        exportAliases.set(item, item);
      }
    }
  }

  // `export default ...`
  let defaultExportExpr: string | undefined;
  const defaultMatch = cleanSource.match(/export\s+default\s+([\s\S]+?)(?:;|\n|$)/);
  if (defaultMatch) {
    defaultExportExpr = defaultMatch[1].trim();
  }

  return { exportAliases, reExports, defaultExportExpr };
}

function expandExtensionCandidates(moduleBasePath: string): string[] {
  const clean = normalizePosixPath(moduleBasePath);
  if (!clean) return [];

  const candidates: string[] = [];
  const pushUnique = (p: string) => {
    if (p && !candidates.includes(p)) candidates.push(p);
  };

  if (/\.(?:ts|mts|tsx)$/i.test(clean)) {
    pushUnique(clean);
    return candidates;
  }

  if (/\.(?:js|mjs|jsx)$/i.test(clean)) {
    // ESM TypeScript often imports `./foo.js` when source file is `./foo.ts`
    const stem = clean.replace(/\.(?:js|mjs|jsx)$/i, "");
    pushUnique(`${stem}.ts`);
    pushUnique(`${stem}.mts`);
    pushUnique(clean);
    return candidates;
  }

  for (const ext of [".ts", ".mts", ".js", ".mjs"]) {
    pushUnique(`${clean}${ext}`);
  }
  for (const idx of ["/index.ts", "/index.mts", "/index.js", "/index.mjs"]) {
    pushUnique(`${clean}${idx}`);
  }

  return candidates;
}

/**
 * Resolve a module import specifier (`~/lib/foo`, `@/schemas/bar`, `./base`)
 * to ordered candidate repository file paths.
 */
export function resolveImportCandidatePaths(
  fromFilePath: string,
  specifier: string,
  tsConfig: TsConfigPaths
): string[] {
  const spec = specifier.trim();
  if (!spec) return [];

  // 1. Check tsconfig.json `paths` aliases
  for (const [pattern, targets] of Object.entries(tsConfig.paths)) {
    const starIdx = pattern.indexOf("*");
    if (starIdx >= 0) {
      const prefix = pattern.slice(0, starIdx);
      const suffix = pattern.slice(starIdx + 1);
      if (spec.startsWith(prefix) && spec.endsWith(suffix)) {
        const matched = spec.slice(prefix.length, spec.length - suffix.length);
        const candidates: string[] = [];
        for (const target of targets) {
          const replaced = target.replace("*", matched);
          const joined = tsConfig.baseUrl
            ? `${tsConfig.baseUrl}/${replaced}`
            : replaced;
          candidates.push(...expandExtensionCandidates(joined));
        }
        if (candidates.length > 0) return candidates;
      }
    } else if (spec === pattern) {
      const candidates: string[] = [];
      for (const target of targets) {
        const joined = tsConfig.baseUrl ? `${tsConfig.baseUrl}/${target}` : target;
        candidates.push(...expandExtensionCandidates(joined));
      }
      if (candidates.length > 0) return candidates;
    }
  }

  // 2. Relative imports `./` or `../`
  if (spec.startsWith("./") || spec.startsWith("../")) {
    const baseDir = dirname(fromFilePath);
    const combined = baseDir ? `${baseDir}/${spec}` : spec;
    return expandExtensionCandidates(combined);
  }

  // 3. Root-relative `/`
  if (spec.startsWith("/")) {
    return expandExtensionCandidates(spec.slice(1));
  }

  // 4. Common Astro aliases `~/` or `@/` when tsconfig.json is absent or inherited
  if (spec.startsWith("~/") || spec.startsWith("@/")) {
    const rest = spec.slice(2);
    const prefixBase = tsConfig.baseUrl ? `${tsConfig.baseUrl}/` : "";
    return [
      ...expandExtensionCandidates(`${prefixBase}src/${rest}`),
      ...expandExtensionCandidates(`${prefixBase}${rest}`),
    ];
  }

  // 5. baseUrl-relative bare path (skip known external packages like `astro:*`, `zod`)
  if (tsConfig.baseUrl && !spec.includes(":")) {
    return expandExtensionCandidates(`${tsConfig.baseUrl}/${spec}`);
  }

  return [];
}
