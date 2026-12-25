export type ProjectStatus = "live" | "running" | "paused" | "building";

export interface Project {
  slug: string;
  title: string;
  summary: string;
  problem: string;
  solution: string;
  result: string;
  tradeoffs: string;
  tags: string[];
  status: ProjectStatus;
  year: number;
  featured: boolean;
  repo?: string;
}

export interface PostMeta {
  slug: string;
  title: string;
  date: string;
  tags: string[];
  summary: string;
}

export interface Post extends PostMeta {
  body: string[];
}

export interface Profile {
  name: string;
  role: string;
  location: string;
  headline: string;
  intro: string;
  links: Record<string, string>;
  stack: { group: string; items: string[] }[];
  services: { title: string; body: string }[];
  timeline: { period: string; title: string; body: string }[];
}

export interface Health {
  status: "ok" | "degraded";
  version: string;
  node: string;
  platform: string;
  server: string;
  uptimeSeconds: number;
  startedAt: string;
  time: string;
  checks: { database: string };
}
