import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(7000);
  p.on("pageerror", console.error);
  await p.setContent(
    '<h1>知识工作台</h1><p>First page</p><h1 style="break-before:page">第二页</h1><p>Second page</p>',
  );
  const buffer = await p.pdf({ format: "A4" });
  const image = await p.screenshot();
  await p.setContent(
    '<img width="400" src="data:image/png;base64,' +
      image.toString("base64") +
      '">',
  );
  const scan = await p.pdf();
  await p.goto(process.env.AGORA_TEST_URL || "http://127.0.0.1:5173/");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("＋ 导入文章");
  const upload = (buffer) =>
    p.locator("input[type=file][accept*=pdf]").setInputFiles({
      name: "Bilingual.pdf",
      mimeType: "application/pdf",
      buffer,
    });
  await upload(Buffer.from("bad pdf"));
  await p.getByText(/文件读取失败/).waitFor();
  await upload(buffer);
  await p.getByText(/2 页 · 已提取/).waitFor();
  await click("保存并阅读");
  await p.locator("canvas").waitFor();
  if (process.env.AGORA_CAPTURE)
    await p.screenshot({ path: "/private/tmp/agora-pdf.png" });
  await click("文本阅读");
  assert.match(await p.locator(".text").innerText(), /知识工作台/);
  await click("下一页");
  assert.match(await p.locator(".text").innerText(), /第二页/);
  await p.locator(".text").evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    el.dispatchEvent(new MouseEvent("mouseup"));
  });
  await click("高亮");
  await p.locator(".quote").waitFor();
  assert.match(await p.locator(".quote").textContent(), /Second page/);
  // Wait for the actual write before destroying the page.
  await p.waitForFunction(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("Agora");
        req.onsuccess = () => {
          const db = req.result;
          const read = db
            .transaction("papers")
            .objectStore("papers")
            .get(localStorage.agora);
          read.onsuccess = () => {
            db.close();
            resolve(read.result?.notes.length === 1);
          };
        };
      }),
  );
  await p.reload();
  await p.locator("canvas").waitFor();
  await p.locator(".quote").click();
  await p.locator(".focus").waitFor();
  assert.equal(await p.getByLabel("PDF 页码").inputValue(), "2");
  await click("原版阅读");
  await p.locator("canvas").waitFor();
  await click("放大原页");
  await p.getByText("125%", { exact: false }).first().waitFor();
  await click("＋ 导入文章");
  await upload(scan);
  await p.getByText(/未检测到文字层/).waitFor();
  await click("保存并阅读");
  await p.locator("dialog[open]").waitFor({ state: "hidden" });
  await p.locator("canvas").waitFor();
  assert.ok(await p.getByRole("button", { name: "AI 问答" }).isDisabled());
  await click("文本阅读");
  await p.getByText(/本页没有文字层/).waitFor();
} finally {
  await browser.close();
}
