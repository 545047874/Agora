import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  await page.goto("http://127.0.0.1:5173/");
  await page.locator("aside textarea").first().fill("[[Who sets the agenda?]]");
  const graph = page.getByRole("dialog", { name: "知识图谱" });
  await page.getByText("知识图谱", { exact: true }).first().click();
  assert.equal(await graph.locator(".link").count(), 2);
  await graph.getByRole("searchbox").fill("哲学");
  await graph.locator(".link").click();
  assert.equal(await page.locator("h1").textContent(), "Who sets the agenda?");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.getByRole("button", { name: "资料库" }).click();
  await page.getByRole("button", { name: "知识图谱" }).click();
  await graph.locator(".leaf").filter({ hasText: "what evidence" }).click();
  assert.match(await page.locator(".focus").textContent(), /what evidence/);
} finally {
  await browser.close();
}
