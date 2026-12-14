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

const PORT = 4182;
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

async function waitForVisibleImages(page) {
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((res) => {
          const t = setTimeout(res, 5000);
          img.addEventListener("load", () => { clearTimeout(t); res(); }, { once: true });
          img.addEventListener("error", () => { clearTimeout(t); res(); }, { once: true });
        });
      }),
    );
  });
  await page.waitForTimeout(180);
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

  await page.goto(BASE_URL, { waitUntil: "networkidle" });

  // 1. Meal mode (recorded): plan -> ingredient list -> add missing to list
  await page.getByTestId("nav-meal-btn").click();
  await page.getByTestId("meal-mode-screen").waitFor({ state: "visible" });
  await page.getByTestId("meal-preset-mixed").click();

  await page.getByTestId("aisle-meal-plan").waitFor({ state: "visible", timeout: 10000 });
  await page.getByTestId("aisle-ingredient-list").waitFor({ state: "visible", timeout: 10000 });

  const disclaimer = await page.getByTestId("meal-dish-disclaimer").first().innerText();
  if (!disclaimer.includes("Suggested recipe, check ingredients against your packs")) {
    throw new Error(`Missing meal disclaimer: ${disclaimer}`);
  }

  // Screenshot: Meal plan (390 light & 1280 dark)
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-meal-plan-390-light.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-meal-plan-1280-dark.png"), fullPage: true });
  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });

  // Scale servings 4 -> 6 then add missing to list
  await page.getByTestId("servings-inc").click();
  await page.getByTestId("servings-inc").click();
  const srvTxt = await page.getByTestId("servings-value").innerText();
  if (srvTxt !== "6 srv") {
    throw new Error(`Expected 6 srv after incrementing twice, got: ${srvTxt}`);
  }
  await page.getByTestId("add-missing-btn").click();
  await page.getByTestId("aisle-toast").waitFor({ state: "visible" });

  // Verify items landed in Shopping List grouped by aisle and tagged with dish name
  await page.getByTestId("nav-list-btn").click();
  await page.getByTestId("shopping-list-screen").waitFor({ state: "visible" });
  const listText = await page.getByTestId("shopping-list-screen").innerText();
  if (!listText.includes("Oat drink") || !listText.includes("Creamy Chickpea")) {
    throw new Error(`Expected recipe ingredients tagged with dish name in shopping list, got: ${listText}`);
  }
  await page.getByTestId("aisle-toast").waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-ingredient-list-to-list-390-light.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-ingredient-list-to-list-1280-dark.png"), fullPage: true });
  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });

  // 2. Store mode tap ticks a recipe ingredient
  await page.getByTestId("nav-store-btn").click();
  await page.getByTestId("store-mode-screen").waitFor({ state: "visible" });
  await page.getByTestId("store-demo-5411188124689").click(); // Alpro Oat Drink matches "Oat drink"
  await page.getByTestId("store-latest-meal-ticked").waitFor({ state: "visible", timeout: 5000 });
  const mealTickText = await page.getByTestId("store-latest-meal-ticked").innerText();
  if (!/Oat drink/i.test(mealTickText)) {
    throw new Error(`Expected Store mode to tick Oat drink recipe ingredient, got: ${mealTickText}`);
  }

  // Also drop Nutella & Coca-Cola into history via home scanner for rich Weekly Report stats
  await page.getByTestId("store-mode-back").click();
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByTestId("demo-5449000000996").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByTestId("demo-5411188124689").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });

  // 3. Cook mode: open from Meal tab -> mise en place -> scenes -> Next / Back + running timer -> final confetti
  await page.getByTestId("nav-meal-btn").click();
  await page.getByTestId("active-meal-cook-0").click();
  await page.getByTestId("cook-mode-fullscreen").waitFor({ state: "visible", timeout: 10000 });

  // Mise en place screen shows before Step 1
  await page.getByTestId("cook-mise-en-place").waitFor({ state: "visible", timeout: 5000 });
  const miseCount = await page.getByTestId("cook-mise-item").count();
  if (miseCount < 3) {
    throw new Error(`Expected ingredient checklist items in mise en place, got: ${miseCount}`);
  }
  await page.getByTestId("cook-mise-check").first().click();
  await page.screenshot({ path: resolve(SHOTS_DIR, "p11-cook-mise-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p11-cook-mise-1280.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.getByTestId("cook-mise-start-btn").click();

  const step1Counter = await page.getByTestId("cook-step-counter").innerText();
  if (!step1Counter.includes("Step 1 of")) {
    throw new Error(`Expected Step 1 in Cook mode, got: ${step1Counter}`);
  }
  const step1Caption = await page.getByTestId("cook-scene-caption").innerText();
  if (!step1Caption.includes("Scene picked by OpenUI: boil")) {
    throw new Error(`Expected OpenUI-picked boil scene on Step 1, got: ${step1Caption}`);
  }

  // Start timer on step 1, wait 1.1s so ring timer counts down
  await page.getByTestId("cook-start-timer-btn").click();
  await page.getByTestId("cook-timer-tag").first().waitFor({ state: "visible" });
  await page.waitForTimeout(1150);

  // Screenshot: Cook mode with running timer & animated scene (390 & 1280)
  await page.screenshot({ path: resolve(SHOTS_DIR, "p11-cook-step-390.png"), fullPage: true });
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-cook-mode-timer-390-light.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p11-cook-step-1280.png"), fullPage: true });
  await page.getByTestId("cook-theme-toggle-btn").click();
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-cook-mode-timer-1280-dark.png"), fullPage: true });
  await page.getByTestId("cook-theme-toggle-btn").click();
  await page.setViewportSize({ width: 390, height: 844 });

  // Next -> verify Step 2 scene -> start 2nd concurrent timer -> Back -> Final step confetti
  await page.getByTestId("cook-next-btn").click();
  const step2Counter = await page.getByTestId("cook-step-counter").innerText();
  if (!step2Counter.includes("Step 2 of")) {
    throw new Error(`Expected Step 2 after Next, got: ${step2Counter}`);
  }
  const step2Scene = await page.getByTestId("cook-scene-stage").getAttribute("data-scene");
  if (!step2Scene) {
    throw new Error("Expected a scene on Step 2");
  }
  await page.getByTestId("cook-start-timer-btn").click();
  const timerCount = await page.getByTestId("cook-timer-tag").count();
  if (timerCount !== 2) {
    throw new Error(`Expected 2 concurrent timers, got: ${timerCount}`);
  }
  await page.getByTestId("cook-prev-btn").click();
  const backCounter = await page.getByTestId("cook-step-counter").innerText();
  if (!backCounter.includes("Step 1 of")) {
    throw new Error(`Expected Step 1 after Back, got: ${backCounter}`);
  }

  // Advance to final step -> serve scene + confetti + Enjoy your meal
  while (await page.getByTestId("cook-next-btn").isVisible()) {
    await page.getByTestId("cook-next-btn").click();
    await page.waitForTimeout(240);
  }
  await page.getByTestId("cook-enjoy-banner").waitFor({ state: "visible", timeout: 5000 });
  const finalScene = await page.getByTestId("cook-scene-stage").getAttribute("data-scene");
  if (finalScene !== "serve") {
    throw new Error(`Expected serve scene on final step, got: ${finalScene}`);
  }
  const confettiCount = await page.locator('[data-testid="cook-confetti"] .confetti-piece').count();
  if (confettiCount < 6) {
    throw new Error(`Expected confetti pieces on final step, got: ${confettiCount}`);
  }
  await page.waitForTimeout(250);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p11-cook-final-390.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p11-cook-final-1280.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });

  await page.getByTestId("cook-exit-btn").click();

  // 4. Weekly report ("This week") + Ideas button (via mobile More sheet at 390px)
  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("nav-week-btn").click();
  await page.getByTestId("weekly-report-screen").waitFor({ state: "visible" });
  const scannedVal = await page.getByTestId("weekly-metric-scanned").innerText();
  if (!scannedVal.includes("3")) {
    throw new Error(`Expected 3 scanned items in weekly report, got: ${scannedVal}`);
  }
  await page.getByTestId("weekly-ideas-btn").click();
  await page.getByTestId("aisle-swap-idea").first().waitFor({ state: "visible", timeout: 10000 });

  await page.waitForTimeout(150);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-weekly-report-390-light.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-weekly-report-1280-dark.png"), fullPage: true });
  await toggleTheme(page);
  await page.setViewportSize({ width: 390, height: 844 });

  // 5. Turkish language answer (select language via mobile More sheet at 390px)
  await page.getByTestId("more-menu-btn").click();
  await page.getByTestId("lang-select").selectOption("tr");
  await page.getByTestId("more-sheet-close").click();
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").waitFor({ state: "visible" });
  await page.getByTestId("question-chips").locator("button").first().click();
  await page.getByTestId("aisle-verdict").waitFor({ state: "visible", timeout: 10000 });
  const trVerdict = await page.getByTestId("aisle-verdict").innerText();
  if (!/FINDIK|SÜT/i.test(trVerdict)) {
    throw new Error(`Expected Turkish answer verdict, got: ${trVerdict}`);
  }

  await page.waitForTimeout(200);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-turkish-answer-390-light.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 860 });
  await toggleTheme(page);
  await waitForVisibleImages(page);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p6-turkish-answer-1280-dark.png"), fullPage: true });

  // Check zero horizontal overflow at 1280 & 390
  for (const vp of [
    { width: 1280, height: 860 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(vp);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) {
      throw new Error(`Horizontal overflow detected in Phase 6 E2E at ${vp.width}px`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Page errors detected: ${errors.join("; ")}`);
  }

  console.log(
    "Phase 6 Playwright E2E PASSED: meal plan (recorded) -> add missing to list -> store-mode tick -> cook mode next/back + 2 timers -> weekly report + swap ideas -> Turkish answer (10 screenshots saved)",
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
