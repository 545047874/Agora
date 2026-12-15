import { Readability } from "@mozilla/readability";

export async function importWeb(url: string, signal: AbortSignal) {
  const response = await fetch("/api/import-article", {
    method: "POST",
    headers: { "X-Agora": "reader", "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
    signal,
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("请启动 Agora 本地服务后再试。");
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  const source = new URL(result.url);
  if (!["https:", "http:"].includes(source.protocol))
    throw Error("不支持该链接。");
  // Use an inert, detached document. No page markup is inserted into the app.
  const doc = document.implementation.createHTMLDocument("");
  doc.documentElement.innerHTML = result.html;
  doc
    .querySelectorAll(
      "iframe,object,embed,form,nav,footer,aside,style,link,script,noscript,svg,template,[hidden]",
    )
    .forEach((el) => el.remove());
  const title = doc.querySelector("h1")?.textContent?.trim() || doc.title;
  const article = new Readability<HTMLElement>(doc, {
    serializer: (el) => el as HTMLElement,
    maxElemsToParse: 30000,
    charThreshold: 100,
  }).parse();
  const node = article?.content;
  if (!node) throw Error("未提取到正文，请打开原网页后粘贴正文。");
  node
    .querySelectorAll("p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,div,br,tr")
    .forEach((el) => el.after("\n\n"));
  const body = (node.textContent || "")
    .split(/\n+/)
    .map((line) => line.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join("\n\n");
  if (body.length < 30)
    throw Error("正文过短，页面可能需要登录或动态加载。请粘贴正文。");
  return {
    title: article.title?.trim() || title || source.hostname,
    body,
    sourceUrl: source.href,
    author: article.byline?.trim() || undefined,
  };
}
