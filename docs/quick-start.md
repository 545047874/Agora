# Agora 项目快速入门

## 1. 跑起来

准备 Node.js 24、npm 和现代浏览器。网页提取还需系统提供 curl。以下命令使用 macOS 或 Linux 终端，在包含 package.json 的项目根目录执行。本机项目路径为 `/Users/lvzheshen/Documents/Agora`。

```sh
node -v
npm ci
npm run dev
```

打开 [开发版](http://127.0.0.1:5173/)。首次运行应看到三篇练习文章。搜索 `agenda`，按 Enter 打开文章，选中文字写一条批注，刷新后确认批注仍在。完整练习见[使用手册](user-guide.md)。

开发服务固定使用 5173。若提示端口占用，先检查同一项目是否已启动。按 Ctrl+C 可结束当前终端中的服务。普通阅读、PDF、笔记、搜索、图谱与备份均可独立于模型使用。

## 2. 可选的本地 AI

安装 Ollama，启动桌面应用或在单独终端执行 `ollama serve`。服务已运行时无需重复启动。在另一终端执行以下命令，模型下载需要网络和磁盘空间。

```sh
ollama pull deepseek-r1:latest
ollama pull nomic-embed-text:latest
ollama list
curl -fsS http://127.0.0.1:11434/api/tags
```

打开《Who sets the agenda?》，点「AI 问答」，问「两座城市各派了谁？」，再追问「这可能反映什么分歧？」。在「知识库问答」用相同问题检索，点击来源核对原句。第二个模型仅用于知识库检索，首次建立向量索引会花一些时间。

若已有其他聊天模型，先停止开发服务，再用实际模型名执行 `AGORA_MODEL=模型名 npm run dev`。后端默认连接本机 11434 端口，`OLLAMA_BASE_URL` 可指定其他 Ollama 服务。仅使用可信服务，问答、翻译和向量检索会把相关文本发给该服务。

## 3. 构建和测试

保持开发服务运行，另开终端进入同一项目目录。首次使用 Playwright 需安装浏览器。

```sh
npx playwright install chromium
npm run build
npm run benchmark
npm test
```

- build 先运行 vue-tsc 再生成 dist。benchmark 读取构建产物，校验高亮结果与入口 gzip 体积，见[性能记录](performance.md)。
- test 串行执行 15 组浏览器测试。模型接口和网页正文使用模拟响应，无需 Ollama。可单独运行 `node tests/backup.mjs` 等脚本。联网验证公开网页可运行 `AGORA_LIVE=1 node tests/web.mjs`。
- 用 `node server.mjs` 启动已构建的[生产版](http://127.0.0.1:8080/)。只托管 dist 会缺失问答与网页导入接口。

## 4. 可选的 Docker 部署

安装并启动 Docker 和 Compose。先停止占用 8080 的本机生产服务。Dockerfile 使用宿主机生成的 dist，前端代码修改后需要重新构建。

```sh
npm ci
npm run build
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:8080/healthz
```

返回 `ok` 后打开 [容器版](http://127.0.0.1:8080/)。健康检查仅验证 Web 服务。用 `docker compose logs agora` 查看日志，用 `docker compose down` 停止并移除服务容器。

- **切换地址前请下载完整备份**。开发版与容器版端口不同，按[手册](user-guide.md)在新地址恢复。资料留在浏览器中。
- Compose 通过 host.docker.internal 访问宿主机 Ollama。若宿主机仅允许回环访问且容器无法连接，优先用本机生产服务运行 AI。接口限制本机同源请求，请保留本机端口绑定。
- [GitHub Actions](../.github/workflows/ci.yml) 在分支推送和拉取请求时执行构建、基准、浏览器及容器测试。推送如 `v0.2.0` 的版本标签会在验证通过后发布同一镜像到 GHCR，需仓库允许写入 Packages。工作流不更新远端服务器。

## 5. 从哪里读代码

| 关注点 | 入口 |
| --- | --- |
| 页面协调和状态 | [App.vue](../App.vue)、[Pinia 资料库](../stores/library.ts)、[组件](../components/) |
| 数据结构、存取和恢复 | [类型](../data/types.ts)、[Dexie 仓库](../data/repository.ts)、[备份事务](../data/backup.ts) |
| 选区与高亮 | [阅读器](../components/ArticleReader.vue)、[偏移计算](../reader/annotations.ts) |
| 阅读标签、编辑器和图谱 | [标签](../components/ReadingTabs.vue)、[笔记](../components/Notebook.vue)、[力导向图](../components/ForceGraph.vue) |
| 检索和问答 | [搜索 Worker](../search/library.worker.ts)、[知识库](../research/)、[模型代理](../ai/server.mjs) |
| 开发与生产接口 | [Vite 配置](../vite.config.mjs)、[生产服务](../server.mjs)、[网页提取](../reader/web-server.mjs) |

第一次改功能可以从批注入手。跟踪 ArticleReader 获取的原文选区如何转换成 UTF-16 偏移、经 Pinia 写入 IndexedDB，最后由 splitText 还原重叠高亮。修改后运行 `node test.mjs` 验证保存、刷新和删除。
