import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";
import { defineAsyncComponent } from "vue";
import "./custom.css";

const theme: Theme = {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    // Async so neither the SFC nor its lazily imported catalog/pack data lands
    // in the shared theme chunk loaded by every docs page.
    app.component("Playground", defineAsyncComponent(() => import("./components/Playground.vue")));
  },
};

export default theme;
