import { requestUrl } from "obsidian";
import {
  normalizeRepoDirectory,
  parseAstroContentConfigWithImports,
} from "../astro/config-parser";
import { splitFrontmatterAndBody } from "../frontmatter/smart-mapper";
import type {
  AstroCollectionDef,
  AstroRepoConfig,
  AttachmentAsset,
  GitHubSettings,
} from "../types";

export interface HttpResponse {
  status: number;
  json: unknown;
  text: string;
  headers?: Record<string, string>;
}

export type HttpRequestFn = (params: {
  url: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers: Record<string, string>;
  body?: string;
}) => Promise<HttpResponse>;

const defaultObsidianTransport: HttpRequestFn = async ({
  url,
  method,
  headers,
  body,
}) => {
  const res = await requestUrl({
    url,
    method,
    headers,
    body,
    throw: false,
  });
  let parsedJson: unknown = null;
  try {
    parsedJson = res.json;
  } catch {
    parsedJson = null;
  }
  return {
    status: res.status,
    json: parsedJson,
    text: res.text,
    headers: res.headers,
  };
};

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function utf8ToBase64(text: string): string {
  return uint8ArrayToBase64(new TextEncoder().encode(text));
}

export function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8").decode(bytes);
}

function encodeRepoPath(path: string): string {
  return path
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export class GitHubApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: string
  ) {
    super(message);
    this.name = "GitHubApiError";
  }
}

export interface RepoTestResult {
  fullName: string;
  defaultBranch: string;
  htmlUrl: string;
  canPush: boolean;
}

export interface PublishArticleResult {
  commitSha: string;
  commitUrl: string;
  articleFolderPath: string;
  articleUrl: string;
}

export class GitHubAstroClient {
  private readonly baseUrl = "https://api.github.com";

  constructor(
    private readonly settings: GitHubSettings,
    private readonly transport: HttpRequestFn = defaultObsidianTransport
  ) {}

  private assertConfigured(): void {
    if (!this.settings.token.trim()) {
      throw new Error("GitHub Personal Access Token is required.");
    }
    if (!this.settings.owner.trim() || !this.settings.repo.trim()) {
      throw new Error("GitHub repository owner and repository name are required.");
    }
  }

  private headers(): Record<string, string> {
    return {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${this.settings.token.trim()}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    };
  }

  private async request<T>(
    endpoint: string,
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
    bodyObj?: unknown,
    allowNotFound = false
  ): Promise<T | null> {
    this.assertConfigured();
    const url = `${this.baseUrl}${endpoint}`;
    const res = await this.transport({
      url,
      method,
      headers: this.headers(),
      body: bodyObj !== undefined ? JSON.stringify(bodyObj) : undefined,
    });

    if (allowNotFound && res.status === 404) {
      return null;
    }

    if (res.status < 200 || res.status >= 300) {
      const msg =
        (res.json as { message?: string } | null)?.message ||
        res.text ||
        `HTTP ${res.status}`;
      if (
        res.status === 403 &&
        /resource not accessible by personal access token/i.test(msg)
      ) {
        const requiredPerms =
          res.headers?.["x-accepted-github-permissions"] ||
          res.headers?.["X-Accepted-GitHub-Permissions"];
        const permHint = requiredPerms ? `（接口所需权限: ${requiredPerms}）` : "";
        throw new GitHubApiError(
          `GitHub 权限不足 (403 ${method} ${endpoint})${permHint}：请确认 Fine-grained PAT 已选择目标仓库并授予 "Contents: Read and write" 权限（或 Classic PAT 勾选 "repo"），且目标分支未被规则限制直推。`,
          res.status,
          res.text
        );
      }
      throw new GitHubApiError(`GitHub API error (${res.status}): ${msg}`, res.status, res.text);
    }

    return res.json as T;
  }

  private repoPrefix(): string {
    return `/repos/${encodeURIComponent(this.settings.owner.trim())}/${encodeURIComponent(
      this.settings.repo.trim()
    )}`;
  }

  private branchName(): string {
    return this.settings.branch.trim() || "main";
  }

  async testConnection(): Promise<RepoTestResult> {
    interface RepoResp {
      full_name: string;
      default_branch: string;
      html_url: string;
      permissions?: { push?: boolean };
    }
    const repo = await this.request<RepoResp>(this.repoPrefix());
    if (!repo) {
      throw new Error("Repository not found.");
    }
    return {
      fullName: repo.full_name,
      defaultBranch: repo.default_branch,
      htmlUrl: repo.html_url,
      canPush: repo.permissions?.push ?? true,
    };
  }

  async getFileText(path: string): Promise<{ content: string; sha: string } | null> {
    interface ContentResp {
      type: string;
      content?: string;
      sha: string;
    }
    const encoded = encodeRepoPath(path);
    const branch = encodeURIComponent(this.branchName());
    const data = await this.request<ContentResp>(
      `${this.repoPrefix()}/contents/${encoded}?ref=${branch}`,
      "GET",
      undefined,
      true
    );
    if (!data || data.type !== "file" || !data.content) {
      return null;
    }
    return {
      content: base64ToUtf8(data.content),
      sha: data.sha,
    };
  }

