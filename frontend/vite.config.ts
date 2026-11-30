import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// 그물마중 앱은 저장소 루트의 계산 규칙(model.js)·서버 연결(gm-api.js)·조사 자료(data/*.json)를 그대로 쓴다.
// 개발 서버에서는 /gm-lib/… 주소로 내보내고, 빌드할 때는 같은 경로로 복사한다(한 벌만 유지).
const REPO = fileURLToPath(new URL("..", import.meta.url));
const gmFile = (url: string) => {
  const m = /^\/gm-lib\/((?:data\/)?[\w.-]+\.(?:js|json))$/.exec(url.split("?")[0] ?? "");
  const f = m ? REPO + m[1] : "";
  return f && existsSync(f) ? f : null;
};
const gmLib = (): Plugin => ({
  name: "gm-lib",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const f = gmFile(req.url ?? "");
      if (!f) return next();
      res.setHeader("Content-Type", f.endsWith(".json") ? "application/json" : "text/javascript");
      res.end(readFileSync(f));
    });
  },
  generateBundle() {
    for (const name of ["model.js", "gm-api.js"]) this.emitFile({ type: "asset", fileName: "gm-lib/" + name, source: readFileSync(REPO + name) });
    for (const name of readdirSync(REPO + "data").filter((n) => n.startsWith("gear_")))
      this.emitFile({ type: "asset", fileName: "gm-lib/data/" + name, source: readFileSync(REPO + "data/" + name) });
  },
});

// 앱 2개를 한 코드로 빌드한다: /buyer/, /seller/. 첫 화면 / 는 두 폰을 나란히 보여 주는 페이지
export default defineConfig({
  plugins: [react(), gmLib()],
  build: {
    rollupOptions: {
      input: {
        index: "index.html",
        buyer: "buyer/index.html",
        seller: "seller/index.html",
        gm: "gm/index.html", // 그물마중: 두 앱 미리보기
        gmFisher: "gm/fisher/index.html", // 그물마중 어민 앱
        gmBiz: "gm/biz/index.html", // 그물마중 사업자 앱
      },
    },
  },
  server: {
    host: "localhost",
    port: 5173,
    watch: { usePolling: true }, // /mnt/c에서는 파일 변경 알림이 오지 않는다
    proxy: { "/v1": process.env.API_PROXY || "http://127.0.0.1:8000" },
  },
  test: { environment: "jsdom", globals: true, setupFiles: ["src/test/setup.ts"], css: false },
});
