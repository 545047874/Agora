import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const execute = promisify(execFile);
const blocked = new BlockList();
for (const cidr of [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.168.0.0/16",
  "192.88.99.0/24",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/3",
]) {
  const [address, bits] = cidr.split("/");
  blocked.addSubnet(address, Number(bits));
}
class ImportError extends Error {}
export async function destination(url, resolve = lookup) {
  const host = url.hostname;
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    isIP(host) ||
    !/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(host) ||
    /\.(local|internal|lan|localhost|home|arpa)$/.test(host)
  )
    throw new ImportError("请输入使用默认端口的公开网页域名。");
  const { address } = await resolve(host, { family: 4 });
  if (isIP(address) !== 4 || blocked.check(address))
    throw new ImportError("不支持本机或内网地址。");
  // Synthetic IPv4 addresses used by local DNS proxies require verified HTTPS.
  if (/^198\.(18|19)\./.test(address) && url.protocol !== "https:")
    throw new ImportError("当前网络请使用 HTTPS 链接。");
  return (
    host + ":" + (url.protocol === "https:" ? "443" : "80") + ":" + address
  );
}
export async function download(address, signal) {
  let url;
  try {
    url = new URL(address);
  } catch {
    throw new ImportError("网址格式有误，请检查链接。");
  }
  for (let hop = 0; hop <= 4; hop++) {
    url.hash = "";
    const pin = await destination(url);
    // Pin each checked address and never let curl follow redirects automatically.
    const { stdout } = await execute(
      "curl",
      [
        "-q",
        "--silent",
        "--show-error",
        "--globoff",
        "--noproxy",
        "*",
        "--proto",
        "=http,https",
        "--resolve",
        pin,
        "--max-time",
        "15",
        "--max-filesize",
        "4194304",
        "--header",
        "Accept: text/html, application/xhtml+xml",
        "--write-out",
        "\n%{response_code}\t%{content_type}\t%{redirect_url}",
        "--url",
        url.href,
      ],
      { encoding: "buffer", maxBuffer: 4205000, signal },
    );
    const split = stdout.lastIndexOf(10);
    const [code, type, next] = stdout
      .subarray(split + 1)
      .toString()
      .split("\t");
    if (["301", "302", "303", "307", "308"].includes(code) && next) {
      const target = new URL(next, url);
      if (url.protocol === "https:" && target.protocol !== "https:")
        throw new ImportError("网页重定向到了非 HTTPS 地址。");
      url = target;
      continue;
    }
    if (code !== "200")
      throw new ImportError("网页返回 " + code + "，请检查链接或粘贴正文。");
    if (!/^(text\/html|application\/xhtml\+xml)\b/i.test(type))
      throw new ImportError("链接不是 HTML 网页。PDF 请使用文件导入。");
    const bytes = stdout.subarray(0, split);
    const charset =
      /charset\s*=\s*["']?([\w-]+)/i.exec(
        type + " " + bytes.subarray(0, 1024).toString("latin1"),
      )?.[1] || "utf-8";
    return { url: url.href, html: new TextDecoder(charset).decode(bytes) };
  }
  throw new ImportError("网页重定向次数过多。");
}
export function installWebImport(server) {
  server.middlewares.use("/api/import-article", async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    function fail(code, error) {
      res.statusCode = code;
      res.end(JSON.stringify({ error }));
    }
    if (
      req.method !== "POST" ||
      req.headers["x-agora"] !== "reader" ||
      !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(
        req.headers.origin || "",
      ) ||
      req.headers.origin !== "http://" + req.headers.host
    )
      return fail(403, "仅支持本机同源请求");
    const controller = new AbortController();
    res.on("close", () => controller.abort());
    const timer = setTimeout(() => controller.abort(), 22000);
    try {
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 8192) return fail(413, "链接过长");
      }
      const { url } = JSON.parse(raw);
      if (typeof url !== "string") return fail(400, "请输入网址。");
      res.end(JSON.stringify(await download(url, controller.signal)));
    } catch (e) {
      if (e instanceof ImportError) return fail(400, e.message);
      if (e.code === 63 || e.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER")
        return fail(413, "网页超过 4 MB，请粘贴正文。");
      fail(
        502,
        controller.signal.aborted || e.code === 28
          ? "读取超时，请重试。"
          : "无法读取网页，请检查链接或粘贴正文。",
      );
    } finally {
      clearTimeout(timer);
    }
  });
}
