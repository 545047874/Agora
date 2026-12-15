import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 610 } });
  p.setDefaultTimeout(4500);
  await p.goto("http://127.0.0.1:5173/");
  const main = p.locator("main");
  await p.waitForSelector("article");
  await main.evaluate((el) => (el.scrollTop = 175));
  await p.locator("nav button").filter({ hasText: "Who sets" }).click();
  const strip = p.getByRole("group", { name: "阅读标签" });
  await strip.locator(".title").first().click();
  assert.equal(await main.evaluate((el) => el.scrollTop), 175);
  await p.reload();
  await strip.waitFor();
  assert.equal(await strip.locator(".title").count(), 2);
  await strip.getByRole("button", { name: /关闭标签 The art/ }).click();
  await p.locator("h1").filter({ hasText: "Who sets" }).waitFor();
  assert.equal(await strip.count(), 0);
  assert.equal(
    await p.locator("nav button").filter({ hasText: "The art" }).count(),
    1,
  );
} finally {
  await b.close();
}
