import { apply, DemoError, seed, type DemoState, type Kind } from "../../server/demo/logic";
import { ApiError, request } from "./api";

type Mode = "new" | "live" | "local";

/**
 * Keeps one demo in step with the server. A private room is made on the first action. If the server
 * can't be reached, the same rules run in this browser so the demo still works.
 */
export class DemoLink {
  state: DemoState;
  mode: Mode = "new";
  room = "";
  private stream: EventSource | null = null;

  constructor(
    private kind: Kind,
    private changed: () => void,
  ) {
    this.state = seed(kind, new Date());
  }

  /** Opens a room shared from another screen. */
  async join(room: string): Promise<boolean> {
    try {
      const { state } = await request<{ state: DemoState }>(`/demo/rooms/${room}`);
      if (state.kind !== this.kind) return false;
      this.goLive(room, state);
      return true;
    } catch {
      return false;
    }
  }

  /** Makes sure there is a room on the server. False means the demo is running in this browser only. */
  async ensure(): Promise<boolean> {
    if (this.mode === "new") {
      try {
        const made = await request<{ room: string; state: DemoState }>(`/demo/${this.kind}`, { method: "POST" });
        this.goLive(made.room, made.state);
      } catch {
        this.mode = "local";
        this.changed();
      }
    }
    return this.mode === "live";
  }

  /** Runs an action. Returns a message for the person if it was refused. */
  async act(action: Record<string, unknown>): Promise<string | null> {
    if (!(await this.ensure())) {
      try {
        this.set(apply(this.state, action, new Date()));
        return null;
      } catch (err) {
        return err instanceof DemoError ? err.message : "Sorry, that didn't work.";
      }
    }
    try {
      const { state } = await request<{ state: DemoState }>(`/demo/rooms/${this.room}/actions`, {
        method: "POST",
        body: JSON.stringify(action),
      });
      this.set(state);
      return null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) return err.message;
      if (err instanceof ApiError && err.status === 404) return "This demo has finished. Press Start again.";
      if (err instanceof ApiError && err.status === 429) return "That was a lot of taps. Please wait a minute.";
      return "The server didn't answer. Please try again.";
    }
  }

  reset(): void {
    this.stream?.close();
    this.stream = null;
    this.mode = "new";
    this.room = "";
    this.state = seed(this.kind, new Date());
    this.changed();
  }

  private goLive(room: string, state: DemoState): void {
    this.room = room;
    this.mode = "live";
    this.state = state;
    this.stream = new EventSource(`${import.meta.env.VITE_API_BASE ?? ""}/api/demo/rooms/${room}/live`);
    this.stream.onmessage = (e) => this.set(JSON.parse(e.data) as DemoState);
    this.changed();
  }

  private set(state: DemoState): void {
    if (state.v <= this.state.v) return;
    this.state = state;
    this.changed();
  }
}
