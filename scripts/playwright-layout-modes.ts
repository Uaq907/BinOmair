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

async function pickLayout(page: import("playwright").Page, value: string) {
  const sel = page.locator('select[aria-label="طريقة عرض الشجرة"]');
  await sel.waitFor({ timeout: 60_000 });
  await sel.selectOption(value);
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "ملاءمة" }).click();
  await page.waitForTimeout(900);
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
    await page.locator("[data-testid='tree-viewport']").waitFor({ timeout: 120_000 });
    await page
      .locator("[data-tree-ready='true']")
      .waitFor({ timeout: 180_000, state: "attached" })
      .catch(() => page.locator("[data-tree-canvas] svg path").first().waitFor({ timeout: 60_000 }));

    for (const layout of LAYOUTS) {
      await pickLayout(page, layout.value);
      const m = await metrics(page);
      const shot = path.join(OUT, `${layout.label}-${vp.name}-${vp.width}x${vp.height}.png`);
      await page.screenshot({ path: shot, fullPage: false });
      (report.runs as object[]).push({ viewport: vp, layout, metrics: m, screenshot: shot });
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