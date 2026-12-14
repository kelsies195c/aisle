import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const productsFixture = JSON.parse(
  readFileSync(resolve(process.cwd(), "tests/fixtures/off-products.json"), "utf8"),
);
const searchFixture = JSON.parse(
  readFileSync(resolve(process.cwd(), "tests/fixtures/off-search-spreads.json"), "utf8"),
);
const fixtureImagePath = resolve(process.cwd(), "tests/fixtures/label-fixture.png");

const PORT = 4181;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SHOTS_DIR = resolve(process.cwd(), "docs/shots");

function startPreviewServer() {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(
      process.execPath,
      [
        resolve(process.cwd(), "node_modules/vite/bin/vite.js"),
        "preview",
        "--host",
        "127.0.0.1",
        "--port",
        String(PORT),
        "--strictPort",
      ],
      { stdio: ["ignore", "pipe", "pipe"], detached: true },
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

async function generateOcrFixtureIfNeeded(browser) {
  if (existsSync(fixtureImagePath)) return;
  const page = await browser.newPage({ viewport: { width: 800, height: 320 } });
  await page.setContent(`
    <html>
      <body style="margin:0;background:#ffffff;display:flex;align-items:center;justify-content:center;height:100vh;font-family:Arial,sans-serif;">
        <div style="padding:28px;border:3px solid #111;max-width:720px;color:#000;background:#fff;">
          <div style="font-size:26px;font-weight:700;letter-spacing:0.5px;line-height:1.45;">
            INGREDIENTS: SUGAR, HAZELNUTS (14%),<br/>
            WHEAT FLOUR, SKIMMED MILK POWDER.
          </div>
        </div>
      </body>
    </html>
  `);
  await page.screenshot({ path: fixtureImagePath });
  await page.close();
}

async function waitForVisibleImages(page) {
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll("img")).filter(
      (img) => img.loading !== "lazy" || img.getBoundingClientRect().top < window.innerHeight + 200,
    );
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((res) => {
          const t = setTimeout(res, 5000);
          img.addEventListener(
            "load",
            () => {
              clearTimeout(t);
              res();
            },
            { once: true },
          );
          img.addEventListener(
            "error",
            () => {
              clearTimeout(t);
              res();
            },
            { once: true },
          );
        });
      }),
    );
  });
  await page.waitForTimeout(220);
}

const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => existsSync(p));

mkdirSync(SHOTS_DIR, { recursive: true });
const server = await startPreviewServer();
const browser = await chromium.launch({
  headless: true,
  ...(executablePath ? { executablePath } : {}),
  args: ["--mute-audio"],
});

