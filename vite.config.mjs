import vue from "@vitejs/plugin-vue";
import { installAssistant } from "./ai/server.mjs";
export default {
  plugins: [
    vue(),
    {
      name: "agora-local-assistant",
      configureServer: installAssistant,
      configurePreviewServer: installAssistant,
    },
  ],
};
