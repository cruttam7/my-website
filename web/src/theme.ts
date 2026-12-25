type Theme = "light" | "dark";

export function initTheme(button: HTMLButtonElement | null): void {
  const root = document.documentElement;
  const saved = localStorage.getItem("theme");
  const system: Theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  apply(saved === "light" || saved === "dark" ? saved : system, false);

  button?.addEventListener("click", () => toggleTheme());

  function apply(theme: Theme, persist: boolean) {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      "content",
      theme === "light" ? "#f6f7f9" : "#07090d",
    );
    button?.setAttribute("aria-pressed", String(theme === "light"));
    if (persist) localStorage.setItem("theme", theme);
    document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
  }

  toggleTheme = () => apply(root.dataset.theme === "light" ? "dark" : "light", true);
}

export let toggleTheme: () => void = () => {};
