/**
 * لقطة Production ومقارنة بصرية بالمرجع (نفس أبعاد الشاشة).
 * الاستخدام:
 *   npx playwright install chromium
 *   npm run visual:compare
 *   npm run visual:compare -- --url https://binomair-production.up.railway.app
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import sharp from "sharp";

const VIEWPORT = { width: 1440, height: 900 };
const ROOT = process.cwd();
const REF_PATH = path.join(ROOT, "tests/fixtures/reference-poster.jpg");
const OUT_DIR = path.join(ROOT, "artifacts", "visual");

function parseArgs() {
  const urlIdx = process.argv.indexOf("--url");
  const base =
    urlIdx >= 0 && process.argv[urlIdx + 1]
      ? process.argv[urlIdx + 1].replace(/\/$/, "")
      : process.env.PLAYWRIGHT_BASE_URL?.replace(/\/$/, "") ??
        "https://binomair-production.up.railway.app";
  return { base };
}

async function toPngBuffer(imagePath: string, w: number, h: number): Promise<Buffer> {
  return sharp(imagePath).resize(w, h, { fit: "fill" }).png().toBuffer();
}

async function main() {
  const { base } = parseArgs();
  if (!fs.existsSync(REF_PATH)) {
    console.error("المرجع غير موجود:", REF_PATH);
    process.exit(2);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: VIEWPORT });
  await page.goto(`${base}/`, { waitUntil: "networkidle", timeout: 120_000 });
  await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 });
  const statsVisible = await page.locator("text=إحصائيات العائلة").first().isVisible().catch(() => false);
  if (!statsVisible) {
    console.warn("لوحات الإحصائيات غير ظاهرة بعد — قد يكون النشر لم يكتمل.");
  }
  await page.locator("[data-tree-ready='true']").waitFor({ timeout: 90_000 });
  await page.waitForTimeout(1800);

  const productionPng = path.join(OUT_DIR, "production-1440x900.png");
  const fullPng = path.join(OUT_DIR, "fullpage-1440x900.png");
  await page.screenshot({ path: fullPng, fullPage: false });
  await page.locator("[data-testid='tree-viewport']").screenshot({ path: productionPng });

  await browser.close();

  const refPng = path.join(OUT_DIR, "reference-1440x900.png");
  const refBuf = await toPngBuffer(REF_PATH, VIEWPORT.width, VIEWPORT.height);
  fs.writeFileSync(refPng, refBuf);

  const fullBuf = await sharp(fullPng).resize(VIEWPORT.width, VIEWPORT.height, { fit: "fill" }).png().toBuffer();
  fs.writeFileSync(path.join(OUT_DIR, "production-resized-1440x900.png"), fullBuf);

  const imgA = PNG.sync.read(fullBuf);
  const imgB = PNG.sync.read(refBuf);
  const { width, height } = imgA;
  const diff = new PNG({ width, height });
  const diffPixels = pixelmatch(imgA.data, imgB.data, diff.data, width, height, {
    threshold: 0.12,
    includeAA: true,
  });
  const total = width * height;
  const diffPercent = Number(((diffPixels / total) * 100).toFixed(2));
  const diffPath = path.join(OUT_DIR, "diff-1440x900.png");
  fs.writeFileSync(diffPath, PNG.sync.write(diff));

  const report = {
    capturedAt: new Date().toISOString(),
    baseUrl: base,
    viewport: VIEWPORT,
    diffPixels,
    diffPercent,
    files: {
      reference: refPng,
      productionFull: fullPng,
      productionResized: path.join(OUT_DIR, "production-resized-1440x900.png"),
      productionTreeViewport: productionPng,
      diff: diffPath,
    },
    note:
      "مقارنة full-page مع المرجع؛ اختلاف متوقع في مواضع العقد التفاعلية. راجع الإنتاج والفرق جنباً إلى جنب.",
  };
  fs.writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify(report, null, 2));

  console.log(JSON.stringify(report, null, 2));
  void diffPercent;
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});