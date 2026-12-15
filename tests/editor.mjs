import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(4500);
  await p.goto("http://127.0.0.1:5173/");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("写阅读笔记");
  await click("Markdown");
  await p
    .getByLabel("Markdown 源码")
    .fill("## 笔记\n\n**重点**\n\n<img onerror='alert(1)' src='bad'>");
  await click("预览");
  assert.equal(await p.locator(".editor strong").innerText(), "重点");
  assert.equal(await p.locator(".editor img").count(), 0);
  await click("富文本");
  await p.locator(".editor").fill("Independent note");
  await click("正文");
  await p.locator(".editor").selectText();
  await click("加粗");
  await click("Markdown");
  assert.match(
    await p.getByLabel("Markdown 源码").inputValue(),
    /\*\*Independent note\*\*/,
  );
  await click("保存笔记");
  await p.getByText("编辑阅读笔记").waitFor();
  await p.reload();
  await click("编辑阅读笔记");
  assert.equal(
    await p.locator(".editor strong").innerText(),
    "Independent note",
  );
  const file = p.waitForEvent("download");
  await click("导出 Markdown");
  assert.match((await file).suggestedFilename(), /\.md$/);
} finally {
  await browser.close();
}
