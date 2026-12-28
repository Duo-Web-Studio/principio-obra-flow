// Configuração própria do Vite (substitui @lovable.dev/vite-tanstack-config).
// Reproduz o que o wrapper da Lovable fazia fora do sandbox dela: Tailwind, paths do tsconfig,
// TanStack Start (com o entry SSR em src/server.ts), Nitro só no build, React, alias "@",
// dedupe de React/React Query, CSS via lightningcss e servidor de dev na porta 8080.
//
// Destino do build (Nitro): por padrão "node-server" → `bun run start` (node .output/server/index.mjs).
// Cloudflare Workers: `bun run build:cloudflare` (NITRO_PRESET=cloudflare-module) e `bun run deploy:cloudflare`.
// Para outra hospedagem defina NITRO_PRESET no build (ex.: vercel, netlify);
// Vercel/Netlify/Cloudflare Pages também são detectados automaticamente.
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv, type PluginOption } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command, mode }) => {
  const isDevBuild = command === "build" && mode === "development";

  // VITE_* também substituídas no código SSR (o wrapper da Lovable fazia o mesmo).
  const envDefine: Record<string, string> = {};
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), "VITE_"))) {
    envDefine[`import.meta.env.${key}`] = JSON.stringify(value);
  }

  // Login automático só em `bun run dev` (DEV_LOGIN_* do .env local, sem prefixo VITE_ para nunca
  // entrar no import.meta.env do build). No build vira null e o trecho some do bundle.
  const devLogin = loadEnv(mode, process.cwd(), "DEV_LOGIN_");
  envDefine["__DEV_LOGIN__"] =
    command === "serve" && devLogin["DEV_LOGIN_EMAIL"] && devLogin["DEV_LOGIN_SENHA"]
      ? JSON.stringify({ email: devLogin["DEV_LOGIN_EMAIL"], senha: devLogin["DEV_LOGIN_SENHA"] })
      : "null";

  const plugins: PluginOption[] = [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Módulos de servidor nunca entram no bundle do navegador.
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
      // Entry SSR em src/server.ts (wrapper de erro); o Nitro gera o servidor a partir dele.
      server: { entry: "server" },
    }),
  ];
  if (command === "build") {
    plugins.push(
      nitro({
        defaultPreset: "node-server",
        // Cloudflare Workers (`bun run build:cloudflare`): nome fixo do Worker no painel.
        cloudflare: { wrangler: { name: "principio-obra-flow" } },
      }),
    );
  }
  plugins.push(viteReact());

  return {
    define: envDefine,
    ...(isDevBuild
      ? {
          environments: {
            client: { define: { "process.env.NODE_ENV": JSON.stringify("development") } },
          },
          esbuild: { keepNames: true },
        }
      : {}),
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
    },
    server: { host: "::", port: 8080 },
    plugins,
  };
});
