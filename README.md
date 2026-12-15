# Agora 知识工作台

面向英文精读和资料研究的本地工作台。导入文章、网页或 PDF，给原句写批注，用双链连接观点，再借助知识图谱和带出处的问答回看证据。

[项目快速入门](docs/quick-start.md) · [使用手册](docs/user-guide.md) · [性能记录](docs/performance.md)

![Agora 阅读工作台](docs/images/reader.png)

## 本地启动

推荐使用 Node.js 24，在项目根目录运行以下命令。

```sh
npm ci
npm run dev
```

打开 [Agora](http://127.0.0.1:5173/)。首次使用可直接阅读内置文章。需要翻译、多轮对话或知识库问答时，再按照快速入门配置 Ollama。

**资料保存在当前浏览器，未开启云同步。** 换浏览器、切换端口或清除站点数据前，请在「备份恢复」中下载完整备份。备份未经加密，请妥善保存。

## 技术实现

- Vue 3、TypeScript 和 Pinia 协调多标签阅读与可调节布局，Dexie 将资料写入 IndexedDB。
- PDF.js 提取分页正文，选区按原文偏移保存。Markdown 阅读笔记独立编辑，保留原文定位。
- Web Worker 建立全文索引，SVG 展示可拖动的力导向图，Ollama 提供本地翻译、问答和向量检索。
- Playwright 覆盖阅读与备份恢复等流程。Docker Compose 提供本机部署，GitHub Actions 验证构建并按版本标签发布镜像。
