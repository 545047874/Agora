import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch();
try {
  const p = await b.newPage();
  p.setDefaultTimeout(4000);
  await p.goto("http://127.0.0.1:5173/");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("知识图谱");
  await click("力导向图");
  const svg = p.locator("dialog svg");
  await svg.waitFor();
  assert.equal(await svg.locator("circle").count(), 8);
  await click("放大图谱");
  assert.match(
    await svg.locator(":scope > g").getAttribute("transform"),
    /1.2/,
  );
  await click("复位");
  await svg
    .getByRole("button", { name: "Who sets the agenda?" })
    .press("Enter");
  await p.getByRole("heading", { name: "Who sets the agenda?" }).waitFor();
} finally {
  await b.close();
}
