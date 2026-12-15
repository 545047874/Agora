import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(4000);
  const sent = [];
  await p.route("**/api/assistant", (r) => {
    sent.push(r.request().postDataJSON());
    return r.fulfill({
      body: JSON.stringify({
        message: { content: "回答" + sent.length },
        done: true,
      }),
    });
  });
  const button = (name) => p.getByRole("button", { name, exact: true }).click();
  async function send(q, n) {
    await p.getByPlaceholder("根据原文提问…").fill(q);
    await button("发送");
    await p
      .locator(".transcript")
      .getByText("回答" + n)
      .waitFor();
  }
  await p.goto("http://127.0.0.1:5173/");
  await button("AI 问答");
  await send("第一问", 1);
  await send("继续解释", 2);
  assert.deepEqual(sent[1].history, [{ question: "第一问", answer: "回答1" }]);
  await p.reload();
  await button("AI 问答");
  await p.locator(".transcript").getByText("回答2").waitFor();
  await button("新对话");
  await send("新问题", 3);
  assert.deepEqual(sent[2].history, []);
  await p.getByLabel("历史对话").selectOption({ index: 2 });
  await p.locator(".transcript").getByText("回答2").waitFor();
  p.once("dialog", (d) => d.accept());
  await button("删除对话");
  await p.locator(".transcript").waitFor({ state: "hidden" });
  assert.equal(await p.locator(".sessions option").count(), 2);
  await button("关闭");
  await p.locator("nav button").filter({ hasText: "Who sets" }).click();
  await button("AI 问答");
  await p.getByPlaceholder("根据原文提问…").waitFor();
  assert.equal(await p.locator(".sessions option").count(), 1);
} finally {
  await browser.close();
}
