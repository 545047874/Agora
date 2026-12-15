import { chromium } from "playwright";
import assert from "node:assert/strict";
import { destination } from "../reader/web-server.mjs";
for (const address of [
  "file:///tmp/foo",
  "http://localhost",
  "http://127.0.0.1",
  "https://admin:pass@news.example",
  "https://news.example:3000",
  "http://[::1]",
]) {
  await assert.rejects(
    destination(new URL(address), async () => ({ address: "8.8.8.8" })),
    /公开网页/,
  );
}
await assert.rejects(
  destination(new URL("https://news.example"), async () => ({
    address: "192.168.1.1",
  })),
  /内网/,
);
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(process.env.AGORA_TEST_URL || "http://127.0.0.1:5173/");
  await click("＋ 导入文章");
  await click("网页链接");
  const url = p.getByLabel("网页地址");
  await url.fill("http://localhost/");
  await click("提取正文");
  await p.getByText(/公开网页域名/).waitFor();
  const live = !!process.env.AGORA_LIVE;
  const source = live ? "https://example.com/" : "https://news.example/story";
  if (!live)
    await p.route("**/api/import-article", (route) =>
      route.fulfill({
        json: {
          url: source,
          html: "<!doctype html><html><head><title>报道标题</title></head><body><nav>不要导入的导航</nav><article><h1>报道标题</h1><p>首段描述两座城市筹备航运谈判的经过，双方还在讨论会议议程。</p><p>第二段提出如何利用公开记录核对双方提出的建议。</p><script>window.bad=true</script></article></body></html>",
        },
      }),
    );
  await url.fill(source);
  await click("提取正文");
  const body = p.getByLabel("正文预览");
  await body.waitFor();
  assert.match(await body.inputValue(), live ? /domain/i : /首段.*\n\n第二段/s);
  assert.doesNotMatch(await body.inputValue(), /不要导入|window.bad/);
  await p.getByLabel("网页标题").fill("Web import test");
  await click("保存并阅读");
  await p.getByRole("heading", { name: "Web import test" }).waitFor();
  await p.reload();
  await p.locator("article a").waitFor();
  assert.equal(await p.locator("article a").getAttribute("href"), source);
  assert.equal(await p.locator("h1").innerText(), "Web import test");
  console.log("Web import passed:", source);
} finally {
  await browser.close();
}
