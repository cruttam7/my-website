export type ProjectStatus = "live" | "running" | "paused" | "building" | "code";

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
  highlight?: { value: string; label: string };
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
  experience: { period: string; title: string; org: string; type: string; body: string }[];
  training: { title: string; body: string }[];
  education: { period: string; title: string; org: string }[];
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

export interface Pricing {
  note: string;
  packages: { id: string; name: string; price: string; for: string; featured?: boolean; includes: string[] }[];
  extras: { name: string; price: string; body: string }[];
}