  async listDirectory(
    dirPath: string
  ): Promise<Array<{ name: string; path: string; type: "file" | "dir"; sha: string }>> {
    interface DirEntry {
      name: string;
      path: string;
      type: "file" | "dir" | "symlink" | "submodule";
      sha: string;
    }
    const clean = normalizeRepoDirectory(dirPath);
    const encoded = clean ? `/${encodeRepoPath(clean)}` : "";
    const branch = encodeURIComponent(this.branchName());
    const data = await this.request<DirEntry[]>(
      `${this.repoPrefix()}/contents${encoded}?ref=${branch}`,
      "GET",
      undefined,
      true
    );
    if (!Array.isArray(data)) {
      return [];
    }
    return data
      .filter((item) => item.type === "file" || item.type === "dir")
      .map((item) => ({
        name: item.name,
        path: item.path,
        type: item.type as "file" | "dir",
        sha: item.sha,
      }));
  }

  /**
   * Automatically detect Astro configuration (`astro.config.*` and `content.config.*`)
   * and extract all `defineCollection` entries + directories + frontmatter schemas.
   */
  async detectAstroRepoConfig(): Promise<AstroRepoConfig> {
    const warnings: string[] = [];

    const astroConfigCandidates = [
      "astro.config.mjs",
      "astro.config.ts",
      "astro.config.mts",
      "astro.config.js",
    ];
    let astroConfigPath: string | undefined;
    for (const candidate of astroConfigCandidates) {
      const file = await this.getFileText(candidate);
      if (file) {
        astroConfigPath = candidate;
        break;
      }
    }

    let hasAstroDep = false;
    if (!astroConfigPath) {
      const pkgFile = await this.getFileText("package.json");
      if (pkgFile) {
        try {
          const pkg = JSON.parse(pkgFile.content) as {
            dependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
          };
          hasAstroDep = Boolean(
            pkg.dependencies?.astro || pkg.devDependencies?.astro
          );
        } catch {
          hasAstroDep = false;
        }
      }
    }

    const isAstroRepo = Boolean(astroConfigPath || hasAstroDep);
    if (!isAstroRepo) {
      warnings.push(
        "Could not find astro.config.* or astro in package.json. Verify this is an Astro repository."
      );
    }

    const contentConfigCandidates = [
      "src/content.config.ts",
      "src/content.config.mts",
      "src/content.config.js",
      "src/content.config.mjs",
      "src/content/config.ts",
      "src/content/config.mts",
      "src/content/config.js",
      "src/content/config.mjs",
    ];

    let contentConfigPath: string | undefined;
    let collections: AstroCollectionDef[] = [];

    for (const candidate of contentConfigCandidates) {
      const file = await this.getFileText(candidate);
      if (file) {
        contentConfigPath = candidate;
        const tsConfigFile = await this.getFileText("tsconfig.json");
        const parsed = await parseAstroContentConfigWithImports({
          entryPath: candidate,
          entrySource: file.content,
          tsConfigSource: tsConfigFile?.content ?? null,
          loadFile: async (repoPath: string) => {
            const fetched = await this.getFileText(repoPath);
            return fetched ? fetched.content : null;
          },
        });
        collections = parsed.collections;
        warnings.push(...parsed.warnings);
        break;
      }
    }

    // Fallback: if no content config file exists, scan `src/content` directories
    if (!contentConfigPath) {
      warnings.push(
        "No Astro content config file (src/content.config.* or src/content/config.*) found."
      );
      const contentDirs = await this.listDirectory("src/content");
      const subDirs = contentDirs.filter((d) => d.type === "dir");
      if (subDirs.length > 0) {
        collections = subDirs.map((dir) => ({
          name: dir.name,
          directory: dir.path,
          loaderType: "legacy",
          fields: [
            { name: "title", type: "string", required: true },
            { name: "pubDate", type: "date", required: false },
            { name: "description", type: "string", required: false },
          ],
        }));
        warnings.push(
          `Inferred ${subDirs.length} legacy collection(s) from src/content/ subdirectories.`
        );
      }
    }

    return {
      isAstroRepo,
      astroConfigPath,
      contentConfigPath,
      collections,
      detectedAt: Date.now(),
      warnings,
    };
  }

  /**
   * Inspect existing subdirectories under `collectionDir` and fetch the `title`
   * from `index.md` (or `index.mdx`) for any folder whose name matches `candidatePrefix`
   * or `extraFoldersToCheck`, so we know whether to overwrite or disambiguate.
   */
  async inspectExistingArticleFolders(
    collectionDir: string,
    candidateSlugs: string[]
  ): Promise<Map<string, string | null>> {
    const cleanDir = normalizeRepoDirectory(collectionDir);
    const entries = await this.listDirectory(cleanDir);
    const result = new Map<string, string | null>();

    const dirs = entries.filter((e) => e.type === "dir");
    for (const dir of dirs) {
      result.set(dir.name, null);
    }

    const prefixes = candidateSlugs.filter(Boolean);
    const foldersToRead = dirs.filter((d) =>
      prefixes.some((p) => d.name === p || d.name.startsWith(`${p}-`))
    );

    for (const folder of foldersToRead) {
      const indexMd =
        (await this.getFileText(`${cleanDir}/${folder.name}/index.md`)) ??
        (await this.getFileText(`${cleanDir}/${folder.name}/index.mdx`));
      if (indexMd) {
        const { frontmatter } = splitFrontmatterAndBody(indexMd.content);
        const title =
          typeof frontmatter.title === "string" ? frontmatter.title.trim() : null;
        result.set(folder.name, title);
      }
    }

    return result;
  }

