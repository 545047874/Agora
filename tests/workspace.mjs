import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1380, height: 860 } });
  p.setDefaultTimeout(4000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const width = async (selector) =>
    Math.round((await p.locator(selector).boundingBox()).width);
  const resize = async (width) => {
    // Both desktop widths have two dividers. Wait for the resize event and
    // Vue's render before dispatching keyboard input against the new bounds.
    await p.evaluate(() => {
      window.layoutReady = new Promise((resolve) =>
        window.addEventListener(
          "resize",
          () => requestAnimationFrame(() => resolve()),
          { once: true },
        ),
      );
    });
    await p.setViewportSize({ width, height: 800 });
    await p.evaluate(() => window.layoutReady);
    await p.waitForFunction(
      () =>
        document.querySelectorAll(".divider").length ===
        (innerWidth > 980 ? 2 : 0),
    );
  };
  await p.goto(process.env.AGORA_TEST_URL || "http://127.0.0.1:5173/");
  await p.waitForSelector("article");
  const left = p.getByRole("separator", { name: "调整资料库宽度" });
  const right = p.getByRole("separator", { name: "调整批注宽度" });
  const original = await width("nav");
  const box = await left.boundingBox();
  await p.mouse.move(box.x + 6, 300);
  await p.mouse.down();
  await p.mouse.move(box.x + 61, 310, { steps: 4 });
  await p.mouse.up();
  assert.equal(await width("nav"), original + 55);
  const initialNotes = await width("aside");
  await right.press("ArrowLeft");
  assert.equal(await width("aside"), initialNotes + 10);
  await click("资料库");
  await p.locator("nav").waitFor({ state: "hidden" });
  await click("专注阅读");
  assert.equal(await width("main"), 1380);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("nav").isVisible(), false);
  assert.equal(await width("aside"), initialNotes + 10);
  await p.reload();
  await right.waitFor();
  assert.equal(await p.locator("nav").isVisible(), false);
  await click("资料库");
  assert.equal(await width("nav"), original + 55);
  if (process.env.CAPTURE)
    await p.screenshot({ path: "/private/tmp/agora-wide.png" });
  await resize(981);
  await left.press("End");
  assert.ok((await width("main")) >= 420);
  await resize(320);
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 320);
  await click("资料库");
  await p.locator("nav").waitFor();
  await p.getByRole("button", { name: /^批注 / }).click();
  await p.locator("aside").waitFor();
  assert.equal(await p.locator("nav").isVisible(), false);
  await p.keyboard.press("Escape");
  await p.locator("aside").waitFor({ state: "hidden" });
  await resize(1380);
  assert.equal(await width("aside"), initialNotes + 10);
  await click("重置布局");
  assert.equal(await width("nav"), original);
  assert.equal(await width("aside"), initialNotes);
  await p.getByRole("button", { name: /^批注 / }).click();
  await p.locator(".text").evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el.firstElementChild);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    el.dispatchEvent(new MouseEvent("mouseup"));
  });
  await click("写批注");
  await p.locator("aside textarea:focus").waitFor();
  console.log(
    "Workspace drag, keyboard, persistence, focus, responsive panels and reset passed",
  );
} finally {
  await browser.close();
}
