import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const url = process.env.AGORA_TEST_URL || "http://127.0.0.1:5173/";
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(6000);
  await p.setContent(
    '<p>Page One</p><p style="break-before:page">Unique page two phrase</p>',
  );
  const buffer = await p.pdf();
  const worker = p.waitForEvent("worker", {
    predicate: (w) => w.url().includes("library.worker"),
  });
  await p.goto(url);
  await worker;
  const search = p.getByLabel("搜索资料");
  const match = p.locator("nav mark");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await search.fill("航运");
  await match.first().waitFor();
  assert.equal(await match.first().innerText(), "航运");
  await search.fill("imag");
  await search.fill("missing---");
  await search.fill("BIOLOGIST");
  await match.filter({ hasText: "biologist" }).first().waitFor();
  await search.press("Enter");
  assert.equal(await p.locator(".cited").innerText(), "biologist");
  await search.fill("哲学");
  await match.first().waitFor();
  assert.equal(await match.first().innerText(), "哲学");
  await search.press("Escape");
  await click("＋ 导入文章");
  await p.getByPlaceholder("文章标题").fill("CaseTest");
  await p
    .getByPlaceholder("粘贴原文或选择")
    .fill("İ " + "长文本 ".repeat(25000) + "[C++] (a.b)*");
  await click("保存并阅读");
  await p.locator("h1").filter({ hasText: "CaseTest" }).waitFor();
  await search.fill("[c++] (a.b)*");
  await match.click();
  assert.equal(await p.locator(".cited").innerText(), "[C++] (a.b)*");
  await search.fill("never-a-match");
  await p.getByText("没有匹配的文章").waitFor();
  await click("＋ 导入文章");
  await p
    .locator("input[type=file][accept*=pdf]")
    .setInputFiles({ name: "Report.pdf", mimeType: "application/pdf", buffer });
  await p.getByText(/2 页 · 已提取/).waitFor();
  await click("保存并阅读");
  await p.locator("canvas").waitFor();
  await search.fill("Unique page");
  await p.locator("nav button").filter({ hasText: "第 2 页" }).click();
  await p.locator(".cited").waitFor();
  assert.equal(await p.getByLabel("PDF 页码").inputValue(), "2");
  assert.equal(await p.locator(".cited").innerText(), "Unique page");
  assert.equal(await p.getByText("当前使用兼容搜索").count(), 0);
  const fallback = await browser.newPage();
  fallback.setDefaultTimeout(5000);
  await fallback.addInitScript(() => {
    window.Worker = undefined;
  });
  await fallback.goto(url);
  await fallback.getByLabel("搜索资料").fill("coastal");
  await fallback.locator("nav mark").waitFor();
  assert.equal(await fallback.locator("nav mark").innerText(), "coastal");
  await fallback.getByText("当前使用兼容搜索").waitFor();
  console.log(
    "Worker, rapid input, incremental indexing, PDF navigation and fallback passed",
  );
} finally {
  await browser.close();
}
