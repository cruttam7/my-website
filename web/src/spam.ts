/** The same link limit the server uses (server/routes/contact.ts), checked in the browser first
 *  so a person sees the message straight away. */
export const MAX_LINKS = 3;
export const LINKS_MESSAGE = `Please include no more than ${MAX_LINKS} links.`;

export const countLinks = (text: string) => (text.match(/\b(?:https?:\/\/|www\.)\S+/gi) ?? []).length;

/** Remembers when a form appeared, so the server can spot bots that send it instantly. */
export function formTimer(now: () => number = Date.now): () => string {
  const opened = now();
  return () => String(Math.max(0, Math.round(now() - opened)));
}
