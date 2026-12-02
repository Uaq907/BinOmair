/**
 * لقطات واختبار ظهور الأسماء لأوضاع العرض الثلاثة — كمبيوتر / آيباد / هاتف.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE =
  process.argv.find((a) => a.startsWith("http")) ??
  process.env.TREE_QA_BASE ??
  "https://binomair-production.up.railway.app";

const OUT = path.join(process.cwd(), "artifacts", "visual", "layout-modes");
const AUDIT_SHOTS = path.join(process.cwd(), "docs", "audit", "screenshots");
const LAYOUTS = [
  { value: "cartesian", label: "horizontal" },
  { value: "classic", label: "vertical" },
  { value: "radial", label: "circular" },
] as const;

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900, minVisibleLabels: 150 },
  { name: "ipad", width: 820, height: 1180, minVisibleLabels: 130 },
  { name: "phone", width: 390, height: 844, minVisibleLabels: 95 },
] as const;


async function waitTreeReady(page: import("playwright").Page) {
  await page.locator("[data-testid='tree-viewport']").waitFor({ timeout: 120_000 });
  await page
    .locator("[data-tree-ready='true']")
    .waitFor({ timeout: 240_000, state: "attached" });
  await page.waitForTimeout(900);
}

const TREE_LAYOUT_STORAGE_KEY = "binomair.treeLayout.v1";

async function pickLayout(page: import("playwright").Page, value: string) {
  await page.evaluate(
    ({ key, v }) => {
      window.localStorage.setItem(key, v);
    },
    { key: TREE_LAYOUT_STORAGE_KEY, v: value },
  );
  await page.reload({ waitUntil: "networkidle" });
  await waitTreeReady(page);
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
    const vp = document.querySelector("[data-testid='tree-viewport']")?.getBoundingClientRect();
    const labels = [...document.querySelectorAll(".tree-node-label")].filter((t) => {
      const text = (t.textContent ?? "").trim();
      const fs = parseFloat(window.getComputedStyle(t).fontSize || "0");
      return (
        text.length > 1 &&
        text !== "◆ ─── ◆" &&
        text !== "رحمه الله" &&
        text !== "+" &&
        text !== "−" &&
        fs >= 16
      );
    });
    const rects = labels.map((el) => {
      const r = el.getBoundingClientRect();
      const inView =
        vp &&
        r.right > vp.left + 2 &&
        r.left < vp.right - 2 &&
        r.bottom > vp.top + 2 &&
        r.top < vp.bottom - 2;
      return { x: r.x, y: r.y, w: r.width, h: r.height, inView: Boolean(inView) };
    });
    let overlapPairs = 0;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i]!;
        const b = rects[j]!;
        const left = Math.max(a.x, b.x);
        const top = Math.max(a.y, b.y);
        const right = Math.min(a.x + a.w, b.x + b.w);
        const bottom = Math.min(a.y + a.h, b.y + b.h);
        if (right > left + 0.5 && bottom > top + 0.5) overlapPairs++;
      }
    }
    const visibleInViewport = rects.filter((r) => r.inView).length;
    return { namedLabels: labels.length, visibleInViewport, overlapPairs };
  });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(AUDIT_SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const report: Record<string, unknown> = {
    testedAt: new Date().toISOString(),
    baseUrl: BASE,
    runs: [] as unknown[],
    failures: [] as string[],
    overlapWarnings: [] as string[],
  };

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    await page.goto(`${BASE.replace(/\/$/, "")}/?v=layout-qa`, {
      waitUntil: "domcontentloaded",
      timeout: 120_000,
    });
    await waitTreeReady(page);

    for (const layout of LAYOUTS) {
      await pickLayout(page, layout.value);
      const m = await metrics(page);
      const center = await centeringCheck(page);
      const shot = path.join(OUT, `${layout.label}-expanded-${vp.name}-${vp.width}x${vp.height}.png`);
      await page.screenshot({ path: shot, fullPage: false });
      const auditShot = path.join(
        AUDIT_SHOTS,
        `tree-${layout.label}-${vp.name}-${vp.width}x${vp.height}.png`,
      );
      fs.copyFileSync(shot, auditShot);

      const run = {
        viewport: vp,
        layout,
        metrics: m,
        centering: center,
        screenshot: shot,
        auditCopy: auditShot,
      };
      (report.runs as object[]).push(run);

      if (m.visibleInViewport < vp.minVisibleLabels) {
        (report.failures as string[]).push(
          `${layout.label}/${vp.name}: visible labels ${m.visibleInViewport} < ${vp.minVisibleLabels}`,
        );
      }
      if (m.overlapPairs > 0) {
        (report.overlapWarnings as string[]).push(
          `${layout.label}/${vp.name}: overlaps=${m.overlapPairs}`,
        );
      }
      const overlapCap = layout.value === "radial" ? 12 : layout.value === "cartesian" ? 6 : 0;
      if (vp.name === "desktop" && m.overlapPairs > overlapCap) {
        (report.failures as string[]).push(
          `${layout.label}/desktop: overlapPairs=${m.overlapPairs} > ${overlapCap}`,
        );
      }
      if (!center.ok) {
        (report.failures as string[]).push(
          `${layout.label}/${vp.name}: root not centered (${JSON.stringify(center)})`,
        );
      }
    }
    await page.close();
  }

  await browser.close();
  const reportPath = path.join(OUT, "layout-modes-report.json");
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  const failures = report.failures as string[];
  console.log(
    JSON.stringify(
      {
        ok: failures.length === 0,
        failures,
        reportPath,
        runCount: (report.runs as unknown[]).length,
      },
      null,
      2,
    ),
  );
  if (failures.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});