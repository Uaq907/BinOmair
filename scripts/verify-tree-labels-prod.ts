/**
 * تحقق من ظهور أسماء الشجرة (173+) وخط عربي على المتصفحات.
 *   npx playwright install chromium webkit
 *   npm run tree:verify-labels
 */
import { chromium, webkit, type BrowserType } from "playwright";
import fs from "node:fs";
import path from "node:path";

const VIEWPORT = { width: 1440, height: 900 };
const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  process.env.PLAYWRIGHT_BASE_URL ??
  "https://binomair-production.up.railway.app";
const OUT = path.join(process.cwd(), "artifacts", "visual");

type Probe = {
  browser: string;
  labelCount: number;
  namedLabels: number;
  sampleNames: string[];
  fontFamily: string;
  ok: boolean;
};

async function probe(name: string, launcher: BrowserType): Promise<Probe> {
  const browser = await launcher.launch();
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.goto(`${BASE.replace(/\/$/, "")}/`, { waitUntil: "networkidle", timeout: 120_000 });
  await page.locator("[data-tree-ready='true']").waitFor({ timeout: 120_000 });
  await page.waitForTimeout(1200);

  const stats = await page.evaluate(() => {
    const labels = [...document.querySelectorAll(".tree-node-label")];
    const named = labels.filter((t) => (t.textContent ?? "").trim().length > 1);
    const sample = named.slice(0, 6).map((t) => (t.textContent ?? "").trim());
    const ff = labels[0] ? getComputedStyle(labels[0]).fontFamily : "";
    return { labelCount: labels.length, namedLabels: named.length, sampleNames: sample, fontFamily: ff };
  });

  fs.mkdirSync(OUT, { recursive: true });
  const shot = path.join(OUT, `production-labels-${name}-1440x900.png`);
  await page.screenshot({ path: shot, fullPage: false });
  await browser.close();

  return {
    browser: name,
    ...stats,
    ok: stats.namedLabels >= 170 && /noto|arabic/i.test(stats.fontFamily),
  };
}

async function main() {
  const results: Probe[] = [];
  results.push(await probe("chromium", chromium));
  try {
    const edge = await chromium.launch({ channel: "msedge" });
    const page = await edge.newPage({ viewport: VIEWPORT });
    await page.goto(`${BASE.replace(/\/$/, "")}/`, { waitUntil: "networkidle", timeout: 120_000 });
    await page.locator("[data-tree-ready='true']").waitFor({ timeout: 120_000 });
    await page.waitForTimeout(1200);
    const stats = await page.evaluate(() => {
      const labels = [...document.querySelectorAll(".tree-node-label")];
      const named = labels.filter((t) => (t.textContent ?? "").trim().length > 1);
      const ff = labels[0] ? getComputedStyle(labels[0]).fontFamily : "";
      return { labelCount: labels.length, namedLabels: named.length, sampleNames: named.slice(0, 6).map((t) => (t.textContent ?? "").trim()), fontFamily: ff };
    });
    fs.mkdirSync(OUT, { recursive: true });
    await page.screenshot({ path: path.join(OUT, "production-labels-edge-1440x900.png"), fullPage: false });
    await edge.close();
    results.push({ browser: "edge", ...stats, ok: stats.namedLabels >= 170 && /noto|arabic/i.test(stats.fontFamily) });
  } catch (e) {
    console.warn("تخطي Edge:", (e as Error).message);
  }
  try {
    results.push(await probe("webkit", webkit));
  } catch (e) {
    console.warn("تخطي WebKit/Safari:", (e as Error).message);
  }

  const report = {
    testedAt: new Date().toISOString(),
    baseUrl: BASE,
    expectedMinLabels: 170,
    results,
    allOk: results.every((r) => r.ok),
  };
  fs.writeFileSync(path.join(OUT, "label-verify-report.json"), JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.allOk ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});