import type { FastifyBaseLogger } from "fastify";

/**
 * Optional alert when a message arrives. Works with any webhook that accepts
 * a JSON body with a "content"/"text" field (Discord, Slack-style, ntfy, n8n...).
 * Fire-and-forget: the message is already saved, so a failure here only logs.
 */
export async function notifyNewMessage(
  url: string | undefined,
  log: FastifyBaseLogger,
  summary: { id: number; name: string; topic: string },
): Promise<void> {
  if (!url) return;
  const text = `New website message #${summary.id} from ${summary.name} (${summary.topic})`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: text, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) log.warn({ status: res.status }, "notify webhook returned non-2xx");
  } catch (err) {
    log.warn({ err }, "notify webhook failed");
  }
}
