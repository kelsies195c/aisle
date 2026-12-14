import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { handleAsk } from "../../functions/api/ask";
import { handleQuota } from "../../functions/api/quota";
import type { AisleEnv } from "../../functions/lib/quota";

/** Reads `.dev.vars` at request time into an Env object without logging or exposing values. */
function readDevEnv(): AisleEnv {
  const env: AisleEnv = {
    OPENUI_LLM_API_BASE: process.env.OPENUI_LLM_API_BASE,
    OPENUI_LLM_API_KEY: process.env.OPENUI_LLM_API_KEY,
    OPENUI_LLM_MODEL: process.env.OPENUI_LLM_MODEL,
    AISLE_LIVE: process.env.AISLE_LIVE,
    AISLE_PER_IP_HOUR: process.env.AISLE_PER_IP_HOUR,
    AISLE_PER_DAY: process.env.AISLE_PER_DAY,
  };
  const devVars = resolve(process.cwd(), ".dev.vars");
  if (existsSync(devVars)) {
    const lines = readFileSync(devVars, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const key = m[1] as keyof AisleEnv;
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (
        !env[key] &&
        (key === "OPENUI_LLM_API_BASE" ||
          key === "OPENUI_LLM_API_KEY" ||
          key === "OPENUI_LLM_MODEL" ||
          key === "AISLE_LIVE" ||
          key === "AISLE_PER_IP_HOUR" ||
          key === "AISLE_PER_DAY")
      ) {
        env[key] = val;
      }
    }
  }
  return env;
}

export function aisleApiPlugin(): Plugin {
  return {
    name: "aisle-api-dev",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0];
        if (url !== "/api/ask" && url !== "/api/quota") return next();

        const fullUrl = `http://${req.headers.host || "localhost"}${req.url}`;
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (typeof v === "string") headers.set(k, v);
          else if (Array.isArray(v)) headers.set(k, v.join(", "));
        }

        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
        const body = req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks);

        const webReq = new Request(fullUrl, { method: req.method, headers, body });
        const env = readDevEnv();
        const webRes = url === "/api/quota" ? await handleQuota(webReq, env) : await handleAsk(webReq, env);

        res.statusCode = webRes.status;
        webRes.headers.forEach((v, k) => res.setHeader(k, v));

        if (!webRes.body) {
          res.end();
          return;
        }
        const reader = webRes.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(Buffer.from(value));
        }
        res.end();
      });
    },
  };
}
