const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { existsSync, mkdirSync, mkdtempSync, readFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { chromium } = require("../verification/node_modules/playwright-core");

const root = path.resolve(__dirname, "..");
const webPort = process.env.PARTLOOP_SMOKE_PORT || "3000";
const apiPort = process.env.PARTLOOP_SMOKE_API_PORT || "8000";
const host = `http://127.0.0.1:${webPort}`;
const out = path.resolve(root, process.env.PARTLOOP_SMOKE_OUTPUT || "verification/final");
const database = path.join(mkdtempSync(path.join(tmpdir(), "partloop-smoke-")), "demo.sqlite3");
const python = process.env.PARTLOOP_TEST_PYTHON ||
  (existsSync(path.join(root, ".venv-clean/Scripts/python.exe")) ? ".venv-clean/Scripts/python.exe" :
    process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python");
const chrome = process.env.PARTLOOP_TEST_CHROME ||
  (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : undefined);

const visit = (page, route) => page.goto(host + route, { waitUntil: "domcontentloaded", timeout: 12000 });
const heading = (page, name) => page.getByRole("heading", { name, exact: true });
const button = (page, name) => page.getByRole("button", { name, exact: true });

function startService(name, command, args, options, readyMessage) {
  const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${name} did not start within 60 seconds.`)), 60000);
    let recentOutput = "";
    function observe(chunk) {
      recentOutput = (recentOutput + chunk.toString()).slice(-1024);
      if (!recentOutput.includes(readyMessage)) return;
      clearTimeout(timer);
      resolve();
    }
    child.stdout.on("data", observe).pipe(process.stdout);
    child.stderr.on("data", observe).pipe(process.stderr);
    child.once("error", (error) => { clearTimeout(timer); reject(error); });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`${name} exited during startup with code ${code}.`));
    });
  });
  return { child, ready };
}

async function capture(page, name) {
  await page.evaluate(async () => {
    const visibleImages = [...document.images].filter((image) => {
      const box = image.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight;
    });
    await Promise.all(visibleImages.map((image) => image.decode()));
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} overflows`);
  await page.screenshot({ path: path.join(out, name + ".png"), animations: "disabled" });
}

async function calculate(page, amount, expectGreedy, expectOptimized) {
  await page.getByLabel("Recovery budget (INR)").fill(amount);
  const pending = page.waitForResponse((response) => response.url().endsWith("/recovery/plans") && response.request().method() === "POST");
  await button(page, "Generate recovery plan").click();
  const response = await pending;
  assert.equal(response.status(), 201);
  const plan = await response.json();
  assert.equal(plan.baseline.restored, expectGreedy);
  assert.equal(plan.optimized.restored, expectOptimized);
  for (const outcome of [plan.baseline, plan.optimized]) {
    assert.ok(outcome.cost_minor <= plan.budget_minor);
    assert.equal(new Set(outcome.transfers.map((edge) => edge.source_id)).size, outcome.transfers.length);
    assert.ok(outcome.transfers.every((edge) => edge.eligible && edge.status === "VERIFIED"));
  }
  for (const [name, count] of [["Greedy allocation", expectGreedy], ["PartLoop optimization", expectOptimized]]) {
    await page.getByRole("button", { name: new RegExp(name + " " + count + " device") }).waitFor();
  }
  return plan;
}

async function main() {
  mkdirSync(out, { recursive: true });
  const options = { cwd: root, windowsHide: true,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", PARTLOOP_API_URL: `http://127.0.0.1:${apiPort}`,
      PARTLOOP_DATABASE_URL: "sqlite:///" + database.replaceAll("\\", "/") } };
  const backend = startService("FastAPI", python, ["-m", "uvicorn", "partloop.main:app", "--app-dir", "apps/api", "--host", "127.0.0.1", "--port", apiPort, "--no-access-log"],
    options, "Uvicorn running on");
  const frontend = startService("Next.js", process.execPath, ["node_modules/next/dist/bin/next", "start", "apps/web", "--hostname", "127.0.0.1", "--port", webPort],
    options, "Running next.config");
  let browser;
  let browserWarning;
  async function localPage(pageOptions) {
    const page = await browser.newPage({ ...pageOptions, serviceWorkers: "block" });
    page.setDefaultTimeout(15000);
    await page.context().route("**/*", async (route) => {
      if (new URL(route.request().url()).origin === host) return route.continue();
      browserWarning = "Blocked a non-local browser request.";
      console.error(browserWarning);
      await route.abort();
      setImmediate(() => void browser.close());
    });
    page.on("console", (message) => {
      if (!["warning", "error"].includes(message.type())) return;
      if (!/security|certificate|mixed content|err_ssl/i.test(message.text())) return;
      browserWarning = message.text();
      console.error("Stopped on browser security warning:", browserWarning);
      void browser.close();
    });
    return page;
  }
  try {
    await Promise.all([backend.ready, frontend.ready]);
    const health = await fetch(host + "/api/health", { signal: AbortSignal.timeout(5000) });
    assert.equal(health.status, 200, "Local production frontend could not reach FastAPI");
    browser = await chromium.launch({ executablePath: chrome, chromiumSandbox: true, headless: true,
      ignoreDefaultArgs: ["--unsafely-disable-devtools-self-xss-warnings", "--enable-unsafe-swiftshader", "--disable-ipc-flooding-protection"],
      args: ["--disable-gpu", "--disable-background-networking"] });
    const mobile = await localPage({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 1 });
    await visit(mobile, "/");
    const menu = mobile.locator(".site-menu");
    await menu.locator("summary").click();
    await menu.getByRole("link", { name: "Devices" }).waitFor();
    await menu.locator("summary").press("Escape");
    assert.equal(await menu.getAttribute("open"), null);
    await menu.locator("summary").click();
    await menu.getByRole("link", { name: "Devices" }).click();
    await heading(mobile, "Find your device").waitFor();
    assert.equal(await menu.getAttribute("open"), null);
    console.log("Passed: mobile navigation opens, closes with Escape and closes on navigation.");
    const page = await localPage({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await visit(page, "/");
    await heading(page, "Broken doesn’t mean useless.").waitFor();
    await button(page, "Memory").click();
    await page.getByText("Temporarily holds what your apps are using.", { exact: true }).waitFor();
    await page.getByRole("button", { name: /Greedy allocation 1 proposed restoration/ }).click();
    await page.getByRole("list", { name: "Proposed transfers" }).getByText("DEMO-01", { exact: true }).first().waitFor();
    await page.getByRole("button", { name: /PartLoop optimization 2 proposed restorations/ }).click();
    await page.getByRole("list", { name: "Proposed transfers" }).getByText("DEMO-03", { exact: true }).waitFor();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await capture(page, "01-home");
    await page.locator("#how-it-works").evaluate((section) => section.scrollIntoView({ behavior: "instant" }));
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".hardware-open")).opacity) > 0.9);
    await capture(page, "01a-hardware");
    await page.getByRole("searchbox").fill("Lenovo 20L5");
    await button(page, "Search devices").click();
    await heading(page, "Find your device").waitFor();
    await heading(page, "Lenovo ThinkPad T480").waitFor();
    await capture(page, "02-device-directory");
    await page.getByRole("link", { name: /Lenovo ThinkPad T480/ }).click();
    await heading(page, "ThinkPad T480").waitFor();
    assert.equal(new URL(page.url()).searchParams.get("q"), "Lenovo 20L5");
    await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: /Search results/ }).click();
    assert.equal(await page.getByRole("searchbox").inputValue(), "Lenovo 20L5");
    await page.getByRole("searchbox").fill("unlisted laptop");
    await button(page, "Search devices").click();
    await heading(page, "No supported devices found").waitFor();
    await page.getByRole("link", { name: "Browse all laptops" }).click();
    await page.getByRole("link", { name: /Lenovo ThinkPad T480/ }).click();
    await heading(page, "ThinkPad T480").waitFor();
    await capture(page, "03-device-details");
    assert.equal((await visit(page, "/devices/not-a-real-device")).status(), 404);
    if (process.argv.includes("--discovery")) {
      const phone = await localPage({ viewport: { width: 390, height: 844 }, isMobile: true, reducedMotion: "reduce" });
      await visit(phone, "/devices/thinkpad-t480");
      await phone.getByRole("link", { name: "Start diagnosis" }).waitFor();
      await capture(phone, "14-mobile-device");
      assert.deepEqual(errors, []);
      console.log("Passed: landing interactions, catalogue search, search context, device details and mobile layout.");
      return;
    }
    await visit(page, "/devices/thinkpad-t480");
    await page.getByRole("link", { name: "Overheating", exact: true }).click();
    await heading(page, "Which laptop are you assessing?").waitFor();
    assert.ok(await page.getByRole("radio", { name: /Lenovo ThinkPad T480/ }).isChecked());
    await page.getByLabel("Machine type from the device label").selectOption("20L5");
    await button(page, "Continue").click();
    assert.ok(await page.getByRole("checkbox", { name: "Overheating", exact: true }).isChecked());
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("Draft restored from this tab.").waitFor();
    assert.ok(await page.getByRole("checkbox", { name: "Overheating", exact: true }).isChecked());
    await capture(page, "04-assessment");
    await page.getByText("Keyboard help and examples", { exact: true }).click();
    await page.getByRole("textbox", { name: "Type a command" }).fill("Next step");
    await button(page, "Run command").click();
    await page.getByRole("checkbox", { name: /I haven.t observed/ }).check();
    await button(page, "Continue").click();
    await heading(page, "Which components should be reviewed?").waitFor();
    await page.reload({ waitUntil: "networkidle" });
    await heading(page, "Are there any warning signs?").waitFor();
    assert.equal(await page.getByRole("checkbox", { name: /I haven.t observed/ }).isChecked(), false);
    await page.getByRole("checkbox", { name: /I haven.t observed/ }).check();
    await button(page, "Continue").click();
    await page.getByRole("checkbox", { name: /unusual fan noise/ }).check();
    await button(page, "Cooling fan").click();
    await heading(page, "Cooling fan").waitFor();
    await capture(page, "05-component-explorer");
    await page.getByLabel("Observed condition").selectOption("FAILED");
    await page.getByLabel(/What test confirmed/).fill("Synthetic example: a technician documented a failed fan test.");
    await button(page, "Continue").click();
    await page.getByLabel("Estimated repair cost").fill("1250");
    await page.getByLabel("Estimated replacement cost").fill("2000");
    await page.getByLabel("Estimated additional useful months").fill("12");
    await button(page, "Continue").click();
    await button(page, "Save and view results").click();
    await heading(page, "Consider repair").waitFor();
    const assessment = new URL(page.url()).searchParams.get("id");
    assert.ok(assessment);
    await page.reload({ waitUntil: "networkidle" });
    await heading(page, "Consider repair").waitFor();
    await capture(page, "06-secondlife-results");
    await page.getByRole("checkbox", { name: /I confirm this device/ }).check();
    await button(page, "Register donor device").click();
    await page.getByRole("link", { name: "Open Recovery Lab inventory" }).click();
    await button(page, "Import donor").click();
    await page.getByText(/Donor imported/).waitFor();

    await visit(page, "/recovery/optimizer?scenario=demo");
    await button(page, "Load demo").click();
    await page.getByText("Loaded 12 synthetic T480 assets.").waitFor();
    await page.getByRole("link", { name: "Inventory", exact: true }).first().click();
    await button(page, "DEMO-07").click();
    await button(page, "Keyboard").click();
    await page.getByText("01HX431", { exact: true }).waitFor();
    await page.getByText("Technical passport and sources", { exact: true }).click();
    await page.getByText("Test evidence", { exact: true }).waitFor();
    await capture(page, "07-inventory");
    await page.getByRole("link", { name: "Explore compatibility", exact: true }).click();
    await page.locator(".react-flow__node").first().waitFor();
    const inspector = page.getByRole("complementary", { name: "Evidence inspector" });
    assert.equal(await inspector.count(), 0);
    const donor = page.getByLabel(/^Asset/);
    assert.match(await donor.locator("option:checked").textContent(), /DEMO-07/);
    await donor.selectOption({ label: "DEMO-07 · donor" });
    await page.getByText("Inspect relationships as a list").press("Enter");
    await button(page, "DEMO-07 → DEMO-02 · Keyboard · verified").waitFor();
    assert.equal(await page.getByRole("button", { name: /DEMO-08 →/ }).count(), 0);
    await donor.selectOption({ label: "All assets" });
    await page.getByLabel("Relationship").selectOption("UNKNOWN");
    await page.getByRole("button", { name: /unknown$/i }).first().click();
    await inspector.getByText("unknown", { exact: true }).waitFor();
    await page.evaluate(() => window.scrollTo(0, 190));
    await capture(page, "08a-unknown");
    await page.getByLabel("Relationship").selectOption("VERIFIED");
    await page.getByText("Select a component or relationship to read its evidence.").waitFor();
    await page.getByRole("button", { name: /DEMO-07 → DEMO-02.*verified$/i }).click();
    await page.locator(".lab-inspector .lab-verified").waitFor();
    await inspector.getByText("View source evidence", { exact: true }).click();
    await inspector.getByText(/Sources reviewed/).waitFor();
    await button(page, "Hide inspector").click();
    await inspector.waitFor({ state: "hidden" });
    await button(page, "Show inspector").click();
    await inspector.getByText("DEMO-02", { exact: true }).waitFor();
    await page.getByText("Inspect relationships as a list").click();
    await page.evaluate(() => window.scrollTo(0, 190));
    const graph = await (await page.request.get(host + "/api/partloop/recovery/graph?scenario=demo")).json();
    const example = graph.edges.find((edge) => edge.status === "VERIFIED" && edge.eligible);
    assert.ok(example);
    await capture(page, "08-compatibility");
    await page.getByRole("link", { name: "Optimizer", exact: true }).first().click();
    const plan400 = await calculate(page, "400", 1, 2);
    assert.equal(plan400.inventory.length, 12);
    assert.equal(plan400.baseline.cost_minor, 40000);
    assert.equal(plan400.optimized.cost_minor, 40000);
    assert.ok(plan400.compatibility_summary.unknown > 0);
    await capture(page, "09-optimizer");
    await page.getByRole("button", { name: /Greedy allocation/ }).click();
    assert.deepEqual(await page.locator(".transfer-route > div:last-child strong").allTextContents(), ["DEMO-01", "DEMO-01"]);
    await capture(page, "10-greedy");
    await page.getByRole("button", { name: /PartLoop optimization/ }).click();
    assert.deepEqual(new Set(await page.locator(".transfer-route > div:last-child strong").allTextContents()), new Set(["DEMO-02", "DEMO-03"]));
    await button(page, "Replay transfers").click();
    await page.locator(".transfer-replay").waitFor();
    await button(page, "Pause replay").click();
    await button(page, "Next transfer").click();
    await page.locator(".transfer-replay li[aria-current='step']").getByText("DEMO-03", { exact: true }).waitFor();
    await button(page, "Previous transfer").click();
    await page.locator(".transfer-replay li[aria-current='step']").getByText("DEMO-02", { exact: true }).waitFor();
    if (process.env.PARTLOOP_CAPTURE_REPLAY === "1") {
      await button(page, "Replay transfers").click();
      const frames = path.join(out, "replay");
      mkdirSync(frames, { recursive: true });
      for (let frame = 0; frame < 32; frame++) {
        await page.screenshot({ path: path.join(frames, String(frame).padStart(3, "0") + ".jpg"), type: "jpeg", quality: 88 });
      }
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    const lower = await calculate(page, "180", 1, 1);
    assert.equal(lower.optimized.cost_minor, 18000);
    await capture(page, "11-budget-180");
    await visit(page, "/recovery/report?id=" + plan400.id);
    await heading(page, "Proposed recovery").waitFor();
    const expenditure = page.getByRole("region", { name: "Optimized expenditure" });
    await expenditure.getByText("Total estimated expenditure", { exact: true }).waitFor();
    assert.match(await expenditure.innerText(), /Unallocated budget\s+₹0(\.00)?/);
    const downloadEvent = page.waitForEvent("download");
    await button(page, "Export JSON").click();
    const download = await downloadEvent;
    const exported = JSON.parse(readFileSync(await download.path(), "utf8"));
    assert.equal(exported.optimized.restored, plan400.optimized.restored);
    assert.equal(exported.completed_at, null);
    await capture(page, "12-report");

    await visit(page, "/recovery/inventory?scenario=demo");
    await button(page, "DEMO-07").click();
    page.once("dialog", (dialog) => dialog.accept());
    await button(page, "Archive asset").click();
    await page.getByText("DEMO-07 archived.").waitFor();
    await visit(page, "/recovery/optimizer?scenario=demo");
    const removed = await calculate(page, "400", 1, 1);
    assert.equal(removed.inventory.length, 11);
    assert.equal(removed.optimized.cost_minor, 22000);
    await capture(page, "13-changed-availability");

    mobile.on("pageerror", (error) => errors.push(error.message));
    const routes = ["/", "/devices", "/devices/thinkpad-t480", "/about", "/secondlife", "/secondlife/assessment",
      "/secondlife/results", "/recovery", "/recovery/inventory", "/recovery/explorer", "/recovery/optimizer", "/recovery/report?id=" + plan400.id];
    console.log("Checking mobile layouts and workflows.");
    for (const route of routes) {
      console.log("Verifying 390px route:", route.split("?")[0]);
      assert.equal((await visit(mobile, route)).status(), 200, route);
      assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route + " overflows");
    }
    if (process.argv.includes("--responsive")) {
      const responsive = await localPage({ viewport: { width: 360, height: 860 }, reducedMotion: "reduce" });
      const keyRoutes = ["/", "/devices", "/secondlife/assessment", "/recovery/inventory?scenario=demo",
        "/recovery/explorer?scenario=demo", "/recovery/optimizer?scenario=demo", "/recovery/report?id=" + plan400.id];
      for (const width of [360, 768, 1024, 1280]) {
        await responsive.setViewportSize({ width, height: 860 });
        for (const route of keyRoutes) {
          assert.equal((await visit(responsive, route)).status(), 200, `${width}px ${route}`);
          assert.ok(await responsive.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${route} overflows`);
          if (route === "/") {
            assert.equal(await responsive.locator(".landing-hero-copy").evaluate((node) => getComputedStyle(node).animationName), "none");
            assert.equal(await responsive.locator(".hardware-open").evaluate((node) => getComputedStyle(node).opacity), "1");
            await capture(responsive, `landing-${width}`);
          }
        }
      }
      console.log("Passed: key routes at 360px, 768px and 1024px with reduced motion.");
    }
    await visit(mobile, "/devices/thinkpad-t480");
    await capture(mobile, "14-mobile-device");
    await visit(mobile, "/recovery/explorer?scenario=demo");
    await mobile.getByLabel("Relationship").selectOption("VERIFIED");
    await mobile.getByText("Inspect relationships as a list").press("Enter");
    await button(mobile, "DEMO-08 → DEMO-03 · Battery · verified").press("Enter");
    await mobile.getByRole("link", { name: "View selected evidence", exact: true }).click();
    await mobile.getByRole("complementary", { name: "Evidence inspector" }).getByText("DEMO-03", { exact: true }).waitFor();
    await mobile.waitForFunction(() => {
      const evidence = document.getElementById("recovery-evidence-heading");
      const top = evidence?.getBoundingClientRect().top;
      return location.hash === "#recovery-evidence-heading" && top !== undefined && top >= 0 && top < innerHeight / 2;
    });
    await capture(mobile, "14a-mobile-compatibility");
    await visit(mobile, "/secondlife/assessment?device=thinkpad-t480&symptom=charging");
    await button(mobile, "Continue").click();
    await button(mobile, "Continue").click();
    await mobile.getByRole("checkbox", { name: "Smoke, sparks or fire", exact: true }).check();
    await button(mobile, "Continue").click();
    await heading(mobile, "Safety stop").waitFor();
    await button(mobile, "Save safety result").click();
    await heading(mobile, "Seek professional inspection").waitFor();
    assert.equal(await button(mobile, "Register donor device").count(), 0);
    await capture(mobile, "15-mobile-safety");

    await new Promise((resolve) => { backend.child.once("exit", resolve); backend.child.kill(); });
    await visit(page, "/devices");
    await heading(page, "Device catalogue unavailable").waitFor();
    assert.deepEqual(errors, []);
    console.log("Passed: catalogue search and 404, assessment presets and persistence, safety stop, donor import, graph filters and evidence inspector on desktop and mobile, live solver with changed budget and donor stock, report export, 12 mobile routes, and backend outage handling.");
  } catch (error) {
    console.error(error.message);
    if (browserWarning) throw new Error(browserWarning);
    throw error;
  } finally {
    await browser?.close();
    backend.child.kill();
    frontend.child.kill();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
