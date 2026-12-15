import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(6000);
  await p.setContent(
    '<p>Preface</p><p style="break-before:page">Maritime survey</p>',
  );
  const pdf = await p.pdf();
  await p.goto(process.env.AGORA_TEST_URL || "http://127.0.0.1:5173/");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("＋ 导入文章");
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "Report.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
  await p.getByText(/2 页 · 已提取/).waitFor();
  await click("保存并阅读");
  await p.locator("canvas").waitFor();
  await p.locator("nav button").filter({ hasText: "Who sets" }).click();
  let batches = 0,
    request;
  await p.route("**/api/assistant", (route) => {
    const data = route.request().postDataJSON();
    if (data.input) {
      if (data.input[0].startsWith("search_document")) batches++;
      return route.fulfill({
        json: {
          embeddings: data.input.map((t) =>
            t.includes("Maritime") ? [1, 0] : [0, 1],
          ),
        },
      });
    }
    request = data;
    return route.fulfill({
      body: JSON.stringify({
        message: { content: "航运报告 [1] [98]" },
        done: true,
      }),
    });
  });
  await click("知识库问答");
  await p.getByPlaceholder("想从资料中了解什么？").fill("Maritime");
  await click("检索并回答");
  await p.getByText("〔无效引用〕").waitFor();
  assert.equal(request.research, true);
  assert.match(request.text, /^\[1\] Report · 第 2 页/);
  assert.match(request.text, /Who sets/);
  const first = batches;
  assert.ok(first > 0);
  await p.getByLabel("检索范围").selectOption({ label: "Report" });
  await click("检索并回答");
  await p.getByText("〔无效引用〕").waitFor();
  assert.doesNotMatch(request.text, /Who sets/);
  assert.equal(batches, first);
  await click("[1]");
  assert.equal(await p.locator(".cited").innerText(), "Maritime survey");
  assert.equal(await p.getByLabel("PDF 页码").inputValue(), "2");
  assert.equal(await p.locator(".quote").count(), 0);
  await click("知识库问答");
  await click("关闭");
  await click("上一页");
  assert.equal(await p.locator(".cited").count(), 0);
  console.log("RAG scope, caching, citations and page navigation passed");
} finally {
  await browser.close();
}
