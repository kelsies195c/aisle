import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const productsFixture = JSON.parse(
  readFileSync(resolve(process.cwd(), "tests/fixtures/off-products.json"), "utf8"),
);
const searchFixture = JSON.parse(
  readFileSync(resolve(process.cwd(), "tests/fixtures/off-search-spreads.json"), "utf8"),
);

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function startPreviewServer() {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(
      process.execPath,
      [resolve(process.cwd(), "node_modules/vite/bin/vite.js"), "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
      {
        stdio: ["ignore", "pipe", "pipe"],
        detached: true,
      },
    );
    let settled = false;
    const onData = (buf) => {
      const s = buf.toString();
      if (!settled && s.includes(String(PORT))) {
        settled = true;
        resolvePromise(child);
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => {
      if (!settled) reject(new Error(`vite preview exited early with ${code}`));
    });
    setTimeout(() => {
      if (!settled) {
        settled = true;
        resolvePromise(child);
      }
    }, 2500);
  });
}

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => existsSync(p));

const server = await startPreviewServer();
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
  args: ["--mute-audio"],
});

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Mock /api/quota (AISLE_LIVE=0 so recorded mode runs deterministically) and Open Food Facts APIs
  await page.route("**/api/quota", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        live: false,
        model: "recorded",
        hourLeft: 30,
        hourCap: 30,
        dayLeft: 500,
        dayCap: 500,
      }),
    });
  });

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

  // Home -> tap Nutella demo product
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });

  // Tap first question chip ("Can my kid with a hazelnut allergy eat this?")
  await page.getByTestId("question-chips").locator("button").first().click();

  // Recorded answer renders a Verdict + recorded badge + "Check the pack; labels change."
  const verdict = page.getByTestId("aisle-verdict");
  await verdict.waitFor({ state: "visible", timeout: 10000 });
  const verdictText = await verdict.innerText();
  if (!/contains hazelnut/i.test(verdictText)) {
    throw new Error(`Expected Contains hazelnut verdict, got: ${verdictText}`);
  }
  await page.getByTestId("recorded-badge").waitFor({ state: "visible" });

  // Also test FilterChips re-querying OFF with 0 model calls
  await page.getByTestId("aisle-filter-chips").locator("button").first().click();
  await page.getByTestId("zero-model-calls").waitFor({ state: "visible", timeout: 5000 });

  // Test Price per 100 g via Ask anything bar
  await page.getByLabel("Ask a question about this product").fill("What is the price per 100 g?");
  await page.getByRole("button", { name: "Ask" }).click();
  await page.getByTestId("aisle-price-calc").waitFor({ state: "visible", timeout: 5000 });

  if (errors.length > 0) {
    throw new Error(`Page errors detected: ${errors.join("; ")}`);
  }
  console.log("Playwright smoke test PASSED: home -> Nutella -> Verdict -> FilterChips (0 model calls) -> PricePer100g");
} finally {
  await browser.close();
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill("SIGTERM");
  }
}
process.exit(0);
