/**
 * لقطات واختبار تداخل لأوضاع العرض الثلاثة — كمبيوتر / آيباد / هاتف.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  process.env.TREE_QA_BASE ??
  "https://binomair-production.up.railway.app";

const OUT = path.join(process.cwd(), "artifacts", "visual", "layout-modes");
const LAYOUTS = [
  { value: "cartesian", label: "horizontal" },
  { value: "classic", label: "vertical" },
  { value: "radial", label: "circular" },
] as const;

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "ipad", width: 820, height: 1180 },
  { name: "phone", width: 390, height: 844 },
] as const;

async function waitTreeReady(page: import("playwright").Page) {
  await page.locator("[data-testid='tree-viewport']").waitFor({ timeout: 120_000 });
  await page
    .locator("[data-tree-ready='true']")
    .waitFor({ timeout: 180_000, state: "attached" });
  await page.waitForTimeout(600);
}

async function pickLayout(page: import("playwright").Page, value: string) {
  const sel = page.locator('select[aria-label="طريقة عرض الشجرة"]');
  await sel.waitFor({ timeout: 60_000 });
  await sel.selectOption(value);
  await waitTreeReady(page);
}

async function expandAllBranches(page: import("playwright").Page) {
  for (let round = 0; round < 220; round++) {
    const plus = page.locator('[data-collapse-btn]').filter({ hasText: "+" });
    const count = await plus.count();
    if (count === 0) break;
    await plus.first().dispatchEvent("click");
    await page.waitForTimeout(220);
    try {
      await page.waitForResponse((r) => r.url().includes("/api/tree/children/"), { timeout: 2500 });
    } catch {
      /* لا تحميل كسول */
    }
  }
  await waitTreeReady(page);
  await page.waitForTimeout(800);
}

async function centeringCheck(page: import("playwright").Page) {
  return page.evaluate(() => {
    const vp = document.querySelector("[data-testid='tree-viewport']")?.getBoundingClientRect();
    const root = [...document.querySelectorAll(".tree-node-label")].find((el) =>
      (el.textContent ?? "").includes("بن عمير"),
    );
    if (!vp || !root) return { ok: false, reason: "no-root" };
    const r = root.getBoundingClientRect();
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const vcx = vp.x + vp.width / 2;
    const vcy = vp.y + vp.height / 2;
    const dx = Math.abs(cx - vcx);
    const dy = Math.abs(cy - vcy);
    return { ok: dx < vp.width * 0.35 && dy < vp.height * 0.35, dx, dy, vpW: vp.width, vpH: vp.height };
  });
}

async function metrics(page: import("playwright").Page) {
  return page.evaluate(() => {
    const labels = [...document.querySelectorAll(".tree-node-label")].filter(
      (t) => (t.textContent ?? "").trim().length > 1,
    );
    const rects = labels.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    let overlapPairs = 0;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i]!;
        const b = rects[j]!;
        const sepX = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
        const sepY = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
        if (sepX < 2 && sepY < 2) overlapPairs++;
      }
    }
    return { namedLabels: labels.length, overlapPairs };
  });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const report: Record<string, unknown> = {
    testedAt: new Date().toISOString(),
    baseUrl: BASE,
    runs: [] as unknown[],
  };

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto(`${BASE.replace(/\/$/, "")}/`, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await waitTreeReady(page);

    for (const layout of LAYOUTS) {
      await pickLayout(page, layout.value);
      await expandAllBranches(page);
      const m = await metrics(page);
      const center = await centeringCheck(page);
      const shot = path.join(OUT, `${layout.label}-expanded-${vp.name}-${vp.width}x${vp.height}.png`);
      await page.screenshot({ path: shot, fullPage: false });
      (report.runs as object[]).push({
        viewport: vp,
        layout,
        metrics: m,
        centering: center,
        screenshot: shot,
      });
    }
    await page.close();
  }

  await browser.close();
  const reportPath = path.join(OUT, "layout-modes-report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: true, reportPath, runCount: (report.runs as unknown[]).length }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});