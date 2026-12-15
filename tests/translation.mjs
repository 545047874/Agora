import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  await p.goto("http://127.0.0.1:5173/");
  await p.locator(".text").evaluate((el) => {
    const r = document.createRange();
    r.setStart(el.firstElementChild.firstChild, 0);
    r.setEnd(el.firstElementChild.firstChild, 7);
    getSelection().addRange(r);
    el.dispatchEvent(new MouseEvent("mouseup"));
  });
  let sent;
  await p.route("**/api/assistant", (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({
      body: '{"message":{"content":"想象"},"done":true}',
    });
  });
  await p.getByText("翻译", { exact: true }).click();
  await p.getByText("开始翻译").click();
  await p.getByText("保存为批注").click();
  assert.equal(sent.target, "中文");
  assert.equal(sent.text, "Imagine");
  assert.equal(await p.locator("aside textarea").last().inputValue(), "想象");
} finally {
  await browser.close();
}
