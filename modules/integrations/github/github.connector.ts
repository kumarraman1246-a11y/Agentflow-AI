import type {
  ConnectionTestResult,
  IntegrationRuntimeContext,
} from "../core/integration.types";
import { IntegrationError } from "../core/integration.errors";

export interface ListGithubIssuesInput {
  owner?: string;
  repo?: string;
  state?: "open" | "closed" | "all";
  limit?: number;
}

export interface CreateGithubIssueInput {
  owner?: string;
  repo?: string;
  title: string;
  body?: string;
  labels?: string[];
}

export interface GithubIssueSummary {
  number: number;
  title: string;
  state: string;
  url: string;
  author: string;
}

function getGithubToken(ctx: IntegrationRuntimeContext): string {
  const token =
    ctx.credentials?.bearerToken?.trim() ||
    ctx.credentials?.accessToken?.trim() ||
    ctx.credentials?.apiKey?.trim();
  if (!token) {
    throw new IntegrationError(
      "CREDENTIALS_MISSING",
      "GitHub Personal Access Token (PAT) is missing.",
    );
  }
  return token;
}

function resolveOwnerRepo(
  ctx: IntegrationRuntimeContext,
  owner?: string,
  repo?: string,
): { owner: string; repo: string } {
  if (owner?.trim() && repo?.trim()) {
    return { owner: owner.trim(), repo: repo.trim() };
  }
  const defaultRepo =
    typeof ctx.config.defaultRepo === "string"
      ? ctx.config.defaultRepo.trim()
      : "";
  const [defOwner, defRepo] = defaultRepo.split("/");
  if (defOwner && defRepo) {
    return { owner: owner?.trim() || defOwner, repo: repo?.trim() || defRepo };
  }
  throw new IntegrationError(
    "INVALID_INTEGRATION_CONFIG",
    "GitHub repository is required (owner and repo, e.g. 'owner/repo').",
  );
}

export async function testGithubConnection(
  ctx: IntegrationRuntimeContext,
): Promise<ConnectionTestResult> {
  if (ctx.mode === "mock") {
    return {
      ok: true,
      message: "GitHub mock connector is ready (acme/agentflow-demo).",
      accountLabel: "mock-github-user",
    };
  }

  const token = getGithubToken(ctx);
  const res = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "AgentFlow-AI",
    },
  });

  if (!res.ok) {
    throw new IntegrationError(
      "PROVIDER_API_ERROR",
      `GitHub authentication failed (${res.status}).`,
      { statusCode: res.status },
    );
  }

  const data = (await res.json()) as { login?: string };
  return {
    ok: true,
    message: `Connected to GitHub as @${data.login ?? "user"}.`,
    accountLabel: data.login ? `@${data.login}` : "GitHub",
  };
}

export async function listGithubIssues(
  ctx: IntegrationRuntimeContext,
  input: ListGithubIssuesInput,
): Promise<{ issues: GithubIssueSummary[]; total: number }> {
  if (ctx.mode === "mock") {
    return {
      issues: [
        {
          number: 42,
          title: "Add Groq fallback routing for rate limits",
          state: "open",
          url: "https://github.com/acme/agentflow-demo/issues/42",
          author: "alice",
        },
      ],
      total: 1,
    };
  }

  const { owner, repo } = resolveOwnerRepo(ctx, input.owner, input.repo);
  const token = getGithubToken(ctx);
  const state = input.state ?? "open";
  const perPage = Math.min(Math.max(input.limit ?? 10, 1), 30);

  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?state=${state}&per_page=${perPage}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "AgentFlow-AI",
      },
    },
  );

  if (!res.ok) {
    throw new IntegrationError(
      res.status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_API_ERROR",
      `GitHub list issues failed (${res.status}).`,
      { statusCode: res.status },
    );
  }

  const rows = (await res.json()) as Array<{
    number: number;
    title: string;
    state: string;
    html_url: string;
    user?: { login?: string };
  }>;

  const issues: GithubIssueSummary[] = rows.map((row) => ({
    number: row.number,
    title: row.title,
    state: row.state,
    url: row.html_url,
    author: row.user?.login ?? "unknown",
  }));

  return { issues, total: issues.length };
}

export async function createGithubIssue(
  ctx: IntegrationRuntimeContext,
  input: CreateGithubIssueInput,
): Promise<GithubIssueSummary & { mode: "mock" | "live" }> {
  if (ctx.mode === "mock") {
    return {
      number: 101,
      title: input.title,
      state: "open",
      url: "https://github.com/acme/agentflow-demo/issues/101",
      author: "mock-github-user",
      mode: "mock",
    };
  }

  const { owner, repo } = resolveOwnerRepo(ctx, input.owner, input.repo);
  const token = getGithubToken(ctx);

  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "AgentFlow-AI",
      },
      body: JSON.stringify({
        title: input.title,
        ...(input.body ? { body: input.body } : {}),
        ...(input.labels && input.labels.length > 0 ? { labels: input.labels } : {}),
      }),
    },
  );

  if (!res.ok) {
    throw new IntegrationError(
      res.status === 429 ? "PROVIDER_RATE_LIMITED" : "PROVIDER_API_ERROR",
      `GitHub create issue failed (${res.status}).`,
      { statusCode: res.status },
    );
  }

  const data = (await res.json()) as {
    number: number;
    title: string;
    state: string;
    html_url: string;
    user?: { login?: string };
  };

  return {
    number: data.number,
    title: data.title,
    state: data.state,
    url: data.html_url,
    author: data.user?.login ?? "unknown",
    mode: "live",
  };
}
