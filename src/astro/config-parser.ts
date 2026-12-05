import type { AstroCollectionDef, AstroSchemaField, SchemaFieldType } from "../types";
import {
  extractModuleExports,
  extractModuleImports,
  parseTsConfig,
  resolveImportCandidatePaths,
  type ImportBinding,
  type ReExportBinding,
  type TsConfigPaths,
} from "./module-resolver";

/**
 * Strip JS/TS single-line and multi-line comments while preserving strings and template literals.
 */
export function stripComments(source: string): string {
  let out = "";
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    // String or template literal
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      out += ch;
      i++;
      while (i < len) {
        const c = source[i];
        out += c;
        if (c === "\\" && i + 1 < len) {
          out += source[i + 1];
          i += 2;
          continue;
        }
        if (c === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    // Line comment
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < len && source[i] !== "\n") {
        i++;
      }
      continue;
    }

    // Block comment
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < len && !(source[i] === "*" && source[i + 1] === "/")) {
        i++;
      }
      i += 2;
      out += " ";
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

/**
 * Find the matching closing delimiter index starting at openIdx (`{`, `(`, `[`).
 */
function findMatchingDelimiter(text: string, openIdx: number): number {
  const openChar = text[openIdx];
  const closeChar = openChar === "{" ? "}" : openChar === "(" ? ")" : "]";
  let depth = 0;
  let i = openIdx;

  while (i < text.length) {
    const ch = text[i];
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      i++;
      while (i < text.length) {
        if (text[i] === "\\" && i + 1 < text.length) {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
    i++;
  }
  return -1;
}

/**
 * Split top-level comma-separated entries inside an object/array/argument list,
 * respecting nested {}, (), [], and string literals.
 */
function splitTopLevel(content: string, separator = ","): string[] {
  const parts: string[] = [];
  let depthBrace = 0;
  let depthParen = 0;
  let depthBracket = 0;
  let start = 0;
  let i = 0;

  while (i < content.length) {
    const ch = content[i];
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      i++;
      while (i < content.length) {
        if (content[i] === "\\" && i + 1 < content.length) {
          i += 2;
          continue;
        }
        if (content[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }

    if (ch === "{") depthBrace++;
    else if (ch === "}") depthBrace--;
    else if (ch === "(") depthParen++;
    else if (ch === ")") depthParen--;
    else if (ch === "[") depthBracket++;
    else if (ch === "]") depthBracket--;
    else if (
      ch === separator &&
      depthBrace === 0 &&
      depthParen === 0 &&
      depthBracket === 0
    ) {
      const slice = content.slice(start, i).trim();
      if (slice) parts.push(slice);
      start = i + 1;
    }
    i++;
  }

  const tail = content.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

/**
 * Split `key: value` at the first top-level colon.
 */
function splitKeyValue(entry: string): { key: string; value: string } | null {
  let depthBrace = 0;
  let depthParen = 0;
  let depthBracket = 0;
  let i = 0;

  while (i < entry.length) {
    const ch = entry[i];
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      i++;
      while (i < entry.length) {
        if (entry[i] === "\\" && i + 1 < entry.length) {
          i += 2;
          continue;
        }
        if (entry[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === "{") depthBrace++;
    else if (ch === "}") depthBrace--;
    else if (ch === "(") depthParen++;
    else if (ch === ")") depthParen--;
    else if (ch === "[") depthBracket++;
    else if (ch === "]") depthBracket--;
    else if (
      ch === ":" &&
      depthBrace === 0 &&
      depthParen === 0 &&
      depthBracket === 0
    ) {
      const rawKey = entry.slice(0, i).trim();
      const rawVal = entry.slice(i + 1).trim();
      const key = unquoteString(rawKey);
      if (!key) return null;
      return { key, value: rawVal };
    }
    i++;
  }
  return null;
}

function unquoteString(input: string): string {
  const trimmed = input.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("`") && trimmed.endsWith("`"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseSimpleLiteral(expr: string): unknown {
  const trimmed = expr.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null") return null;
  if (trimmed === "undefined") return undefined;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1);
  }
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevel(inner).map((item) => parseSimpleLiteral(item));
  }
  if (trimmed.startsWith("new Date(")) {
    const m = trimmed.match(/^new Date\((['"`])(.+?)\1\)/);
    if (m) return m[2];
    return "today";
  }
  return trimmed;
}

/**
 * Parse chained method calls on a Zod expression, e.g. `z.string().optional().default("hi")`.
 */
function parseMethodChain(expr: string): {
  baseExpr: string;
  calls: Array<{ name: string; args: string }>;
} {
  // Strip outer arrow function wrapper like `({ image }) => ...`
  let work = expr.trim();
  const arrowMatch = work.match(/^(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*([\s\S]+)$/);
  if (arrowMatch) {
    work = arrowMatch[1].trim();
    if (work.startsWith("{") && work.endsWith("}")) {
      const retMatch = work.match(/return\s+([\s\S]+?);?\s*\}$/);
      if (retMatch) {
        work = retMatch[1].trim();
      }
    }
  }

  // Walk from right to left or left to right splitting `.method(...)` at depth 0
  const calls: Array<{ name: string; args: string }> = [];
  let i = 0;
  let baseEnd = work.length;
  let foundChainStart = false;

  // Find segments separated by `.` at top-level after initial base call
  // Better approach: collect top-level dots and check if followed by `identifier(...)`
  const segments: Array<{ start: number; text: string }> = [];
  let depthBrace = 0;
  let depthParen = 0;
  let depthBracket = 0;
  let segStart = 0;

  while (i < work.length) {
    const ch = work[i];
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      i++;
      while (i < work.length) {
        if (work[i] === "\\" && i + 1 < work.length) {
          i += 2;
          continue;
        }
        if (work[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === "{") depthBrace++;
    else if (ch === "}") depthBrace--;
    else if (ch === "(") depthParen++;
    else if (ch === ")") depthParen--;
    else if (ch === "[") depthBracket++;
    else if (ch === "]") depthBracket--;
    else if (
      ch === "." &&
      depthBrace === 0 &&
      depthParen === 0 &&
      depthBracket === 0
    ) {
      segments.push({ start: segStart, text: work.slice(segStart, i).trim() });
      segStart = i + 1;
    }
    i++;
  }
  segments.push({ start: segStart, text: work.slice(segStart).trim() });

  // Identify base expression (e.g. `z.string()`, `z.coerce.date()`, `image()`)
  // and trailing modifier methods
  let baseSegCount = 1;
  if (segments[0]?.text === "z" || segments[0]?.text === "zod") {
    if (segments[1]?.text === "coerce" && segments.length > 2) {
      baseSegCount = 3;
    } else if (segments.length > 1) {
      baseSegCount = 2;
    }
  }

  const baseExpr = segments
    .slice(0, baseSegCount)
    .map((s) => s.text)
    .join(".");

  for (let idx = baseSegCount; idx < segments.length; idx++) {
    const seg = segments[idx].text;
    const openIdx = seg.indexOf("(");
    if (openIdx > 0 && seg.endsWith(")")) {
      calls.push({
        name: seg.slice(0, openIdx).trim(),
        args: seg.slice(openIdx + 1, -1).trim(),
      });
      foundChainStart = true;
    } else if (!foundChainStart) {
      baseEnd = segments[idx].start;
    }
  }

  void baseEnd;
  return { baseExpr, calls };
}

function inferTypeFromBaseExpr(baseExpr: string): {
  type: SchemaFieldType;
  enumValues?: string[];
  itemType?: SchemaFieldType;
} {
  const clean = baseExpr.replace(/\s+/g, " ").trim();

  if (/^image\s*\(/.test(clean)) {
    return { type: "image" };
  }
  if (/^(?:z|zod)\.coerce\.date\s*\(/.test(clean) || /^(?:z|zod)\.date\s*\(/.test(clean)) {
    return { type: "date" };
  }
  if (/^(?:z|zod)\.coerce\.number\s*\(/.test(clean) || /^(?:z|zod)\.number\s*\(/.test(clean)) {
    return { type: "number" };
  }
  if (/^(?:z|zod)\.coerce\.boolean\s*\(/.test(clean) || /^(?:z|zod)\.boolean\s*\(/.test(clean)) {
    return { type: "boolean" };
  }
  if (/^(?:z|zod)\.(?:coerce\.)?string\s*\(/.test(clean)) {
    return { type: "string" };
  }
  if (/^(?:z|zod)\.enum\s*\(/.test(clean)) {
    const bracketStart = clean.indexOf("[");
    const bracketEnd = bracketStart >= 0 ? findMatchingDelimiter(clean, bracketStart) : -1;
    const enumValues =
      bracketStart >= 0 && bracketEnd > bracketStart
        ? splitTopLevel(clean.slice(bracketStart + 1, bracketEnd)).map(unquoteString)
        : undefined;
    return { type: "enum", enumValues };
  }
  if (/^(?:z|zod)\.array\s*\(/.test(clean)) {
    const parenStart = clean.indexOf("(");
    const parenEnd = parenStart >= 0 ? findMatchingDelimiter(clean, parenStart) : -1;
    let itemType: SchemaFieldType = "string";
    if (parenStart >= 0 && parenEnd > parenStart) {
      const inner = clean.slice(parenStart + 1, parenEnd).trim();
      const parsedInner = parseZodField("_item", inner);
      itemType = parsedInner.type;
    }
    return { type: "array", itemType };
  }
  if (/^(?:z|zod)\.object\s*\(/.test(clean)) {
    return { type: "object" };
  }
  if (/^(?:z|zod)\.union\s*\(/.test(clean)) {
    const bracketStart = clean.indexOf("[");
    const bracketEnd = bracketStart >= 0 ? findMatchingDelimiter(clean, bracketStart) : -1;
    if (bracketStart >= 0 && bracketEnd > bracketStart) {
      const items = splitTopLevel(clean.slice(bracketStart + 1, bracketEnd));
      const literals: string[] = [];
      for (const item of items) {
        const litMatch = item.match(/^(?:z|zod)\.literal\((.+)\)$/);
        if (litMatch) {
          literals.push(unquoteString(litMatch[1]));
        }
      }
      if (literals.length > 0 && literals.length === items.length) {
        return { type: "enum", enumValues: literals };
      }
      if (items.some((i) => i.includes("date"))) return { type: "date" };
      if (items.some((i) => i.includes("string"))) return { type: "string" };
    }
    return { type: "unknown" };
  }
  if (/^(?:z|zod)\.literal\s*\(/.test(clean)) {
    const parenStart = clean.indexOf("(");
    const parenEnd = parenStart >= 0 ? findMatchingDelimiter(clean, parenStart) : -1;
    const val =
      parenStart >= 0 && parenEnd > parenStart
        ? unquoteString(clean.slice(parenStart + 1, parenEnd))
        : "";
    return { type: "enum", enumValues: val ? [val] : undefined };
  }
  if (/^reference\s*\(/.test(clean)) {
    return { type: "string" };
  }

  return { type: "unknown" };
}

export function parseZodField(name: string, expr: string): AstroSchemaField {
  const { baseExpr, calls } = parseMethodChain(expr);
  const baseInfo = inferTypeFromBaseExpr(baseExpr);

  let required = true;
  let defaultValue: unknown = undefined;
  let description: string | undefined = undefined;
  let type = baseInfo.type;

  for (const call of calls) {
    if (
      call.name === "optional" ||
      call.name === "nullable" ||
      call.name === "nullish"
    ) {
      required = false;
    } else if (call.name === "default") {
      required = false;
      defaultValue = parseSimpleLiteral(call.args);
    } else if (call.name === "describe") {
      description = unquoteString(call.args);
    } else if (call.name === "datetime" && type === "string") {
      type = "date";
    }
  }

  return {
    name,
    type,
    required,
    ...(defaultValue !== undefined ? { defaultValue } : {}),
    ...(baseInfo.enumValues ? { enumValues: baseInfo.enumValues } : {}),
    ...(baseInfo.itemType ? { itemType: baseInfo.itemType } : {}),
    ...(description ? { description } : {}),
  };
}

export interface SchemaScope {
  variables: Map<string, string>;
  resolveExternalSchema?: (symbolExpr: string) => Promise<AstroSchemaField[] | null>;
}

function unwrapSchemaReferenceName(expr: string): string | null {
  const trimmed = expr.trim();
  // `postSchema` or `ns.postSchema`
  if (/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?$/.test(trimmed)) {
    return trimmed;
  }
  // `postSchema()` or `createPostSchema({ image })`
  const callMatch = trimmed.match(/^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\s*\([^)]*\)$/);
  if (callMatch && !/^(?:z|zod)\./.test(callMatch[1]) && callMatch[1] !== "image") {
    return callMatch[1];
  }
  return null;
}

interface ParsedObjectStructure {
  refName: string | null;
  basePrefixRef: string | null;
  mergeRefs: string[];
  spreadRefs: string[];
  directFields: AstroSchemaField[];
  isPartial: boolean;
}

function unwrapArrowAndReturn(expr: string): string {
  let resolved = expr.trim();
  const arrowMatch = resolved.match(/^(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*([\s\S]+)$/);
  if (arrowMatch) {
    resolved = arrowMatch[1].trim();
    if (resolved.startsWith("{") && resolved.endsWith("}")) {
      const retMatch = resolved.match(/return\s+([\s\S]+?);?\s*\}$/);
      if (retMatch) {
        resolved = retMatch[1].trim();
      }
    }
  }
  return resolved;
}

function inspectZodObjectStructure(resolved: string): ParsedObjectStructure {
  const refName = unwrapSchemaReferenceName(resolved);

  const basePrefixMatch = resolved.match(
    /^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\s*\.(?:extend|merge)\b/
  );
  const basePrefixRef =
    basePrefixMatch && !/^(?:z|zod)$/.test(basePrefixMatch[1]) ? basePrefixMatch[1] : null;

  const mergeRefs: string[] = [];
  const mergeVarRegex = /\.merge\s*\(\s*([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\s*\)/g;
  let mergeMatch: RegExpExecArray | null;
  while ((mergeMatch = mergeVarRegex.exec(resolved)) !== null) {
    mergeRefs.push(mergeMatch[1]);
  }

  const spreadRefs: string[] = [];
  const directFields: AstroSchemaField[] = [];
  const objectCallRegex = /(?:(?:z|zod)\.object|\.extend)\s*\(\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = objectCallRegex.exec(resolved)) !== null) {
    const braceIdx = resolved.indexOf("{", match.index);
    if (braceIdx < 0) continue;
    const closeBraceIdx = findMatchingDelimiter(resolved, braceIdx);
    if (closeBraceIdx < 0) continue;

    const body = resolved.slice(braceIdx + 1, closeBraceIdx);
    for (const entry of splitTopLevel(body)) {
      if (entry.startsWith("...")) {
        spreadRefs.push(entry.slice(3).replace(/\.shape$/, "").trim());
        continue;
      }
      const kv = splitKeyValue(entry);
      if (kv) {
        directFields.push(parseZodField(kv.key, kv.value));
      }
    }
  }

  return {
    refName,
    basePrefixRef,
    mergeRefs,
    spreadRefs,
    directFields,
    isPartial: /\.partial\s*\(\s*\)/.test(resolved),
  };
}

function finalizeFieldsMap(
  fieldsMap: Map<string, AstroSchemaField>,
  isPartial: boolean
): AstroSchemaField[] {
  if (isPartial) {
    for (const f of fieldsMap.values()) {
      f.required = false;
    }
  }
  return Array.from(fieldsMap.values());
}

async function resolveSchemaFieldsAsync(
  schemaExpr: string,
  scope: SchemaScope
): Promise<AstroSchemaField[]> {
  const resolved = unwrapArrowAndReturn(schemaExpr);
  const structure = inspectZodObjectStructure(resolved);

  const loadRefFields = async (name: string): Promise<AstroSchemaField[] | null> => {
    if (scope.variables.has(name)) {
      return resolveSchemaFieldsAsync(scope.variables.get(name)!, scope);
    }
    if (scope.resolveExternalSchema) {
      return scope.resolveExternalSchema(name);
    }
    return null;
  };

  if (structure.refName) {
    const referenced = await loadRefFields(structure.refName);
    if (referenced) return referenced;
  }

  const fieldsMap = new Map<string, AstroSchemaField>();
  const inheritFrom = async (ref: string) => {
    const inherited = await loadRefFields(ref);
    if (inherited) {
      for (const f of inherited) fieldsMap.set(f.name, { ...f });
    }
  };

  if (structure.basePrefixRef) await inheritFrom(structure.basePrefixRef);
  for (const m of structure.mergeRefs) await inheritFrom(m);
  for (const s of structure.spreadRefs) await inheritFrom(s);
  for (const f of structure.directFields) fieldsMap.set(f.name, f);

  return finalizeFieldsMap(fieldsMap, structure.isPartial);
}

/**
 * Synchronous single-file Zod object schema extraction (for unit tests and inline schemas).
 */
export function parseZodObjectSchema(
  schemaExpr: string,
  variables: Map<string, string>
): AstroSchemaField[] {
  const resolved = unwrapArrowAndReturn(schemaExpr);
  const structure = inspectZodObjectStructure(resolved);

  if (structure.refName && variables.has(structure.refName)) {
    return parseZodObjectSchema(variables.get(structure.refName)!, variables);
  }

  const fieldsMap = new Map<string, AstroSchemaField>();
  const inheritFrom = (ref: string) => {
    if (!variables.has(ref)) return;
    for (const f of parseZodObjectSchema(variables.get(ref)!, variables)) {
      fieldsMap.set(f.name, f);
    }
  };

  if (structure.basePrefixRef) inheritFrom(structure.basePrefixRef);
  for (const m of structure.mergeRefs) inheritFrom(m);
  for (const s of structure.spreadRefs) inheritFrom(s);
  for (const f of structure.directFields) fieldsMap.set(f.name, f);

  return finalizeFieldsMap(fieldsMap, structure.isPartial);
}

/**
 * Normalize an Astro directory path from `glob({ base: "./src/content/blog" })`.
 */
export function normalizeRepoDirectory(dir: string): string {
  return dir
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
}

function extractDefineCollectionProps(
  collectionName: string,
  argExpr: string,
  variables: Map<string, string>
): {
  directory: string;
  loaderType: "legacy" | "glob" | "custom";
  pattern?: string;
  schemaExpr?: string;
} {
  let resolvedArg = argExpr.trim();
  if (/^[A-Za-z_$][\w$]*$/.test(resolvedArg) && variables.has(resolvedArg)) {
    resolvedArg = variables.get(resolvedArg)!;
  }

  let objBody = "";
  const defineIdx = resolvedArg.indexOf("defineCollection");
  if (defineIdx >= 0) {
    const parenIdx = resolvedArg.indexOf("(", defineIdx);
    if (parenIdx >= 0) {
      const closeParen = findMatchingDelimiter(resolvedArg, parenIdx);
      const inner = resolvedArg.slice(parenIdx + 1, closeParen).trim();
      if (inner.startsWith("{") && inner.endsWith("}")) {
        objBody = inner.slice(1, -1);
      }
    }
  } else if (resolvedArg.startsWith("{") && resolvedArg.endsWith("}")) {
    objBody = resolvedArg.slice(1, -1);
  }

  let loaderType: "legacy" | "glob" | "custom" = "legacy";
  let directory = `src/content/${collectionName}`;
  let pattern: string | undefined;
  let schemaExpr: string | undefined;

  if (objBody) {
    const entries = splitTopLevel(objBody);
    for (const entry of entries) {
      const kv = splitKeyValue(entry);
      if (!kv) continue;

      if (kv.key === "loader") {
        const loaderVal = kv.value.trim();
        if (loaderVal.startsWith("glob")) {
          loaderType = "glob";
          const braceIdx = loaderVal.indexOf("{");
          const closeIdx = braceIdx >= 0 ? findMatchingDelimiter(loaderVal, braceIdx) : -1;
          if (braceIdx >= 0 && closeIdx > braceIdx) {
            const loaderEntries = splitTopLevel(loaderVal.slice(braceIdx + 1, closeIdx));
            for (const le of loaderEntries) {
              const lkv = splitKeyValue(le);
              if (!lkv) continue;
              if (lkv.key === "base") {
                directory = normalizeRepoDirectory(unquoteString(lkv.value));
              } else if (lkv.key === "pattern") {
                pattern = unquoteString(lkv.value);
              }
            }
          }
        } else {
          loaderType = "custom";
        }
      } else if (kv.key === "schema") {
        schemaExpr = kv.value;
      }
    }
  }

  return { directory, loaderType, pattern, schemaExpr };
}

function parseDefineCollection(
  collectionName: string,
  argExpr: string,
  variables: Map<string, string>
): AstroCollectionDef {
  const props = extractDefineCollectionProps(collectionName, argExpr, variables);
  const fields = props.schemaExpr
    ? parseZodObjectSchema(props.schemaExpr, variables)
    : [];

  return {
    name: collectionName,
    directory: props.directory,
    loaderType: props.loaderType,
    ...(props.pattern ? { pattern: props.pattern } : {}),
    fields,
  };
}

/**
 * Collect top-level `const`/`let`/`var` declarations from source code so references
 * inside `export const collections = { blog, docs }` can be resolved.
 */
function extractVariableDeclarations(cleanSource: string): Map<string, string> {
  const vars = new Map<string, string>();
  const declRegex = /(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)(?:\s*:[^=]+)?\s*=\s*/g;
  let match: RegExpExecArray | null;

  while ((match = declRegex.exec(cleanSource)) !== null) {
    const varName = match[1];
    let i = match.index + match[0].length;
    // Read until top-level `;` or newline at depth 0
    let depthBrace = 0;
    let depthParen = 0;
    let depthBracket = 0;
    const start = i;

    while (i < cleanSource.length) {
      const ch = cleanSource[i];
      if (ch === "'" || ch === '"' || ch === "`") {
        const quote = ch;
        i++;
        while (i < cleanSource.length) {
          if (cleanSource[i] === "\\" && i + 1 < cleanSource.length) {
            i += 2;
            continue;
          }
          if (cleanSource[i] === quote) {
            i++;
            break;
          }
          i++;
        }
        continue;
      }
      if (ch === "{") depthBrace++;
      else if (ch === "}") depthBrace--;
      else if (ch === "(") depthParen++;
      else if (ch === ")") depthParen--;
      else if (ch === "[") depthBracket++;
      else if (ch === "]") depthBracket--;
      else if (
        ch === ";" &&
        depthBrace === 0 &&
        depthParen === 0 &&
        depthBracket === 0
      ) {
        break;
      } else if (
        ch === "\n" &&
        depthBrace === 0 &&
        depthParen === 0 &&
        depthBracket === 0
      ) {
        // Check if next non-space token starts a new statement
        const rest = cleanSource.slice(i + 1).trimStart();
        if (
          /^(?:export\s|const\s|let\s|var\s|function\s|import\s|\/\/|\/\*|$)/.test(
            rest
          )
        ) {
          break;
        }
      }
      i++;
    }

    const expr = cleanSource.slice(start, i).trim();
    if (expr) {
      vars.set(varName, expr);
    }
  }

  // Capture `function foo(...) { return z.object(...); }` schema factory functions
  const fnRegex = /(?:export\s+)?function\s+([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::[^{]+)?\{/g;
  while ((match = fnRegex.exec(cleanSource)) !== null) {
    const fnName = match[1];
    const openBrace = cleanSource.indexOf("{", match.index);
    if (openBrace < 0) continue;
    const closeBrace = findMatchingDelimiter(cleanSource, openBrace);
    if (closeBrace < 0) continue;
    const body = cleanSource.slice(openBrace + 1, closeBrace);
    const retMatch = body.match(/return\s+([\s\S]+?);?\s*$/);
    if (retMatch && !vars.has(fnName)) {
      vars.set(fnName, retMatch[1].trim());
    }
  }

  return vars;
}

/**
 * Parse an Astro content config file (`src/content.config.ts` or `src/content/config.ts`)
 * and return all discovered `defineCollection` definitions with directory & schema fields.
 */
export function parseAstroContentConfig(source: string): {
  collections: AstroCollectionDef[];
  warnings: string[];
} {
  const clean = stripComments(source);
  const warnings: string[] = [];
  const variables = extractVariableDeclarations(clean);
  const collections: AstroCollectionDef[] = [];

  const collectionsExpr = variables.get("collections");
  if (collectionsExpr && collectionsExpr.startsWith("{")) {
    const closeIdx = findMatchingDelimiter(collectionsExpr, 0);
    if (closeIdx > 0) {
      const inner = collectionsExpr.slice(1, closeIdx);
      const entries = splitTopLevel(inner);
      for (const entry of entries) {
        // Shorthand `{ blog }` or key-value `{ blog: blogCollection }` or `{ blog: defineCollection(...) }`
        const kv = splitKeyValue(entry);
        if (kv) {
          collections.push(parseDefineCollection(kv.key, kv.value, variables));
        } else {
          const shorthandName = entry.trim();
          if (/^[A-Za-z_$][\w$]*$/.test(shorthandName)) {
            const targetExpr = variables.get(shorthandName) ?? "";
            if (targetExpr) {
              collections.push(parseDefineCollection(shorthandName, targetExpr, variables));
            } else {
              warnings.push(`Collection "${shorthandName}" definition could not be resolved.`);
            }
          }
        }
      }
    }
  } else {
    // Fallback: scan all variables initialized with `defineCollection(...)`
    for (const [varName, expr] of variables.entries()) {
      if (expr.includes("defineCollection(")) {
        collections.push(parseDefineCollection(varName, expr, variables));
      }
    }
    if (collections.length === 0) {
      warnings.push("No `export const collections = { ... }` or `defineCollection(...)` found.");
    }
  }

  return { collections, warnings };
}

interface ParsedModuleInfo {
  filePath: string;
  variables: Map<string, string>;
  imports: Map<string, ImportBinding>;
  exportAliases: Map<string, string>;
  reExports: ReExportBinding[];
  defaultExportExpr?: string;
}

/**
 * Parse an Astro content config file and resolve imported Zod schemas
 * (such as `import { postSchema } from '~/lib/loader/PocketBaseLoader'`) across
 * repository files, including `tsconfig.json` path aliases.
 */
export async function parseAstroContentConfigWithImports(params: {
  entryPath: string;
  entrySource: string;
  loadFile: (repoPath: string) => Promise<string | null>;
  tsConfigSource?: string | null;
}): Promise<{
  collections: AstroCollectionDef[];
  warnings: string[];
}> {
  const tsConfig: TsConfigPaths = params.tsConfigSource
    ? parseTsConfig(params.tsConfigSource)
    : { baseUrl: "", paths: {} };

  const warnings: string[] = [];
  const fileCache = new Map<string, string | null>([[params.entryPath, params.entrySource]]);
  const moduleCache = new Map<string, ParsedModuleInfo>();

  const loadCachedFile = async (repoPath: string): Promise<string | null> => {
    if (fileCache.has(repoPath)) return fileCache.get(repoPath) ?? null;
    const content = await params.loadFile(repoPath);
    fileCache.set(repoPath, content);
    return content;
  };

  const parseModule = (filePath: string, source: string): ParsedModuleInfo => {
    if (moduleCache.has(filePath)) return moduleCache.get(filePath)!;
    const clean = stripComments(source);
    const exportsInfo = extractModuleExports(clean);
    const info: ParsedModuleInfo = {
      filePath,
      variables: extractVariableDeclarations(clean),
      imports: extractModuleImports(clean),
      exportAliases: exportsInfo.exportAliases,
      reExports: exportsInfo.reExports,
      defaultExportExpr: exportsInfo.defaultExportExpr,
    };
    moduleCache.set(filePath, info);
    return info;
  };

  const loadModuleBySpecifier = async (
    fromPath: string,
    specifier: string
  ): Promise<ParsedModuleInfo | null> => {
    const candidates = resolveImportCandidatePaths(fromPath, specifier, tsConfig);
    for (const candidate of candidates) {
      const content = await loadCachedFile(candidate);
      if (content !== null) {
        return parseModule(candidate, content);
      }
    }
    return null;
  };

  const resolveExportedSchema = async (
    mod: ParsedModuleInfo,
    exportedName: string,
    visited: Set<string>
  ): Promise<AstroSchemaField[] | null> => {
    const visitKey = `${mod.filePath}::${exportedName}`;
    if (visited.has(visitKey) || visited.size > 15) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(visitKey);

    const scope = makeScopeForModule(mod, nextVisited);

    if (exportedName === "default" && mod.defaultExportExpr) {
      return resolveSchemaFieldsAsync(mod.defaultExportExpr, scope);
    }

    const localAlias = mod.exportAliases.get(exportedName) ?? exportedName;
    if (mod.variables.has(localAlias)) {
      return resolveSchemaFieldsAsync(mod.variables.get(localAlias)!, scope);
    }

    if (mod.imports.has(localAlias)) {
      return scope.resolveExternalSchema?.(localAlias) ?? null;
    }

    for (const re of mod.reExports) {
      if (re.exportedName === exportedName || re.exportedName === "*") {
        const targetMod = await loadModuleBySpecifier(mod.filePath, re.specifier);
        if (!targetMod) continue;
        const targetExportName =
          re.exportedName === "*" ? exportedName : re.sourceName;
        const res = await resolveExportedSchema(targetMod, targetExportName, nextVisited);
        if (res) return res;
      }
    }

    return null;
  };

  const makeScopeForModule = (
    mod: ParsedModuleInfo,
    visited: Set<string>
  ): SchemaScope => ({
    variables: mod.variables,
    resolveExternalSchema: async (symbolExpr: string) => {
      const dotIdx = symbolExpr.indexOf(".");
      const localRoot = dotIdx >= 0 ? symbolExpr.slice(0, dotIdx) : symbolExpr;
      const memberName = dotIdx >= 0 ? symbolExpr.slice(dotIdx + 1) : null;

      const binding = mod.imports.get(localRoot);
      if (!binding) return null;

      const targetMod = await loadModuleBySpecifier(mod.filePath, binding.specifier);
      if (!targetMod) {
        warnings.push(
          `Could not resolve imported module "${binding.specifier}" referenced from "${mod.filePath}".`
        );
        return null;
      }

      const targetSymbol =
        binding.exportedName === "*" ? memberName ?? "" : binding.exportedName;

      if (!targetSymbol) return null;
      return resolveExportedSchema(targetMod, targetSymbol, visited);
    },
  });

  const entryModule = parseModule(params.entryPath, params.entrySource);
  const entryScope = makeScopeForModule(entryModule, new Set<string>());
  const collections: AstroCollectionDef[] = [];

  const buildCollection = async (name: string, argExpr: string) => {
    const props = extractDefineCollectionProps(name, argExpr, entryModule.variables);
    let fields: AstroSchemaField[] = [];
    if (props.schemaExpr) {
      fields = await resolveSchemaFieldsAsync(props.schemaExpr, entryScope);
      if (fields.length === 0) {
        warnings.push(
          `Collection "${name}" schema "${props.schemaExpr.trim()}" produced no parsed fields.`
        );
      }
    }
    collections.push({
      name,
      directory: props.directory,
      loaderType: props.loaderType,
      ...(props.pattern ? { pattern: props.pattern } : {}),
      fields,
    });
  };

  const collectionsExpr = entryModule.variables.get("collections");
  if (collectionsExpr && collectionsExpr.startsWith("{")) {
    const closeIdx = findMatchingDelimiter(collectionsExpr, 0);
    if (closeIdx > 0) {
      const inner = collectionsExpr.slice(1, closeIdx);
      for (const entry of splitTopLevel(inner)) {
        const kv = splitKeyValue(entry);
        if (kv) {
          await buildCollection(kv.key, kv.value);
        } else {
          const shorthandName = entry.trim();
          if (/^[A-Za-z_$][\w$]*$/.test(shorthandName)) {
            const targetExpr = entryModule.variables.get(shorthandName) ?? "";
            if (targetExpr) {
              await buildCollection(shorthandName, targetExpr);
            } else {
              warnings.push(`Collection "${shorthandName}" definition could not be resolved.`);
            }
          }
        }
      }
    }
  } else {
    for (const [varName, expr] of entryModule.variables.entries()) {
      if (expr.includes("defineCollection(")) {
        await buildCollection(varName, expr);
      }
    }
    if (collections.length === 0) {
      warnings.push("No `export const collections = { ... }` or `defineCollection(...)` found.");
    }
  }

  return { collections, warnings };
}
