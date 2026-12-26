import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";

const ProjectQuery = z.object({
  tag: z.string().max(40).optional(),
  featured: z.enum(["true", "false"]).optional(),
});

export const contentRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onSend", async (_req, reply, payload) => {
    if (!reply.hasHeader("cache-control")) reply.header("cache-control", "public, max-age=60");
    return payload;
  });

  app.get("/profile", async () => app.content.profile);

  app.get("/projects", async (req, reply) => {
    const parsed = ProjectQuery.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: "bad_request", message: "Invalid query." });
    }
    const { tag, featured } = parsed.data;
    let items = app.content.projects;
    if (tag) items = items.filter((p) => p.tags.some((t) => t.toLowerCase() === tag.toLowerCase()));
    if (featured) items = items.filter((p) => p.featured === (featured === "true"));
    const tags = [...new Set(app.content.projects.flatMap((p) => p.tags))].sort();
    return { count: items.length, tags, items };
  });

  app.get<{ Params: { slug: string } }>("/projects/:slug", async (req, reply) => {
    const project = app.content.projects.find((p) => p.slug === req.params.slug);
    if (!project) return reply.status(404).send({ error: "not_found", message: "No such project." });
    return project;
  });

  app.get("/posts", async () => ({
    count: app.content.posts.length,
    items: app.content.posts.map(({ body: _body, ...meta }) => meta),
  }));

  app.get<{ Params: { slug: string } }>("/posts/:slug", async (req, reply) => {
    const post = app.content.posts.find((p) => p.slug === req.params.slug);
    if (!post) return reply.status(404).send({ error: "not_found", message: "No such post." });
    return post;
  });
};
