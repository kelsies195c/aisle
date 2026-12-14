// Phase 9 e2e: everything on screen is touchable. Needs a built dist/ (npm run build).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const productsFixture = JSON.parse(readFileSync(resolve(process.cwd(), "tests/fixtures/off-products.json"), "utf8"));
const searchFixture = JSON.parse(readFileSync(resolve(process.cwd(), "tests/fixtures/off-search-spreads.json"), "utf8"));

const PORT = 4193;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SHOTS_DIR = resolve(process.cwd(), "docs/shots");
mkdirSync(SHOTS_DIR, { recursive: true });

function startPreviewServer() {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(
      process.execPath,
      [resolve(process.cwd(), "node_modules/vite/bin/vite.js"), "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
      { stdio: ["ignore", "pipe", "pipe"], detached: true },
    );
    let settled = false;
    const onData = (buf) => {
      if (!settled && buf.toString().includes(String(PORT))) {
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

const executablePath = "/usr/bin/google-chrome";
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
}

const server = await startPreviewServer();
const browser = await chromium.launch({ headless: true, executablePath: existsSync(executablePath) ? executablePath : undefined, args: ["--mute-audio"] });

async function shot(page, name) {
  for (const [w, h, tag] of [[390, 844, "390"], [1280, 860, "1280"]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(250);
    await page.screenshot({ path: resolve(SHOTS_DIR, `p9-${name}-${tag}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
}

async function sugarsInList(page) {
  const vals = await page.locator('[data-testid="aisle-product-list"] .aisle-metric-hero__val').allInnerTexts();
  return vals.map((v) => parseFloat(v));
}

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  let askCalls = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (r.url().includes("/api/ask")) askCalls++;
  });

  await page.route("**/api/quota", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ live: false, model: "recorded", hourLeft: 30, hourCap: 30, dayLeft: 500, dayCap: 500 }),
    }),
  );
  await page.route("https://world.openfoodfacts.org/api/v2/product/**", async (route) => {
    const code = route.request().url().match(/\/product\/(\d+)\.json/)?.[1];
    const data = code ? productsFixture[code] : null;
    await route.fulfill({ status: data ? 200 : 404, contentType: "application/json", body: JSON.stringify(data || { status: 0 }) });
  });
  await page.route("https://world.openfoodfacts.org/api/v2/search**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(searchFixture) }),
  );
  await page.route("https://world.openfoodfacts.org/cgi/search.pl**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(searchFixture) }),
  );

  await page.goto(BASE_URL, { waitUntil: "networkidle" });

  // Household: Me avoids tree nuts.
  await page.getByTestId("nav-profile-btn").click();
  await page.getByTestId("profile-sheet").waitFor({ state: "visible" });
  await page.getByTestId("allergen-chip-nuts").click();
  assert(await page.getByTestId("sheet-goals").isVisible(), "goals toggles in the household sheet");
  await page.getByTestId("profile-done-btn").click();

  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("at-a-glance").waitFor({ state: "visible" });
  // Drop the automatic household answer so the interactions start clean.
  await page.waitForTimeout(600);
  const askBefore = askCalls;

  // 1a. Tap the sugar pill -> green list, 0 model calls
  await page.getByTestId("traffic-pill-sugars").click();
  await page.getByTestId("aisle-product-list").first().waitFor({ state: "visible", timeout: 10000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="aisle-product-list"] .aisle-product-row').length > 0);
  const tone = await page.getByTestId("answer-screen").first().getAttribute("data-answer-tone");
  assert(tone === "green", `sugar pill answer should be green, got ${tone}`);
  assert(await page.getByTestId("instant-tag").isVisible(), "instant tag flashes");
  assert((await page.getByTestId("instant-tag").innerText()).includes("0 model calls"), "tag says 0 model calls");
  const sugarVals = await sugarsInList(page);
  assert(sugarVals.length > 1 && sugarVals.every((v, i) => i === 0 || v >= sugarVals[i - 1]), `sugar list ascending: ${sugarVals}`);
  await shot(page, "1-touch-label-sugar-pill");

  // 1b. Open "Ingredients and details" disclosure (closed by default) and tap Nutri-Score, ingredient, additive, allergen
  const disclosureOpen = await page.getByTestId("details-disclosure").evaluate((el) => el.hasAttribute("open"));
  assert(!disclosureOpen, "Ingredients and details disclosure is closed by default");
  await page.getByTestId("details-disclosure").locator("summary").click();
  await page.getByTestId("glance-nutriscore").click();
  await page.waitForFunction(() => document.querySelector('[data-testid="answer-screen"] .aisle-answer-screen__q')?.textContent?.includes("Nutri-Score A or B"));
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="aisle-product-list"] .aisle-product-row').length > 0);
  assert(await page.locator(".aisle-f-chip.is-active", { hasText: "Nutri-Score A/B" }).count() === 1, "A/B filter is on");

  // 1c. Ingredient word and additive pill
  await page.getByTestId("glance-ingredients").locator('[data-token="palm oil"]').click();
  await page.getByTestId("aisle-ingredients").waitFor({ state: "visible" });
  assert((await page.getByTestId("answer-screen").first().innerText()).toLowerCase().includes("palm oil"), "palm oil card");
  await page.getByTestId("glance-additives").locator("button").first().click();
  await page.getByTestId("aisle-additive").waitFor({ state: "visible" });

  // 1d. Allergen pill -> household verdict
  await page.getByTestId("glance-allergen-pill").first().click();
  await page.getByTestId("answer-screen").first().waitFor({ state: "visible" });
  const allergenTxt = (await page.getByTestId("answer-screen").first().innerText()).toLowerCase();
  assert(/can.t have|avoids/.test(allergenTxt), `allergen verdict mentions the person: ${allergenTxt.slice(0, 120)}`);
  await shot(page, "1b-touch-label-allergen");

  // 2. Tap the single household verdict line -> opens person view
  await page.getByTestId("verdict-line").click();
  await page.waitForFunction(() => document.querySelector('[data-testid="answer-screen"] .aisle-answer-screen__q')?.textContent?.includes("view"));
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="aisle-product-list"] .aisle-product-row').length > 0, null, { timeout: 10000 });
  const personTxt = (await page.getByTestId("answer-screen").first().innerText()).toLowerCase();
  assert(/can.t have this/.test(personTxt), "person view says why not");
  assert(await page.locator(".aisle-ingredients__mark").count() > 0, "matched words highlighted");
  assert((await page.locator('[data-testid="answer-screen-part"]').allInnerTexts()).join(" ").toLowerCase().includes("pick instead"), "pick instead block");
  await shot(page, "2-touch-person");
  await page.getByTestId("person-chip-everyone").click();
  await page.waitForFunction(() => document.querySelector('[data-testid="answer-screen"] .aisle-answer-screen__q')?.textContent?.includes("Everyone"));

  // 3a. "Less sugar" goal in Household sheet re-sorts the list, no model call (start from the salt-sorted list)
  await page.getByTestId("traffic-pill-salt").click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="aisle-product-list"] .aisle-product-row').length > 1);
  const before = await sugarsInList(page);
  await page.getByTestId("nav-profile-btn").click();
  await page.getByTestId("profile-sheet").waitFor({ state: "visible" });
  await page.getByTestId("goal-less_sugar").click();
  await page.getByTestId("goal-zero-calls").waitFor({ state: "visible" });
  await page.getByTestId("profile-done-btn").click();
  await page.getByTestId("active-goal-tag").waitFor({ state: "visible" });
  await page.getByTestId("goals-tag").first().waitFor({ state: "visible" });
  const after = await sugarsInList(page);
  assert(after.every((v, i) => i === 0 || v >= after[i - 1]), `list sorted by less sugar: ${after}`);
  console.log("goal re-sort", before.join(","), "->", after.join(","));
  await shot(page, "3a-goals-less-sugar");
  await page.getByTestId("nav-profile-btn").click();
  await page.getByTestId("goal-less_sugar").click();
  await page.getByTestId("profile-done-btn").click();

  // 3b. Portion slider rescales values and teaspoons appear only when slider is moved
  assert((await page.getByTestId("teaspoons").count()) === 0, "teaspoons hidden before sliding");
  const sugarFull = await page.getByTestId("traffic-val-sugars").innerText();
  await page.getByTestId("portion-slider").fill("15");
  await page.getByTestId("teaspoons-text").waitFor({ state: "visible" });
  const tsp15 = await page.getByTestId("teaspoons-text").innerText();
  const sugar15 = await page.getByTestId("traffic-val-sugars").innerText();
  assert(sugarFull !== sugar15, `slider changes sugar ${sugarFull} -> ${sugar15}`);
  await page.getByTestId("portion-slider").fill("30");
  const tsp30 = await page.getByTestId("teaspoons-text").innerText();
  assert(tsp15 !== tsp30, `slider changes teaspoons ${tsp15} -> ${tsp30}`);
  const portionLabel = await page.getByTestId("glance-portion-label").innerText();
  assert(/^per 30 g$/i.test(portionLabel), `portion label ${portionLabel}`);
  await page.getByTestId("glance-zero-calls").waitFor({ state: "visible" });
  await page.getByTestId("at-a-glance").scrollIntoViewIfNeeded();
  await shot(page, "3b-portion-slider");
  await page.getByTestId("portion-slider").fill("100");

  // 5a. Compare two list items locally via Select toggle
  await page.getByTestId("traffic-pill-sugars").click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="aisle-product-list"] .aisle-product-row').length > 1);
  assert((await page.getByTestId("row-compare").count()) === 0, "compare checkboxes hidden before Select");
  await page.getByTestId("select-compare-toggle").click();
  const boxes = page.getByTestId("row-compare");
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.getByTestId("inline-compare").waitFor({ state: "visible" });
  assert(await page.getByTestId("compare-zero-calls").isVisible(), "compare 0 model calls tag");
  assert((await page.getByTestId("compare-row").count()) >= 5, "compare rows");
  // 5b. Tapping a compare row highlights the winner column
  await page.getByTestId("inline-compare").getByTestId("compare-row").first().click();
  await page.waitForTimeout(150);
  assert((await page.locator('[data-testid="inline-compare"] th.is-picked').count()) <= 1, "one winner column");
  await shot(page, "5-compare-two-items");

  // 5c. Recorded (model-style) NutrientCompare: a row tap outlines the winner card and dims the other
  await page.getByRole("button", { name: "Back to home" }).click();
  await page.getByTestId("demo-3017620422003").click();
  await page.getByTestId("product-card-A").getByRole("button", { name: "Compare" }).click();
  await page.getByTestId("demo-5410126116953").click();
  await page.getByTestId("product-card-B").waitFor({ state: "visible" });
  const [cmpBoxA, cmpBoxB] = await Promise.all([
    page.getByTestId("product-card-A").boundingBox(),
    page.getByTestId("product-card-B").boundingBox(),
  ]);
  assert(cmpBoxA && cmpBoxB && Math.abs(cmpBoxA.y - cmpBoxB.y) <= 4 && cmpBoxB.x > cmpBoxA.x, "compare columns side by side at 390px");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "no horizontal overflow in compare at 390px");
  await page.getByTestId("question-chips").getByText("Which is healthier?").click();
  await page.getByTestId("aisle-compare").waitFor({ state: "visible", timeout: 10000 });
  await page.locator('[data-testid="aisle-compare"] [data-testid="compare-row"]').filter({ hasText: "Sugar" }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid^="product-card-"].is-win').length === 1 && document.querySelectorAll('[data-testid^="product-card-"].is-dim').length === 1);
  await shot(page, "5b-compare-row-highlight");
  await page.locator('[data-testid="aisle-compare"] [data-testid="compare-row"]').filter({ hasText: "Sugar" }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid^="product-card-"].is-win, [data-testid^="product-card-"].is-dim').length === 0);

  assert(askCalls === askBefore, `no model calls during touch (${askCalls - askBefore})`);

  // Session counter in More
  const more = page.getByTestId("more-menu-btn");
  await more.click();
  const counter = await page.getByTestId("session-counter").innerText();
  assert(/Model calls 0 · Instant answers \d+/.test(counter), `session counter: ${counter}`);
  console.log(counter.replace(/\s+/g, " "));
  await page.getByTestId("more-sheet-close").click();

  // 4. Store mode: swipe right = Got it, swipe left = Swap
  await page.getByTestId("nav-store-btn").click();
  await page.getByTestId("store-mode-screen").waitFor({ state: "visible" });
  await page.getByTestId("store-demo-3017620422003").click();
  await page.getByTestId("swipe-card").waitFor({ state: "visible" });
  async function drag(dx) {
    const box = await page.getByTestId("swipe-card").boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + 30;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y, { steps: 6 });
    await page.mouse.move(x + dx, y, { steps: 6 });
    return { up: () => page.mouse.up() };
  }
  // short drag does nothing
  let d = await drag(30);
  await d.up();
  assert(!(await page.getByTestId("swipe-stamp").count()), "short drag is ignored");
  // drag right: Got it
  d = await drag(160);
  await page.screenshot({ path: resolve(SHOTS_DIR, "p9-4-swipe-dragging-390.png"), fullPage: true });
  await d.up();
  await page.getByTestId("swipe-stamp").waitFor({ state: "visible" });
  assert((await page.getByTestId("aisle-toast").innerText()).includes("Got it"), "got-it toast");
  assert(await page.locator('[data-testid^="basket-item-"]').count() === 1, "in basket");
  await shot(page, "4a-swipe-got-it");
  // drag left: Swap sheet
  d = await drag(-160);
  await d.up();
  await page.getByTestId("swap-modal").waitFor({ state: "visible" });
  await page.getByTestId("swap-confirm-btn").waitFor({ state: "visible", timeout: 10000 });
  await shot(page, "4b-swipe-swap");
  await page.getByTestId("swap-confirm-btn").click();
  await page.getByTestId("swap-modal").waitFor({ state: "hidden" });
  // Keyboard fallback and buttons
  await page.getByTestId("store-swap-btn").click();
  await page.getByTestId("swap-modal").waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowRight");
  await page.getByTestId("swipe-stamp").waitFor({ state: "visible" });

  assert(errors.length === 0, `page errors: ${errors.join(" | ")}`);
  console.log("touch-e2e OK");
} finally {
  await browser.close();
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill("SIGTERM");
  }
}