try {
  await generateOcrFixtureIfNeeded(browser);

  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  const externalRequests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (req) => {
    const u = req.url();
    if (
      !u.startsWith(BASE_URL) &&
      !u.startsWith("data:") &&
      !u.startsWith("blob:") &&
      !u.startsWith("https://world.openfoodfacts.org") &&
      !u.startsWith("https://images.openfoodfacts.org")
    ) {
      externalRequests.push(u);
    }
  });

  await page.route("**/api/quota", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        live: false,
        model: "recorded",
        hourLeft: 12,
        hourCap: 12,
        dayLeft: 300,
        dayCap: 300,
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

  await page.route("https://world.openfoodfacts.org/cgi/search.pl**", async (route) => {
    const url = new URL(route.request().url());
    const term = url.searchParams.get("search_terms") || "";
    if (term.toLowerCase().includes("spread") || term.toLowerCase().includes("nutella")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(searchFixture),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ products: [] }),
      });
    }
  });

  // 1. Load Home (390px light)
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  const statusPillText = await page.getByTestId("quota-status").innerText();
  if (/AISLE_LIVE/i.test(statusPillText) || !statusPillText.includes("Demo answers (live model resting)")) {
    throw new Error(`Expected friendly resting status pill, got: ${statusPillText}`);
  }
  await page.getByTestId("how-it-works-line").waitFor({ state: "visible" });
  await page.screenshot({ path: resolve(SHOTS_DIR, "01-home-mobile-light.png"), fullPage: true });

  // Verify camera error state in headless browser offers photo & demo fallbacks
  await page.getByTestId("open-scanner-btn").click();
  await page.locator('[data-testid^="camera-error-"]').waitFor({ state: "visible", timeout: 5000 });
  await page.getByRole("button", { name: "Close scanner" }).click();

  // 2. Configure household profile -> Tree nuts allergy -> close
  await page.getByTestId("nav-profile-btn").click();
  await page.getByTestId("profile-sheet").waitFor({ state: "visible" });
  await page.getByTestId("allergen-chip-nuts").click();
  await page.screenshot({ path: resolve(SHOTS_DIR, "02-profile-sheet-mobile.png"), fullPage: true });
  await page.getByTestId("profile-done-btn").click();

  // 3. Open Nutella demo -> assert red profile strip -> ask hazelnut chip -> recorded Verdict -> add to list -> list shows it
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });

  const strip = page.getByTestId("profile-strip");
  await strip.waitFor({ state: "visible" });
  const stripStatus = await strip.getAttribute("data-status");
  if (stripStatus !== "red") {
    throw new Error(`Expected red profile strip for Nutella + nuts allergy, got: ${stripStatus}`);
  }
  const stripText = await strip.innerText();
  if (!/check the pack/i.test(stripText)) {
    throw new Error(`Expected "check the pack" wording in profile strip, got: ${stripText}`);
  }

  // Record ProductCard top position before streaming to verify zero layout jump
  const cardTopBefore = await page.getByTestId("product-card-A").evaluate((el) => el.getBoundingClientRect().top);

  await page.getByTestId("question-chips").locator("button").first().click();
  const verdict = page.getByTestId("aisle-verdict");
  await verdict.waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("recorded-badge").waitFor({ state: "visible" });
  const openUiExpanded = await page.getByTestId("view-openui-toggle").getAttribute("aria-expanded");
  if (openUiExpanded !== "false") {
    throw new Error(`Expected View OpenUI toggle to be closed by default, got: ${openUiExpanded}`);
  }

  const cardTopAfter = await page.getByTestId("product-card-A").evaluate((el) => el.getBoundingClientRect().top);
  if (Math.abs(cardTopAfter - cardTopBefore) > 2) {
    throw new Error(`Layout jump detected on ProductCard while streaming: ${cardTopBefore} -> ${cardTopAfter}`);
  }

  // Screenshot Product + Red Strip + Verdict (mobile light)
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "03-verdict-profile-mobile-light.png"), fullPage: true });

  // Add Nutella to shopping list via plain card button
  await page.getByTestId("card-add-to-list").click();
  await page.getByTestId("aisle-toast").waitFor({ state: "visible" });

  // Also test FilterChips + ProductList at 1280px dark theme (two-column layout)
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.getByTestId("aisle-filter-chips").locator("button").first().click();
  await page.getByTestId("zero-model-calls").waitFor({ state: "visible", timeout: 5000 });
  await page.getByTestId("theme-toggle-btn").click();
  await page.getByTestId("aisle-toast").waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "04-filters-desktop-dark.png"), fullPage: true });

  // Navigate to Shopping List screen -> verify Nutella + red profile strip are shown
  await page.getByTestId("nav-list-btn").click();
  const listScreen = page.getByTestId("shopping-list-screen");
  await listScreen.waitFor({ state: "visible" });
  const listText = await listScreen.innerText();
  if (!listText.includes("Nutella")) {
    throw new Error(`Expected Nutella in shopping list, got: ${listText}`);
  }
  await page.getByTestId("profile-strip-compact").first().waitFor({ state: "visible" });
  await page.getByTestId("aisle-toast").waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await page.screenshot({ path: resolve(SHOTS_DIR, "05-shopping-list-desktop-dark.png"), fullPage: true });

  // Switch back to light theme & 390px mobile, test OpenUI Mutation("addToList") on Pringles E471
  await page.getByTestId("theme-toggle-btn").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Back to scanner" }).click();
  await page.getByRole("button", { name: "Back to home" }).click();

  // Verify History strip & Your household chip row on Home
  await page.getByTestId("history-3017620422003").waitFor({ state: "visible" });
  await page.getByTestId("home-household-row").waitFor({ state: "visible" });
  await waitForVisibleImages(page);

  // Capture dark mobile home with Recent scans + Your household
  await page.getByTestId("theme-toggle-btn").click();
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "10-home-mobile-dark.png"), fullPage: true });
  await page.getByTestId("theme-toggle-btn").click();

  // Open Pringles -> What is E471? -> click OpenUI Mutation Button ("Add to shopping list")
  await page.getByTestId("demo-5053990156009").click();
  await page.getByTestId("question-chips").getByText(/What is E471/i).click();
  await page.getByTestId("aisle-additive").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("answer-screen").getByRole("button", { name: "Add to shopping list" }).click();
  await page.getByTestId("nav-list-btn").click();
  const updatedListText = await page.getByTestId("shopping-list-screen").innerText();
  if (!updatedListText.includes("Pringles") && !updatedListText.includes("Original")) {
    throw new Error(`Expected Pringles added via OpenUI Mutation in shopping list, got: ${updatedListText}`);
  }

  // 4. Test Not-found -> Photo OCR path with fixture image (zero CDN requests)
  await page.getByRole("button", { name: "Back to scanner" }).click();
  await page.getByRole("button", { name: "Back to home" }).click();

  const lookupInput = page.getByLabel("Barcode or product name");
  await lookupInput.fill("9999999999991");
  await page.getByRole("button", { name: "Look up product" }).click();

  await page.getByTestId("not-found-screen").waitFor({ state: "visible" });
  await page.getByTestId("add-on-off-link").waitFor({ state: "visible" });
  await page.getByTestId("aisle-toast").waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await page.screenshot({ path: resolve(SHOTS_DIR, "06-not-found-mobile-light.png"), fullPage: true });

  // Upload OCR fixture image
  await page.getByTestId("ocr-file-input").setInputFiles(fixtureImagePath);
  const textarea = page.getByTestId("ocr-textarea");
  await textarea.waitFor({ state: "visible", timeout: 30000 });
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-testid="ocr-textarea"]');
      return el && "value" in el && el.value.trim().length > 10;
    },
    { timeout: 30000 },
  );
  const ocrText = await textarea.inputValue();
  if (!/hazelnut|sugar|milk|wheat/i.test(ocrText)) {
    throw new Error(`Expected OCR to extract ingredients words, got: ${ocrText}`);
  }
  await page.getByLabel("Product name (optional)").fill("Bakery Hazelnut Spread");
  await page.screenshot({ path: resolve(SHOTS_DIR, "07-ocr-review-mobile-light.png"), fullPage: true });

  await page.getByTestId("ocr-use-btn").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  const ocrStripStatus = await page.getByTestId("profile-strip").getAttribute("data-status");
  if (ocrStripStatus !== "red") {
    throw new Error(`Expected red profile strip for OCR hazelnuts label, got: ${ocrStripStatus}`);
  }

  // Also capture Compare screen at 1280px light theme
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").getByRole("button", { name: "Compare" }).click();
  await page.getByTestId("demo-5410126116953").click();
  await page.getByTestId("product-card-B").waitFor({ state: "visible" });
  await page.getByTestId("question-chips").getByText("Which is healthier?").click();
  await page.getByTestId("aisle-compare").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("recorded-badge").waitFor({ state: "visible", timeout: 10000 });
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "08-compare-desktop-light.png"), fullPage: true });

  // Capture mid-stream OpenUI shot at 1280px light with "Building your screen…" and "View OpenUI" open
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.unroute("**/api/quota");
  await page.route("**/api/quota", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        live: true,
        model: "qwen3-next-80b-instruct",
        hourLeft: 11,
        hourCap: 12,
        dayLeft: 299,
        dayCap: 300,
      }),
    });
  });

  await page.reload({ waitUntil: "networkidle" });
  // Intercept fetch("/api/ask") in page so we can hold the stream mid-flight after emitting partial lines
  await page.evaluate(() => {
    window.__releaseStream = null;
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
      if (!url.includes("/api/ask")) return origFetch(input, init);
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(
            encoder.encode(
              [
                "root = Stack([verdict, ingredients, altCard])",
                'verdict = Verdict("contains", "CONTAINS HAZELNUT", ["Ingredients list HAZELNUTS (13%)", "Allergens tag declares nuts"], "Check the pack; labels change.")',
                'ingredients = IngredientText("sugar, palm oil, HAZELNUTS (13%), skimmed MILK powder (8.7%), low-fat cocoa (7.4%), emulsifiers: lecithins (SOYA), vanillin.", ["HAZELNUTS", "nuts"])',
                '$selected = ""',
                'q = Query("similar", {category: "cocoa-and-hazelnuts-spreads", sortBy: "sugars_asc", filters: $selected}, {products: [], category: "cocoa-and-hazelnuts-spreads", totalFetched: 0})',
              ].join("\n") + "\n",
            ),
          );
          window.__releaseStream = () => {
            controller.enqueue(
              encoder.encode(
                'filters = FilterChips(["no_palm_oil", "vegan", "nutriscore_ab", "low_sugar"], $selected)\nlist = ProductList(q)\naltCard = Card([filters, list])\n',
              ),
            );
            controller.close();
          };
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "x-aisle-left": "11" },
      });
    };
  });

  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByTestId("question-chips").locator("button").first().click();
  await page.getByTestId("building-screen-label").waitFor({ state: "visible", timeout: 5000 });
  await page.getByTestId("aisle-verdict").waitFor({ state: "visible", timeout: 5000 });
  await page.getByTestId("view-openui-toggle").click();
  await page.waitForTimeout(260);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "09-openui-stream-desktop-light.png"), fullPage: true });
  await page.evaluate(() => window.__releaseStream?.());
  await page.getByTestId("live-badge").waitFor({ state: "visible", timeout: 5000 });

  const hasDevEnvText = await page.evaluate(() => document.body.innerText.includes("AISLE_LIVE"));
  if (hasDevEnvText) {
    throw new Error("Developer env name AISLE_LIVE appeared in the UI");
  }

  // Verify no horizontal overflow at 390px and 1280px
  for (const vp of [
    { width: 390, height: 844 },
    { width: 1280, height: 860 },
  ]) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) {
      throw new Error(`Horizontal overflow detected at ${vp.width}px`);
    }
  }

  // Verify zero external CDN requests (Tesseract loaded strictly from /tesseract/)
  if (externalRequests.length > 0) {
    throw new Error(`Unexpected external requests (possible CDN leak): ${externalRequests.join(", ")}`);
  }

  if (errors.length > 0) {
    throw new Error(`Page errors detected: ${errors.join("; ")}`);
  }

  console.log(
    "Playwright E2E PASSED: profile red strip -> Verdict -> addToList (plain + Mutation) -> Shopping List -> History -> Not Found -> offline Tesseract OCR -> OpenUI live drawer -> 10 screenshots saved",
  );
} finally {
  await browser.close();
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill("SIGTERM");
  }
}
process.exit(0);
