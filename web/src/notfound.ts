// The "page not found" page: the shared header and footer, helpful links, the question helper and,
// on phones, the quick-contact bar. It skips the rest of main.ts (previews, projects, live status).
import "./styles.css";
import { initHelper } from "./helper";
import { initQuickBar } from "./quickbar";

initHelper();
initQuickBar();
