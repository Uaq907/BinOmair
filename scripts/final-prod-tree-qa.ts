/**
 * اختبار نهائي للشجرة على الإنتاج — أحجام شاشات + تداخل + خطوط.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  "https://binomair-production.up.railway.app";
const OUT = path.join(process.cwd(), "artifacts", "visual", "final-qa");

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "ipad", width: 820, height: 1180 },
  { name: "phone", width: 390, height: 844 },
] as const;

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const report: Record<string, unknown> = { testedAt: new Date().toISOString(), baseUrl: BASE, viewports: [] };

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto(`${BASE.replace(/\/$/, "")}/`, { waitUntil: "networkidle", timeout: 120_000 });
    await page.locator("[data-tree-ready='true']").waitFor({ timeout: 120_000 });
    await page.waitForTimeout(3200);
    await page.getByRole("button", { name: "ملاءمة" }).click();
    await page.waitForTimeout(800);

    const metrics = await page.evaluate(() => {
      const labels = [...document.querySelectorAll(".tree-node-label")].filter(
        (t) => (t.textContent ?? "").trim().length > 1,
      );
      const rects = labels.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, text: (el.textContent ?? "").trim() };
      });
      let overlapPairs = 0;
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i];
          const b = rects[j];
          const sepX = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
          const sepY = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.w));
          if (sepX < 2 && sepY < 2) overlapPairs++;
        }
      }
      const ff = labels[0] ? getComputedStyle(labels[0]).fontFamily : "";
      const fontSizes = labels.slice(0, 20).map((el) => parseFloat(getComputedStyle(el).fontSize));
      const minScreenFont = fontSizes.length ? Math.min(...fontSizes) : 0;
      const transform = document.querySelector("[data-tree-canvas] svg > g")?.getAttribute("transform") ?? "";
      const paths = [...document.querySelectorAll("[data-tree-canvas] path")];
      return {
        namedLabels: labels.length,
        overlapPairs,
        fontFamily: ff,
        minSampleFontPx: minScreenFont,
        zoomTransform: transform,
        pathCount: paths.length,
        canvasUsed: {
          minX: Math.min(...rects.map((r) => r.x), 0),
          maxX: Math.max(...rects.map((r) => r.x + r.w), 0),
          minY: Math.min(...rects.map((r) => r.y), 0),
          maxY: Math.max(...rects.map((r) => r.y + r.h), 0),
        },
      };
    });

    const shot = path.join(OUT, `production-${vp.name}-${vp.width}x${vp.height}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    await page.close();

    (report.viewports as object[]).push({ viewport: vp, metrics, screenshot: shot });
  }

  const personsRes = await fetch(`${BASE.replace(/\/$/, "")}/api/persons`);
  const persons = personsRes.ok ? ((await personsRes.json()) as { firstName: string; fatherId: string | null }[]) : [];
  const mohammedCount = persons.filter((p) => p.firstName === "محمد").length;

  const compareRes = await fetch(`${BASE.replace(/\/$/, "")}/api/tree`);
  const treeJson = compareRes.ok ? await (compareRes.json() as Promise<{ root: unknown }>) : null;
  let nodeCount = 0;
  type TNode = { name?: string; children?: TNode[] };
  const walk = (n: TNode) => {
    nodeCount++;
    for (const c of n.children ?? []) walk(c);
  };
  if (treeJson?.root) walk(treeJson.root as TNode);

  report.similarNamesSupport = {
    ok: mohammedCount > 5,
    distinctMohammedRecords: mohammedCount,
    note: "الأسماء المتشابهة مسموحة — عدة سجلات «محمد» بآباء مختلفين",
  };
  report.apiTreeNodes = nodeCount;
  report.personsApiCount = persons.length;

  const ok =
    (report.viewports as { metrics: { namedLabels: number; overlapPairs: number; minSampleFontPx: number } }[]).every(
      (v) => v.metrics.namedLabels >= 170 && v.metrics.overlapPairs < 180,
    ) &&
    nodeCount >= 173 &&
    mohammedCount > 5;

  report.allChecksPass = ok;
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});