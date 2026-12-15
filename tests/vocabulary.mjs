import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 820 } });
  p.setDefaultTimeout(4000);
  await p.clock.install({ time: new Date("2026-12-16T04:00:00Z") });
  await p.goto(process.env.AGORA_TEST_URL || "http://127.0.0.1:5173/");
  const dialog = p.getByRole("dialog", { name: "英语生词本" });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const select = () =>
    p.locator(".text").evaluate((el) => {
      const r = document.createRange();
      r.setStart(el.firstElementChild.firstChild, 0);
      r.setEnd(el.firstElementChild.firstChild, 7);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      el.dispatchEvent(new MouseEvent("mouseup"));
    });
  await select();
  await click("翻译");
  await p.route("**/api/assistant", (r) =>
    r.fulfill({ body: '{"message":{"content":"想象"},"done":true}' }),
  );
  await click("开始翻译");
  await click("存入生词本");
  assert.equal(
    await p.getByLabel("释义", { exact: true }).inputValue(),
    "想象",
  );
  await click("保存词卡");
  await dialog.getByText("共 1 个词").waitFor();
  assert.match(
    await dialog.locator("blockquote").innerText(),
    /^Imagine a debate/,
  );
  await click("关闭");
  await select();
  await click("收词");
  await dialog.getByText(/已收藏/).waitFor();
  await p.getByLabel("释义", { exact: true }).fill("想象一下");
  await click("保存词卡");
  await click("开始复习（1）");
  assert.equal(await dialog.getByText("想象一下").count(), 0);
  await click("显示释义");
  await dialog.getByText("想象一下").waitFor();
  await click("没记住 · 10 分钟");
  await dialog.getByText(/本轮复习完成/).waitFor();
  await p.reload();
  await click("资料库");
  await p.getByRole("button", { name: /英语生词本/ }).click();
  await dialog.getByText("共 1 个词").waitFor();
  await p.clock.fastForward(9 * 60000);
  assert.equal(await dialog.getByText("开始复习（0）").count(), 1);
  await p.clock.fastForward(61000);
  for (const days of [1, 3, 7, 14, 30, 60, 60]) {
    await click("开始复习（1）");
    await click("显示释义");
    await click("记住了 · " + days + " 天");
    await dialog.getByText(/本轮复习完成/).waitFor();
    for (let d = 1; d < days; d++) await p.clock.fastForward(86400000);
    await p.clock.fastForward(86400000 - 60000);
    assert.equal(await dialog.getByText(/本轮复习完成/).count(), 1);
    await click("返回词表");
    await p.clock.fastForward(62000);
  }
  await dialog.getByPlaceholder("搜索单词、释义或来源").fill("IMAGINE");
  await dialog.getByText(/The art of changing/).click();
  assert.equal(await p.locator(".cited").innerText(), "Imagine");
  await click("资料库");
  await p.getByRole("button", { name: /英语生词本/ }).click();
  p.once("dialog", (d) => d.accept());
  await click("移除生词");
  await dialog.getByText("共 0 个词").waitFor();
  console.log(
    "Vocabulary capture, deduplication, persistence, scheduling and navigation passed",
  );
} finally {
  await browser.close();
}