  /**
   * Publish or overwrite an article directory (`{collectionDir}/{slug}/index.md` + attachments)
   * in a single atomic Git commit via GitHub's Git Data API.
   */
  async publishArticleAtomic(params: {
    collectionDir: string;
    slug: string;
    markdownContent: string;
    attachments: AttachmentAsset[];
    commitMessage: string;
    cleanupStaleAttachments: boolean;
  }): Promise<PublishArticleResult> {
    const cleanDir = normalizeRepoDirectory(params.collectionDir);
    const articleFolderPath = `${cleanDir}/${params.slug}`;
    const branch = this.branchName();

    // 1. Resolve current branch HEAD commit & base tree
    interface RefResp {
      object: { sha: string };
    }
    const refData = await this.request<RefResp>(
      `${this.repoPrefix()}/git/ref/heads/${encodeURIComponent(branch)}`
    );
    if (!refData) {
      throw new Error(`Branch "${branch}" not found in repository.`);
    }
    const latestCommitSha = refData.object.sha;

    interface CommitResp {
      tree: { sha: string };
    }
    const commitData = await this.request<CommitResp>(
      `${this.repoPrefix()}/git/commits/${latestCommitSha}`
    );
    if (!commitData) {
      throw new Error("Could not load base commit tree.");
    }
    const baseTreeSha = commitData.tree.sha;

    // 2. Inspect existing files in target article folder for stale attachment cleanup
    const stalePathsToDelete: string[] = [];
    if (params.cleanupStaleAttachments) {
      const existingFiles = await this.listDirectory(articleFolderPath);
      const keepNames = new Set<string>([
        "index.md",
        ...params.attachments.map((a) => a.sanitizedFileName),
      ]);
      for (const item of existingFiles) {
        if (item.type === "file" && !keepNames.has(item.name)) {
          stalePathsToDelete.push(item.path);
        }
      }
    }

    // 3. Create blobs for `index.md` and all binary attachments
    interface BlobResp {
      sha: string;
    }
    const createBlob = async (base64Content: string): Promise<string> => {
      const blob = await this.request<BlobResp>(`${this.repoPrefix()}/git/blobs`, "POST", {
        content: base64Content,
        encoding: "base64",
      });
      if (!blob) throw new Error("Failed to create Git blob.");
      return blob.sha;
    };

    const treeEntries: Array<{
      path: string;
      mode: "100644";
      type: "blob";
      sha: string | null;
    }> = [];

    const mdBlobSha = await createBlob(utf8ToBase64(params.markdownContent));
    treeEntries.push({
      path: `${articleFolderPath}/index.md`,
      mode: "100644",
      type: "blob",
      sha: mdBlobSha,
    });

    for (const attachment of params.attachments) {
      const blobSha = await createBlob(uint8ArrayToBase64(attachment.data));
      treeEntries.push({
        path: `${articleFolderPath}/${attachment.sanitizedFileName}`,
        mode: "100644",
        type: "blob",
        sha: blobSha,
      });
    }

    for (const stalePath of stalePathsToDelete) {
      treeEntries.push({
        path: stalePath,
        mode: "100644",
        type: "blob",
        sha: null,
      });
    }

    // 4. Create new tree
    interface TreeResp {
      sha: string;
    }
    const newTree = await this.request<TreeResp>(`${this.repoPrefix()}/git/trees`, "POST", {
      base_tree: baseTreeSha,
      tree: treeEntries,
    });
    if (!newTree) {
      throw new Error("Failed to create Git tree.");
    }

    // 5. Create commit
    interface NewCommitResp {
      sha: string;
      html_url?: string;
    }
    const newCommit = await this.request<NewCommitResp>(
      `${this.repoPrefix()}/git/commits`,
      "POST",
      {
        message: params.commitMessage,
        tree: newTree.sha,
        parents: [latestCommitSha],
      }
    );
    if (!newCommit) {
      throw new Error("Failed to create Git commit.");
    }

    // 6. Fast-forward branch ref
    await this.request(
      `${this.repoPrefix()}/git/refs/heads/${encodeURIComponent(branch)}`,
      "PATCH",
      { sha: newCommit.sha, force: false }
    );

    const owner = this.settings.owner.trim();
    const repo = this.settings.repo.trim();

    return {
      commitSha: newCommit.sha,
      commitUrl: `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
      articleFolderPath,
      articleUrl: `https://github.com/${owner}/${repo}/tree/${encodeURIComponent(
        branch
      )}/${articleFolderPath}`,
    };
  }
}
