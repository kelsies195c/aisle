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

async function toggleTheme(page) {
  const btn = page.getByTestId("theme-toggle-btn");
  let opened = false;
  if (!(await btn.isVisible())) {
    await page.getByTestId("more-menu-btn").click();
    opened = true;
  }
  await btn.click();
  if (opened) {
    const close = page.getByTestId("more-sheet-close");
    if (await close.isVisible()) await close.click();
    else await page.mouse.click(4, 400);
  }
}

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

  // 1. Load Home (390px light & 1280px light/dark)
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  const statusPillText = await page.getByTestId("quota-status").innerText();
  if (/AISLE_LIVE/i.test(statusPillText) || !statusPillText.includes("Demo answers, live model resting")) {
    throw new Error(`Expected friendly resting status text, got: ${statusPillText}`);
  }
  await page.getByTestId("open-scanner-btn").waitFor({ state: "visible" });
  await page.getByTestId("try-asking").waitFor({ state: "visible" });
  const tryCount = await page.locator('[data-testid="try-asking"] button').count();
  if (tryCount !== 3) {
    throw new Error(`Expected 3 Try asking cards on Home, got: ${tryCount}`);
  }
  await page.getByTestId("mobile-tab-bar").waitFor({ state: "visible" });
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "01-home-mobile-light.png"), fullPage: true });

  await page.setViewportSize({ width: 1280, height: 860 });
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "01b-home-desktop-light.png"), fullPage: true });
  await toggleTheme(page);
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "01c-home-desktop-dark.png"), fullPage: true });
  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });

  // Verify camera error state in headless browser offers photo & demo fallbacks + shelf-label tag
  await page.getByTestId("open-scanner-btn").click();
  await page.locator('[data-testid^="camera-error-"]').waitFor({ state: "visible", timeout: 5000 });
  const camErrText = await page.locator('[data-testid^="camera-error-"]').innerText();
  if (!camErrText.includes("Point at the barcode")) {
    throw new Error(`Expected shelf-label corner tag on camera screen, got: ${camErrText}`);
  }
  await page.getByRole("button", { name: "Close scanner" }).click();

  // 2. Configure household profile -> Tree nuts allergy + Guest quick-add -> close
  await page.getByTestId("nav-profile-btn").click();
  await page.getByTestId("profile-sheet").waitFor({ state: "visible" });
  await page.getByTestId("allergen-chip-nuts").click();
  await page.getByTestId("guest-allergen-select").selectOption("peanuts");
  await page.getByTestId("add-guest-btn").click();
  await page.evaluate(() => {
    const modal = document.querySelector(".aisle-modal");
    if (modal) modal.scrollTop = 0;
  });
  await page.screenshot({ path: resolve(SHOTS_DIR, "02-profile-sheet-mobile.png"), fullPage: true });
  await page.getByTestId("profile-done-btn").click();

  // 3. Open Nutella demo -> assert single Nutri letter + NOVA, cleaned quantity, single verdict line -> tap verdict line for person view -> ask hazelnut question -> scroll into view -> recorded Verdict -> add to list
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByTestId("nutriscore-svg").waitFor({ state: "visible" });
  await page.getByTestId("nova-svg").waitFor({ state: "visible" });
  const cardText = await page.getByTestId("product-card-A").innerText();
  if (cardText.includes("400 g e")) {
    throw new Error(`Expected trailing 'e' stripped from quantity, got: ${cardText}`);
  }

  // Single verdict line under product name
  const verdictLine = page.getByTestId("verdict-line");
  await verdictLine.waitFor({ state: "visible" });
  const verdictStatus = await verdictLine.getAttribute("data-status");
  if (verdictStatus !== "red") {
    throw new Error(`Expected red verdict line for Nutella + nuts allergy, got: ${verdictStatus}`);
  }
  const verdictLineText = await verdictLine.innerText();
  if (!/not for/i.test(verdictLineText)) {
    throw new Error(`Expected "Not for ..." wording in verdict line, got: ${verdictLineText}`);
  }

  // Tapping verdict line opens person view
  await verdictLine.click();
  await page.getByTestId("person-chip-everyone").waitFor({ state: "visible" });

  // Record ProductCard document top position before streaming to verify zero layout jump even with mobile scroll-into-view
  const cardTopBefore = await page
    .getByTestId("product-card-A")
    .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);

  await page.getByTestId("question-chips").locator("button").first().click();
  const verdict = page.getByTestId("aisle-verdict");
  await verdict.waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("recorded-badge").waitFor({ state: "visible" });
  const openUiExpanded = await page.getByTestId("view-openui-toggle").getAttribute("aria-expanded");
  if (openUiExpanded !== "false") {
    throw new Error(`Expected View OpenUI toggle to be closed by default, got: ${openUiExpanded}`);
  }

  const cardTopAfter = await page
    .getByTestId("product-card-A")
    .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  if (Math.abs(cardTopAfter - cardTopBefore) > 2) {
    throw new Error(`Layout jump detected on ProductCard while streaming: ${cardTopBefore} -> ${cardTopAfter}`);
  }

  // Screenshot Product (Nutri-Score band + NOVA + per-person chips) + Red Strip + Verdict (mobile light & desktop dark)
  await page.waitForTimeout(240);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "03-verdict-profile-mobile-light.png"), fullPage: true });

  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
  await page.waitForTimeout(180);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "03b-verdict-desktop-dark.png"), fullPage: true });
  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });

  // Ask Saturday's guests question via Ask anything bar -> PeopleMatrix + dot indicators
  await page.getByLabel("Ask a question about this product").fill("Is this OK for Saturday's guests?");
  await page.getByRole("button", { name: "Ask" }).click();
  await page.getByTestId("aisle-people-matrix").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("people-matrix-mobile-cards").waitFor({ state: "visible", timeout: 5000 });
  const matrixOverflowMobile = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (matrixOverflowMobile) {
    throw new Error("Horizontal overflow detected on PeopleMatrix at 390px");
  }
  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("theme-toggle-btn").click();
  await page.getByTestId("more-sheet-close").click();
  await page.waitForTimeout(180);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "12b-people-matrix-mobile-dark.png"), fullPage: true });
  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("theme-toggle-btn").click();
  await page.getByTestId("more-sheet-close").click();

  const dotCount = await page.locator('[data-testid="answer-dots"] [role="tab"]').count();
  if (dotCount < 3) {
    throw new Error(`Expected at least 3 answer dots in stack, got: ${dotCount}`);
  }

  // Capture PeopleMatrix at 1280px light
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(240);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "12-people-matrix-desktop-light.png"), fullPage: true });

  // Capture Label Stack in 1280px dark and switch back to first label
  await toggleTheme(page);
  await page.getByTestId("stack-tab-1").click();
  await page.getByTestId("aisle-filter-chips").waitFor({ state: "visible", timeout: 5000 });
  await page.waitForTimeout(280);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "14-label-stack-desktop-dark.png"), fullPage: true });
  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });

  // Clear temporary guest before continuing swap/filter tests
  await page.getByTestId("nav-profile-btn").click();
  await page.getByTestId("clear-guests-btn").click();
  await page.getByTestId("profile-done-btn").click();

  // Add Nutella to shopping list via plain card button, then One-tap Swap -> replaces list item
  await page.getByTestId("card-add-to-list").click();
  await page.getByTestId("aisle-toast").waitFor({ state: "visible" });
  await page.getByTestId("card-swap-btn").click();
  await page.getByTestId("swap-modal").waitFor({ state: "visible" });
  await page.getByTestId("swap-candidate-card").waitFor({ state: "visible", timeout: 5000 });
  await page.getByTestId("swap-mini-compare").waitFor({ state: "visible" });
  await page.getByTestId("aisle-toast").waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await page.screenshot({ path: resolve(SHOTS_DIR, "13-swap-modal-mobile-light.png"), fullPage: true });
  await page.getByTestId("swap-confirm-btn").click();
  await page.getByTestId("aisle-toast").waitFor({ state: "visible" });

  // Also capture Swap modal in 1280px dark on the shopping list item
  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
  await page.getByTestId("nav-list-btn").click();
  await page.locator('[data-testid^="list-swap-"]').first().click();
  await page.getByTestId("swap-modal").waitFor({ state: "visible" });
  await page.getByTestId("swap-candidate-card").waitFor({ state: "visible", timeout: 5000 });
  await page.waitForTimeout(140);
  await page.screenshot({ path: resolve(SHOTS_DIR, "13b-swap-modal-desktop-dark.png"), fullPage: true });
  await page.getByRole("button", { name: "Close swap" }).click();
  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const swappedListText = await page.getByTestId("shopping-list-screen").innerText();
  if (!swappedListText.includes("Pure peanut butter") || swappedListText.includes("Nutella")) {
    throw new Error(`Expected Nutella replaced by Pure peanut butter in shopping list, got: ${swappedListText}`);
  }

  // Return to Nutella for remaining FilterChips + Shopping List checks
  await page.getByRole("button", { name: "Back to scanner" }).click();
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByTestId("question-chips").locator("button").first().click();
  await page.getByTestId("aisle-verdict").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("card-add-to-list").click();
  await page.getByTestId("aisle-toast").waitFor({ state: "visible" });

  // Also test FilterChips + ProductList at 390px light & 1280px dark theme (two-column layout)
  await page.getByTestId("aisle-filter-chips").locator("button").first().click();
  await page.getByTestId("zero-model-calls").waitFor({ state: "visible", timeout: 5000 });
  await page.getByTestId("aisle-toast").waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "04b-filters-mobile-light.png"), fullPage: true });

  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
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

  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "05b-shopping-list-mobile-light.png"), fullPage: true });
  await page.getByRole("button", { name: "Back to scanner" }).click();
  await page.getByRole("button", { name: "Back to home" }).click();

  // Verify History strip on Home
  await page.getByTestId("history-3017620422003").waitFor({ state: "visible" });
  await waitForVisibleImages(page);

  // Capture dark mobile home with Recent scans + Your household via More sheet
  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("theme-toggle-btn").click();
  await page.getByTestId("more-sheet-close").click();
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "10-home-mobile-dark.png"), fullPage: true });
  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("theme-toggle-btn").click();
  await page.getByTestId("more-sheet-close").click();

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
  const ocrStripStatus = await page.getByTestId("verdict-line").getAttribute("data-status");
  if (ocrStripStatus !== "red") {
    throw new Error(`Expected red verdict line for OCR hazelnuts label, got: ${ocrStripStatus}`);
  }

  // Also capture Compare screen at 390px and 1280px light theme
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").getByRole("button", { name: "Compare" }).click();
  await page.getByTestId("demo-5410126116953").click();
  await page.getByTestId("compare-header").waitFor({ state: "visible" });
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByTestId("product-card-B").waitFor({ state: "visible" });

  // Verify both compare columns sit side by side at 390px (same top offset) and only one combined At a glance
  const [boxA, boxB] = await Promise.all([
    page.getByTestId("product-card-A").boundingBox(),
    page.getByTestId("product-card-B").boundingBox(),
  ]);
  if (!boxA || !boxB || Math.abs(boxA.y - boxB.y) > 4 || boxB.x <= boxA.x) {
    throw new Error(`Expected compare columns side by side at 390px, got A=${JSON.stringify(boxA)} B=${JSON.stringify(boxB)}`);
  }
  const glanceCount = await page.getByTestId("at-a-glance").count();
  if (glanceCount !== 1) {
    throw new Error(`Expected 1 combined At a glance panel in compare mode, got: ${glanceCount}`);
  }

  await page.getByTestId("question-chips").getByText("Which is healthier?").click();
  await page.getByTestId("aisle-compare").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("recorded-badge").waitFor({ state: "visible", timeout: 10000 });
  const compareOverflowMobile = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  if (compareOverflowMobile) {
    throw new Error("Horizontal overflow detected on Compare screen at 390px");
  }
  const compareTableOverflow = await page.locator(".aisle-compare__scroll").evaluate(
    (el) => el.scrollWidth > el.clientWidth + 1,
  );
  if (compareTableOverflow) {
    throw new Error("Horizontal scroll inside NutrientCompare table at 390px");
  }

  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p13-compare-390.png"), fullPage: true });

  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("theme-toggle-btn").click();
  await page.getByTestId("more-sheet-close").click();
  await page.waitForTimeout(160);
  await page.screenshot({ path: resolve(SHOTS_DIR, "08b-compare-mobile-dark.png"), fullPage: true });
  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("theme-toggle-btn").click();
  await page.getByTestId("more-sheet-close").click();

  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(160);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p13-compare-1280.png"), fullPage: true });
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
        hourLeft: 29,
        hourCap: 30,
        dayLeft: 499,
        dayCap: 500,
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
        headers: { "Content-Type": "text/plain; charset=utf-8", "x-aisle-left": "29" },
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
  await toggleTheme(page);
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "09b-openui-stream-desktop-dark.png"), fullPage: true });
  await toggleTheme(page);
  await page.evaluate(() => window.__releaseStream?.());
  await page.getByTestId("live-badge").waitFor({ state: "visible", timeout: 5000 });

  // Store mode: reload in recorded quota mode, then tap 3 shelf items into the basket -> verify tick-off + duplicate 3s ignore -> Check my basket (recorded) -> BasketTable
  await page.unroute("**/api/quota");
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
  await page.reload({ waitUntil: "networkidle" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("store-mode-btn").click();
  await page.getByTestId("store-mode-screen").waitFor({ state: "visible" });

  // Tap 3 shelf items (Nutella is already on shopping list -> ticks off!)
  await page.getByTestId("store-demo-3017620422003").click();
  await page.getByTestId("basket-item-3017620422003").waitFor({ state: "visible" });
  await page.getByTestId("ticked-off-3017620422003").waitFor({ state: "visible" });

  // Immediate duplicate tap within 3 s is ignored
  await page.getByTestId("store-demo-3017620422003").click();
  await page.getByTestId("store-demo-5449000000996").click();
  await page.getByTestId("basket-item-5449000000996").waitFor({ state: "visible" });
  await page.getByTestId("store-demo-5411188124689").click();
  await page.getByTestId("basket-item-5411188124689").waitFor({ state: "visible" });

  const basketCount = await page.locator('[data-testid^="basket-item-"]').count();
  if (basketCount !== 3) {
    throw new Error(`Expected 3 basket items after 3 distinct shelf taps + 1 dup tap, got: ${basketCount}`);
  }

  await page.getByTestId("aisle-toast").waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await page.getByTestId("check-basket-btn").click();
  await page.getByTestId("aisle-basket-table").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("basket-mobile-cards").waitFor({ state: "visible", timeout: 5000 });
  const basketTableText = await page.getByTestId("aisle-basket-table").innerText();
  if (!basketTableText.includes("Nutella") || !basketTableText.includes("HAZELNUTS")) {
    throw new Error(`Expected BasketTable with Nutella and HAZELNUTS, got: ${basketTableText}`);
  }
  await page.screenshot({ path: resolve(SHOTS_DIR, "11-store-mode-basket-mobile-light.png"), fullPage: true });
  const storeOverflowMobile = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (storeOverflowMobile) {
    throw new Error("Horizontal overflow detected in Store mode at 390px");
  }
  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
  await page.waitForTimeout(140);
  await page.screenshot({ path: resolve(SHOTS_DIR, "11b-store-mode-basket-desktop-dark.png"), fullPage: true });
  await toggleTheme(page);
  const storeOverflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (storeOverflowDesktop) {
    throw new Error("Horizontal overflow detected in Store mode at 1280px");
  }
  await page.getByTestId("store-mode-back").click();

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
