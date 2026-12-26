import projectsData from "../../content/projects.json";
import postsData from "../../content/posts.json";
import profileData from "../../content/profile.json";
import type { Health, Post, PostMeta, Profile, Project } from "./types";

/** Bundled copies of the content, used when the API can't be reached (e.g. the GitHub Pages mirror). */
export const fallback = {
  projects: projectsData as Project[],
  posts: (postsData as Post[]).slice().sort((a, b) => b.date.localeCompare(a.date)),
  profile: profileData as Profile,
};

const API = `${import.meta.env.VITE_API_BASE ?? ""}/api`;

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: Record<string, unknown>,
  ) {
    super(typeof body.message === "string" ? body.message : `HTTP ${status}`);
  }
}

export async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 4000): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
  const type = res.headers.get("content-type") ?? "";
  const body = type.includes("application/json") ? await res.json() : {};
  if (!res.ok) throw new ApiError(res.status, body as Record<string, unknown>);
  return body as T;
}

/** Try the live API; fall back to bundled content. `live` says which one answered. */
async function withFallback<T>(path: string, fb: T): Promise<{ data: T; live: boolean }> {
  try {
    return { data: await request<T>(path), live: true };
  } catch {
    return { data: fb, live: false };
  }
}

export const api = {
  projects: () =>
    withFallback<{ items: Project[] }>("/projects", { items: fallback.projects }).then((r) => ({
      ...r,
      data: r.data.items,
    })),
  posts: () =>
    withFallback<{ items: PostMeta[] }>("/posts", { items: fallback.posts }).then((r) => ({
      ...r,
      data: r.data.items,
    })),
  post: (slug: string) => {
    const fb = fallback.posts.find((p) => p.slug === slug);
    return withFallback<Post | undefined>(`/posts/${encodeURIComponent(slug)}`, fb);
  },
  profile: () => withFallback<Profile>("/profile", fallback.profile),
  health: () => request<Health>("/health", {}, 3000),
  contact: (payload: Record<string, string>) =>
    request<{ ok: boolean; id?: number }>("/contact", { method: "POST", body: JSON.stringify(payload) }, 8000),
  book: (payload: Record<string, string>) =>
    request<{ ok: boolean; id?: number }>("/book", { method: "POST", body: JSON.stringify(payload) }, 8000),
  raw: async (path: string) => {
    const started = performance.now();
    const res = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(4000) });
    const text = await res.text();
    const json = (res.headers.get("content-type") ?? "").includes("application/json");
    return { status: res.status, ms: Math.round(performance.now() - started), text, json };
  },
};
