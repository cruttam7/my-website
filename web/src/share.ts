/**
 * "Share this page" buttons. On phones they open the phone's own share menu (text, WhatsApp, Messenger and so on).
 * Elsewhere they copy the link. Nothing goes through any outside service, and the button stays hidden without JavaScript.
 */
import { $, $$ } from "./util";

/** The link to share: the page's main address, without any ?query or #part. */
export function shareUrl(canonical: string | null | undefined, href: string): string {
  return (canonical || href).split("#")[0]!.split("?")[0]!;
}

export function initShare(): void {
  $$<HTMLButtonElement>("[data-share]").forEach((button) => {
    const status = button.parentElement?.querySelector<HTMLElement>(".share-status");
    const say = (text: string) => {
      if (status) status.textContent = text;
    };
    button.hidden = false;
    button.addEventListener("click", async () => {
      const url = shareUrl($<HTMLLinkElement>('link[rel="canonical"]')?.href, location.href);
      const title = button.dataset.share || document.title;
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title, url });
          say("");
          return;
        } catch (err) {
          if ((err as Error).name === "AbortError") return; // they closed the share menu
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        say("Link copied. Paste it into a text, email or message.");
      } catch {
        say(`Copy this link: ${url}`);
      }
    });
  });
}
