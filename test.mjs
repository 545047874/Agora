import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1350, height: 850 } });
  p.setDefaultTimeout(5000);
  p.on("pageerror", console.error);
  await p.goto("http://127.0.0.1:5173/");
  await p.waitForSelector("article");
  if (process.env.AGORA_CAPTURE)
    await p.screenshot({ path: "/private/tmp/agora-reader.png" });
  await p.getByText("＋ 导入文章").click();
  await p.getByPlaceholder("文章标题").fill("Test");
  await p.getByPlaceholder("粘贴原文或选择").fill("One\n\nTwo");
  await p.getByText("保存并阅读").click();
  await p.locator("h1").filter({ hasText: "Test" }).click();
  await p.locator(".text").evaluate((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    getSelection().removeAllRanges();
    getSelection().addRange(r);
    e.dispatchEvent(new MouseEvent("mouseup"));
  });
  await p.getByText("写批注").click();
  const current = p.locator("nav button.current");
  assert.match(await current.innerText(), /1 条摘录/);
  await p.locator("aside textarea").fill("批注测试");
  await p.waitForTimeout(200);
  await p.reload();
  await p.waitForSelector(".marked");
  assert.equal(await p.locator(".marked").textContent(), "One\n\nTwo");
  assert.equal(await p.locator("aside textarea").inputValue(), "批注测试");
  // Add a second highlight inside the saved selection, then remove the outer one.
  await p.locator(".marked").evaluate((el) => {
    const range = document.createRange();
    range.setStart(el.firstChild, 5);
    range.setEnd(el.firstChild, 8);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    el.closest(".text").dispatchEvent(new MouseEvent("mouseup"));
  });
  await p.getByText("高亮", { exact: true }).click();
  assert.equal(await p.locator(".quote").last().textContent(), "Two");
  await p.getByText("移除").first().click();
  assert.equal(await p.locator(".marked").textContent(), "Two");
  await p.locator("nav button").filter({ hasText: "Who sets" }).click();
  await p.locator("nav button").filter({ hasText: "Test" }).click();
  await p.getByText("定位原文", { exact: false }).click();
  assert.equal(await p.locator(".focus").textContent(), "Two");
  await p.getByText("移除").click();
  assert.equal(await p.locator(".marked").count(), 0);
  assert.match(await current.innerText(), /0 条摘录/);
  console.log("Import, highlight, notes, reload, removal passed");
} finally {
  await browser.close();
}
