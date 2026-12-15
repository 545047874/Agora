# Agora 知识工作台

为英文时政阅读、哲学思考和有出处的研究笔记设计。以可演示的前端作品为阶段目标，每天投入 2–3 小时。先做能每天用的阅读器，再添加智能功能。

## 本地运行
使用 Node 22.12+，执行 npm install 和 npm run dev（本机缓存可用时可用 npm install --offline --replace-registry-host=never）。固定使用 http://127.0.0.1:5173/ ，不同浏览器或来源不共享数据。npm run build 进行类型检查和生产构建。安装 Playwright Chromium 后，在服务运行时执行 npm test。

## 项目上下文
- 用户有 Angular、云服务、流式输出与数据可视化经验。此次选择 Vue 3 和 TypeScript 扩大前端实践范围。原项目 l-agnet 独立维护，未来可借鉴其工具调用类型设计。
- 第一周聚焦导入、搜索、原文选区、批注、IndexedDB 存储。原文不可变，标注保存 UTF-16 起止偏移，重叠时按边界分段渲染。演示文章为原创练习材料。
- 第二周计划用 Node 服务代理模型，支持划词解释、翻译、可取消的流式问答。服务端保管密钥，只有用户主动发起时才发送选中资料。答案引用应能回到原文。
- 第三周计划加入笔记双链、英语生词复习、Web Worker 搜索。知识图谱按实际文档规模决定。
- 第四周做长文性能基准、端到端测试、部署与演示。记录真实结果，不提前宣称已实现。
- 此版本不提供云同步。清除浏览器站点数据会清空本地资料，重要内容请导出。后续优先补充备份恢复、PDF 与网页正文解析。

## 代码结构
- App.vue 协调面板切换、文章选择、摘录定位与焦点。
- components/ 包含页头、资料库、阅读器、批注面板和导入对话框。组件通过事件提交修改，导入对话框等待保存成功后再关闭。
- composables/useLibrary.ts 管理文章列表、当前文章和批注的增删改。写入失败时向界面提供错误信息。
- data/types.ts 定义数据结构，samples.ts 保存练习文章，repository.ts 负责 IndexedDB 初始化、读写和 JSON 导出。
- reader/annotations.ts 将选区转换为原文偏移量，并将重叠高亮拆成可渲染的文本片段。

## 本地 AI 阅读
启动本机 Ollama，默认模型 deepseek-r1:latest。可在启动 npm run dev 前通过 AGORA_MODEL 指定本机支持聊天的模型。点击 AI 问答或选中原文后提问，发送前可核对内容。每次独立请求，原文限 6000 个 UTF-16 单元。使用 Vite 开发或预览服务提供本机代理，仅部署静态 dist 不含该接口。测试命令 node tests/assistant.mjs。

选中原文后点击「翻译」，选择中文或英文，完成后可保存为原文批注。运行 node tests/translation.mjs 验证。
