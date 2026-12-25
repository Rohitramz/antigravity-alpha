import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import handler from "./api/nutrition.js";

function localApi(server) {
  server.middlewares.use("/api/nutrition", async (req, res) => {
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(data));
    };
    try {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 10000)
          return res.status(413).json({ error: "Meal too large" });
      }
      req.body = req.method === "GET" ? {} : JSON.parse(raw);
      await handler(req, res);
    } catch {
      res.status(400).json({ error: "Invalid meal" });
    }
  });
}
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ["GROQ_", "USDA_", "BON"]);
  for (const [key, value] of Object.entries(env)) process.env[key] ??= value;
  return {
    plugins: [
      react(),
      {
        name: "exercise-index",
        enforce: "pre",
        transform(code, id) {
          if (id.endsWith("/exercises.json"))
            return JSON.stringify(
              JSON.parse(code).map(
                ({
                  id,
                  name,
                  primaryMuscles,
                  secondaryMuscles,
                  equipment,
                }) => ({
                  id,
                  name,
                  primaryMuscles,
                  secondaryMuscles,
                  equipment,
                }),
              ),
            );
        },
      },
      {
        name: "local-nutrition",
        configureServer: localApi,
        configurePreviewServer: localApi,
      },
    ],
  };
});
