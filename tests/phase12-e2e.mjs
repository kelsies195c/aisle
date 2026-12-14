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

const PORT = 4188;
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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error("[pageerror]", e.message);
    errors.push(e.message);
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error("[browser console.error]", msg.text());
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

  // Seed Ada (tree nut allergy) and Can (vegan) in household profile before loading
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "aisle:profile:v1",
      JSON.stringify({
        people: [
          { id: "ada", name: "Ada", allergies: ["nuts"], diets: [], avoidWords: [] },
          { id: "can", name: "Can", allergies: [], diets: ["vegan"], avoidWords: [] },
        ],
      }),
    );
  });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });

  // Scan Alpro Oat Drink into recent scans so "you have this" triggers for oat drink + olive oil
  await page.getByTestId("demo-5411188124689").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Back to home" }).click();

  // Plan a creamy pasta meal in Meal mode
  await page.getByTestId("nav-meal-btn").click();
  await page.getByTestId("meal-mode-screen").waitFor({ state: "visible" });
  await page.getByTestId("meal-prompt-input").fill("Creamy mushroom pasta with cream for 4");
  await page.getByTestId("meal-plan-submit").click();

  await page.getByTestId("aisle-meal-plan").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("aisle-ingredient-list").waitFor({ state: "visible", timeout: 10000 });

  // Verify "I don't have this" exists on IngredientList rows on the Plan screen too
  const planSwapBtns = page.getByTestId("ingredient-swap-btn");
  const swapBtnCount = await planSwapBtns.count();
  if (swapBtnCount < 3) {
    throw new Error(`Expected "I don't have this" buttons on Plan screen rows, got ${swapBtnCount}`);
  }

  // Open Cook mode for Creamy Mushroom Pasta
  await page.getByTestId("meal-cook-btn-0").click();
  await page.getByTestId("cook-mode-fullscreen").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("cook-mise-en-place").waitFor({ state: "visible", timeout: 5000 });

  // Start cooking -> advance to Step 3 (which has 200 ml cream)
  await page.getByTestId("cook-mise-start-btn").click();
  await page.getByTestId("cook-next-btn").click(); // Step 2
  await page.getByTestId("cook-next-btn").click(); // Step 3

  const step3Text = await page.getByTestId("cook-step-text").innerText();
  if (!/200 ml cream/i.test(step3Text)) {
    throw new Error(`Expected Step 3 to mention 200 ml cream, got: ${step3Text}`);
  }

  // Tap "cream" pill -> opens bottom sheet -> tap "I don't have this"
  await page.getByTestId("cook-step-ingredient").filter({ hasText: /cream/i }).first().click();
  await page.getByTestId("ingredient-swap-sheet").waitFor({ state: "visible" });
  const sheetQty = await page.getByTestId("swap-sheet-qty").innerText();
  if (!/200 ml/i.test(sheetQty)) {
    throw new Error(`Expected 200 ml quantity in sheet, got: ${sheetQty}`);
  }

  await page.getByTestId("swap-sheet-missing-btn").click();
  await page.getByTestId("substitute-options-list").waitFor({ state: "visible" });

  // Verify "you have this" appears first on oat drink + olive oil
  const firstCardText = await page.getByTestId("substitute-option-card").first().innerText();
  if (!/oat drink \+ olive oil/i.test(firstCardText) || !/you have this/i.test(firstCardText)) {
    throw new Error(`Expected "oat drink + olive oil" with "you have this" first, got: ${firstCardText}`);
  }

  // Verify nut-containing substitute is flagged for Ada
  const conflictNotes = await page.getByTestId("substitute-conflict-note").allInnerTexts();
  if (!conflictNotes.some((txt) => /Not for Ada · contains nuts/i.test(txt))) {
    throw new Error(`Expected "Not for Ada · contains nuts" flag, got: ${JSON.stringify(conflictNotes)}`);
  }

  // Screenshot 1: substitution sheet at 390 & 1280
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p12-swap-sheet-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p12-swap-sheet-1280.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });

  // Pick "oat drink + olive oil"
  await page.getByTestId("substitute-use-btn").first().click();
  await page.getByTestId("ingredient-swap-sheet").waitFor({ state: "detached", timeout: 5000 });

  // Verify banner, Step 3 text update, and highlight
  const banner = await page.getByTestId("cook-swap-banner").innerText();
  if (!/Swapped .*cream.* → oat drink \+ olive oil/i.test(banner) || !/Steps 3 and 4 updated/i.test(banner)) {
    throw new Error(`Unexpected swap banner text: ${banner}`);
  }
  const updatedStep3 = await page.getByTestId("cook-step-text").innerText();
  if (!/150 ml oat drink \+ 50 ml olive oil/i.test(updatedStep3)) {
    throw new Error(`Expected Step 3 to update with 150 ml oat drink + 50 ml olive oil, got: ${updatedStep3}`);
  }
  const step3Highlighted = await page.getByTestId("cook-step-copy").getAttribute("data-highlighted");
  if (step3Highlighted !== "true") {
    throw new Error(`Expected Step 3 to be highlighted after swap`);
  }

  // Screenshot 2: applied swap + banner + highlight at 390 & 1280
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p12-swap-applied-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p12-swap-applied-1280.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });

  // Advance to Step 4 and verify later step also updated & highlighted
  await page.getByTestId("cook-next-btn").click();
  const updatedStep4 = await page.getByTestId("cook-step-text").innerText();
  if (!/oat drink \+ olive oil/i.test(updatedStep4)) {
    throw new Error(`Expected Step 4 to update with oat drink + olive oil, got: ${updatedStep4}`);
  }
  const step4Highlighted = await page.getByTestId("cook-step-copy").getAttribute("data-highlighted");
  if (step4Highlighted !== "true") {
    throw new Error(`Expected Step 4 to be highlighted after swap`);
  }

  // Check Mise en place records the swap
  await page.getByTestId("cook-prep-btn").click();
  await page.getByTestId("cook-mise-swap").waitFor({ state: "visible" });
  const miseSwapText = await page.getByTestId("cook-mise-swap").innerText();
  if (!/Cream → oat drink \+ olive oil/i.test(miseSwapText)) {
    throw new Error(`Expected mise en place swap note, got: ${miseSwapText}`);
  }

  // Screenshot 3: mise en place with recorded swap at 390 & 1280
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p12-swap-mise-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p12-swap-mise-1280.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });

  // Undo works
  await page.getByTestId("cook-swap-undo-btn").click();
  await page.getByTestId("cook-swap-banner").waitFor({ state: "detached", timeout: 3000 });
  await page.getByTestId("cook-mise-start-btn").click();
  await page.getByTestId("cook-next-btn").click();
  await page.getByTestId("cook-next-btn").click();
  const revertedStep3 = await page.getByTestId("cook-step-text").innerText();
  if (!/200 ml cream/i.test(revertedStep3)) {
    throw new Error(`Expected Undo to revert Step 3 back to 200 ml cream, got: ${revertedStep3}`);
  }

  // Check zero horizontal overflow at 1280 & 390
  for (const vp of [
    { width: 1280, height: 860 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) {
      throw new Error(`Horizontal overflow detected in Phase 12 E2E at ${vp.width}px`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Page errors detected: ${errors.join("; ")}`);
  }

  console.log("Phase 12 Playwright E2E PASSED: swap sheet, Ada flag, you-have-this sort, step updates + highlight, banner, mise record, and undo.");
} finally {
  await browser.close();
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill("SIGTERM");
  }
}
process.exit(0);
