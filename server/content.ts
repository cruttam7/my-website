import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export const ProjectSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  summary: z.string(),
  problem: z.string(),
  solution: z.string(),
  result: z.string(),
  tradeoffs: z.string(),
  tags: z.array(z.string()),
  status: z.enum(["live", "running", "paused", "building", "code"]),
  year: z.number().int(),
  featured: z.boolean(),
  repo: z.url().optional(),
  /** One big number that sums up the result, shown on the card. */
  highlight: z.object({ value: z.string(), label: z.string() }).optional(),
});

export const PostSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tags: z.array(z.string()),
  summary: z.string(),
  body: z.array(z.string()),
});

export const ProfileSchema = z.object({
  name: z.string(),
  role: z.string(),
  location: z.string(),
  headline: z.string(),
  intro: z.string(),
  links: z.record(z.string(), z.url()),
  stack: z.array(z.object({ group: z.string(), items: z.array(z.string()) })),
  services: z.array(z.object({ title: z.string(), body: z.string() })),
  experience: z.array(
    z.object({ period: z.string(), title: z.string(), org: z.string(), type: z.string(), body: z.string() }),
  ),
  training: z.array(z.object({ title: z.string(), body: z.string() })),
  education: z.array(z.object({ period: z.string(), title: z.string(), org: z.string() })),
});

export type Project = z.infer<typeof ProjectSchema>;
export type Post = z.infer<typeof PostSchema>;
export type Profile = z.infer<typeof ProfileSchema>;

export interface Content {
  projects: Project[];
  posts: Post[];
  profile: Profile;
}

function readJson(dir: string, file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
}

/** Loads and validates content at startup, so a typo in a JSON file fails fast and loudly. */
export function loadContent(dir: string): Content {
  const projects = z.array(ProjectSchema).parse(readJson(dir, "projects.json"));
  const posts = z
    .array(PostSchema)
    .parse(readJson(dir, "posts.json"))
    .sort((a, b) => b.date.localeCompare(a.date));
  const profile = ProfileSchema.parse(readJson(dir, "profile.json"));
  return { projects, posts, profile };
}
