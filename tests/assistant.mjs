import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto("http://127.0.0.1:5173/");
  await page.route("**/api/assistant", (route) =>
    route.fulfill({
      body: '{"message":{"content":"证据"}}\n{"message":{"content":"与观点"},"done":true}',
    }),
  );
  await page.getByText("AI 问答").click();
  await page.getByText("概括观点").click();
  await page.getByText("发送", { exact: true }).click();
  await page.getByText("证据与观点", { exact: true }).waitFor();
  assert.ok(
    (await page.locator("blockquote").textContent()).includes("Imagine"),
  );
  await page.getByRole("button",{name:"关闭"}).click();
} finally {
  await browser.close();
}
