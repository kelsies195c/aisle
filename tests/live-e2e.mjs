import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const productsFixture = JSON.parse(
  readFileSync(resolve(process.cwd(), "tests/fixtures/off-products.json"), "utf8"),
);
const searchFixture = JSON.parse(
  readFileSync(resolve(process.cwd(), "tests/fixtures/off-search-spreads.json"), "utf8"),
);

const BASE_URL = (process.env.AISLE_ORIGIN || "http://127.0.0.1:8788").replace(/\/$/, "");
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => existsSync(p));

const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
  args: ["--mute-audio"],
});

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Instrument fetch("/api/ask") in the browser to count how many chunks arrive on the wire.
  await page.addInitScript(() => {
    window.__aisleAskChunks = 0;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      const res = await origFetch(input, init);
      if (!url.includes("/api/ask") || !res.body) return res;
      const origReader = res.body.getReader();
      const wrapped = new ReadableStream({
        async pull(controller) {
          const { done, value } = await origReader.read();
          if (done) {
            controller.close();
            return;
          }
          if (value && value.byteLength > 0) {
            window.__aisleAskChunks += 1;
          }
          controller.enqueue(value);
        },
        cancel(reason) {
          return origReader.cancel(reason);
        },
      });
      return new Response(wrapped, {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
      });
    };
  });

  // Mock Open Food Facts only; /api/quota and /api/ask hit the real wrangler pages dev server.
  await page.route("https://world.openfoodfacts.org/api/v2/product/**", async (route) => {
    const m = route.request().url().match(/\/product\/(\d+)\.json/);
    const code = m?.[1];
    const data = code ? productsFixture[code] : null;
    await route.fulfill({
      status: data ? 200 : 404,
      contentType: "application/json",
      body: JSON.stringify(data || { status: 0 }),
    });
  });

  await page.route("https://world.openfoodfacts.org/api/v2/search**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(searchFixture),
    });
  });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });

  const quotaText = await page.getByTestId("quota-status").innerText();
  if (!/^Live model,\s*\d+\s+questions left this hour/i.test(quotaText) || /AISLE_LIVE/i.test(quotaText)) {
    throw new Error(`Expected friendly live mode in quota status, got: ${quotaText}`);
  }

  // Click Nutella demo product
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });

  // Type a real question and submit
  const askInput = page.getByLabel("Ask a question about this product");
  await askInput.fill("Does this contain hazelnuts or milk?");
  await page.getByRole("button", { name: "Ask" }).click();

  // Wait for live Verdict & badge
  const verdict = page.getByTestId("aisle-verdict");
  await verdict.waitFor({ state: "visible", timeout: 20000 });
  await page.getByTestId("live-badge").waitFor({ state: "visible", timeout: 20000 });

  const chunkCount = await page.evaluate(() => window.__aisleAskChunks);
  if (!(chunkCount > 1)) {
    throw new Error(`Expected live answer chunks > 1, got: ${chunkCount}`);
  }

  if (errors.length > 0) {
    throw new Error(`Page errors detected: ${errors.join("; ")}`);
  }

  console.log(`Live Playwright E2E PASSED: streamed Verdict in ${chunkCount} chunks via real model`);
} finally {
  await browser.close();
}
process.exit(0);
