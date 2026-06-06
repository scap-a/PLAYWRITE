# Playwright MCP Hybrid

> TypeScript + Playwright + MCP 的 AI 驱动 UI 自动化测试框架

---

这是一个 TypeScript + Playwright + MCP + AI 的 UI 自动化框架，核心能力分两层：

  ---
  🌐 第一层：基础浏览器操作（Phase 1）

  通过 Playwright 驱动浏览器，提供 6 个确定性工具：

  ┌───────────────┬──────────────────────────────────────────────────────┬──────────────────────────────────────┐
  │     工具      │                         能力                         │                 示例                 │
  ├───────────────┼──────────────────────────────────────────────────────┼──────────────────────────────────────┤
  │ init_browser  │ 启动浏览器实例（chromium/firefox/webkit，无头/有头） │ 启动 Chromium 无头浏览器             │
  ├───────────────┼──────────────────────────────────────────────────────┼──────────────────────────────────────┤
  │ close_browser │ 关闭浏览器、释放资源                                 │ 测试结束后清理                       │
  ├───────────────┼──────────────────────────────────────────────────────┼──────────────────────────────────────┤
  │ navigate      │ 导航到指定 URL，返回状态码                           │ 打开 https://www.bing.com            │
  ├───────────────┼──────────────────────────────────────────────────────┼──────────────────────────────────────┤
  │ click         │ 用 CSS/XPath 选择器点击元素                          │ 点击 #search-btn                     │
  ├───────────────┼──────────────────────────────────────────────────────┼──────────────────────────────────────┤
  │ fill          │ 用选择器定位输入框并填入文字                         │ 在 input[name="q"] 输入 "Playwright" │
  ├───────────────┼──────────────────────────────────────────────────────┼──────────────────────────────────────┤
  │ screenshot    │ 页面截图，返回 base64 图片                           │ 记录当前页面状态                     │
  └───────────────┴──────────────────────────────────────────────────────┴──────────────────────────────────────┘

  特点：精确、快速、确定性 — 适合已知页面结构的场景。

  ---
  🤖 第二层：AI 自然语言操作（Phase 2）

  通过 Midscene.js + 视觉大模型，提供 3 个 AI 工具：

  ┌───────────┬────────────────────────────────────────────────────────────────────┬─────────────────────────────────────────────────┐
  │   工具    │                                能力                                │                      示例                       │
  ├───────────┼────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────┤
  │ ai_act    │ 自然语言驱动 UI 操作 — AI 看屏幕截图，理解页面，自动规划步骤并执行 │ "在搜索框输入 Playwright 并点击搜索"            │
  ├───────────┼────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────┤
  │ ai_query  │ 自然语言数据提取 — 从页面中提取结构化数据                          │ "{title: string, price: number}[] 获取商品列表" │
  ├───────────┼────────────────────────────────────────────────────────────────────┼─────────────────────────────────────────────────┤
  │ ai_assert │ 自然语言断言 — AI 判断页面状态是否符合描述                         │ "页面上有搜索结果" / "价格大于 100"             │
  └───────────┴────────────────────────────────────────────────────────────────────┴─────────────────────────────────────────────────┘

  特点：不需要选择器，用自然语言描述即可操作 — 适合动态页面、不确定元素定位的场景。

  ---
  🔌 运行模式：MCP Server

  整个系统以 MCP Server 形式运行（stdio 传输），任何 MCP 客户端都可以接入：

  MCP 客户端（如 Claude Desktop、AI IDE）
          │
          │  stdio
          ▼
     MCP Server（9 个工具）
          │
          ├── PlaywrightExecutor ── 浏览器操作
          └── MidsceneExecutor  ── AI 操作（继承 PlaywrightExecutor）

  启动方式：
  npm run start:mcp   # 启动 MCP Server

  ---
  🎯 实际能做什么

  ┌──────────────────────┬───────────┬────────────────────────────────────────────────┐
  │         场景         │  用哪层   │                     怎么做                     │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 自动化测试           │ 基础 + AI │ 打开页面 → 填表单 → 提交 → AI 断言结果         │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 网页数据采集         │ AI        │ ai_query 提取任意结构化数据，无需写选择器      │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ UI 回归测试          │ 基础      │ 固定选择器 + 截图对比                          │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ AI 驱动的 E2E 测试   │ AI        │ 用自然语言描述测试步骤，AI 自动执行            │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 让 AI 助手操控浏览器 │ MCP       │ 接入 Claude Desktop 等客户端，对话式操控浏览器 │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 页面状态验证         │ AI        │ ai_assert 用自然语言描述期望状态               │
  └──────────────────────┴───────────┴────────────────────────────────────────────────┘

  ---
  📐 当前架构的限制

  ┌────────────┬────────────────────────────────────────────────────────┐
  │    限制    │                          说明                          │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 单浏览器   │ 同一时间只能操作一个浏览器实例                         │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 无缓存     │ 每次 AI 调用都走远程 API（Phase 3 预留了缓存扩展点）   │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 仅 Web     │ 只支持桌面浏览器，不支持移动端（Phase 4 预留了适配器） │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 无自愈     │ 元素定位失败不会自动重试（Phase 5 预留了重试钩子）     │
  🎯 实际能做什么

  ┌──────────────────────┬───────────┬────────────────────────────────────────────────┐
  │         场景         │  用哪层   │                     怎么做                     │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 自动化测试           │ 基础 + AI │ 打开页面 → 填表单 → 提交 → AI 断言结果         │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 网页数据采集         │ AI        │ ai_query 提取任意结构化数据，无需写选择器      │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ UI 回归测试          │ 基础      │ 固定选择器 + 截图对比                          │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ AI 驱动的 E2E 测试   │ AI        │ 用自然语言描述测试步骤，AI 自动执行            │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 让 AI 助手操控浏览器 │ MCP       │ 接入 Claude Desktop 等客户端，对话式操控浏览器 │
  ├──────────────────────┼───────────┼────────────────────────────────────────────────┤
  │ 页面状态验证         │ AI        │ ai_assert 用自然语言描述期望状态               │
  └──────────────────────┴───────────┴────────────────────────────────────────────────┘

  ---
  📐 当前架构的限制

  ┌────────────┬────────────────────────────────────────────────────────┐
  │    限制    │                          说明                          │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 单浏览器   │ 同一时间只能操作一个浏览器实例                         │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 无缓存     │ 每次 AI 调用都走远程 API（Phase 3 预留了缓存扩展点）   │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 仅 Web     │ 只支持桌面浏览器，不支持移动端（Phase 4 预留了适配器） │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ 无自愈     │ 元素定位失败不会自动重试（Phase 5 预留了重试钩子）     │
  ├────────────┼────────────────────────────────────────────────────────┤
  │ stdio 传输 │ MCP 只支持 stdio，不支持 HTTP/SSE 远程调用             │
  └────────────┴────────────────────────────────────────────────────────┘

  简单说：这是一个"用 AI 代替 CSS 选择器"的浏览器自动化框架，既能像传统 Playwright 一样精确操作，也能让 AI 看着屏幕用自然语言完成复杂交互。



## 架构概览

```
┌─────────────────────────────────────────────────────────────┐
│                        MCP Server                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐                  │
│  │init_browser│  │navigate  │  │ai_act   │  ...9 tools      │
│  │close_browser│ │click     │  │ai_query │                  │
│  │            │  │fill      │  │ai_assert│                  │
│  │            │  │screenshot│  │         │                  │
│  └──────────┘  └──────────┘  └──────────┘                  │
│        │             │              │                        │
│  ┌─────┴─────────────┴──────────────┴──────┐               │
│  │           MidsceneExecutor              │               │
│  │  ┌─────────────────────────────────┐   │               │
│  │  │      PlaywrightExecutor         │   │ ← base ops    │
│  │  │  (navigate/click/fill/screenshot)│   │               │
│  │  └─────────────────────────────────┘   │               │
│  │  ┌─────────────────────────────────┐   │               │
│  │  │      Midscene AI Agent          │   │ ← AI ops      │
│  │  │  (aiAct/aiQuery/aiAssert)       │   │               │
│  │  └─────────────────────────────────┘   │               │
│  └────────────────────────────────────────┘               │
│                    │                                         │
│  ┌─────────────────┴──────────────────┐                    │
│  │         🔜 Phase 3: Router         │ ← 拦截/分发/缓存   │
│  └─────────────────────────────────────┘                    │
│  ┌─────────────────────────────────────┐                    │
│  │     🔜 Phase 4: Device Adapter     │ ← 多设备适配       │
│  │   WebAdapter / MobileAdapter / ... │                    │
│  └─────────────────────────────────────┘                    │
│  ┌─────────────────────────────────────┐                    │
│  │     🔜 Phase 5: Self-Healing       │ ← 失败重试/定位修复│
│  │   decorator wrapping executor       │                    │
│  └─────────────────────────────────────┘                    │
└─────────────────────────────────────────────────────────────┘
```

### 扩展点清单

| 扩展点 | Phase 1 预留 | Phase 2 实现 | Phase 3-5 可接入 |
|--------|:-----------:|:-----------:|:---------------:|
| 执行器切换 | ✅ BaseExecutor 抽象 | ✅ MidsceneExecutor 继承 | ✅ 可注入新执行器 |
| MCP 动态工具 | ✅ 工具数组可扩展 | ✅ 合并 baseTools + aiTools | ✅ registerTools() 可追加 cacheTools |
| 路由器拦截 | ✅ onBeforeAction/onAfterAction | ✅ AI 路径也触发回调 | 🔜 实现 Router 类（Phase 3） |
| 设备适配器 | ✅ adapter 目录 + WebAdapter | ✅ DefaultWebAdapter 占位 | 🔜 实现 MobileAdapter（Phase 4） |
| 自愈钩子 | ✅ try-catch 预留 | ✅ _executeAI 错误处理 | 🔜 decorator 包装（Phase 5） |

---

## 快速开始

### 安装

```bash
npm install
npx playwright install chromium
```

### 构建

```bash
npm run build
```

### 启动 MCP Server

```bash
npm run start:mcp
```

MCP Server 启动后会通过 stdio 传输层注册 9 个工具（6 基础 + 3 AI），可与任何 MCP 客户端通信。

### 运行测试

```bash
# Phase 1 基础测试（不依赖 AI）
npm run test:phase1

# Phase 2 AI 测试（需要配置 API Key）
npm run test:phase2

# 混合调用测试（基础 + AI 工具切换）
npm run test:hybrid

# 全部测试
npm run test
```

---

## Phase 2 AI 配置指南

### 1. 阿里云 Qwen（推荐入门）

```env
MIDSCENE_MODEL_NAME=qwen-vl-plus
MIDSCENE_MODEL_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
MIDSCENE_MODEL_API_KEY=sk-your-dashscope-key
MIDSCENE_MODEL_FAMILY=qwen
```

获取 API Key：[阿里云 DashScope 控制台](https://dashscope.console.aliyun.com/)

### 2. 火山引擎 Doubao（豆包）

```env
MIDSCENE_MODEL_NAME=doubao-1-5-vision-pro-32k
MIDSCENE_MODEL_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
MIDSCENE_MODEL_API_KEY=your-doubao-api-key
MIDSCENE_MODEL_FAMILY=doubao
```

获取 API Key：[火山引擎 Ark 控制台](https://console.volcengine.com/ark)

### 3. OpenAI

```env
MIDSCENE_MODEL_NAME=gpt-4o
MIDSCENE_MODEL_BASE_URL=https://api.openai.com/v1
MIDSCENE_MODEL_API_KEY=sk-your-openai-key
MIDSCENE_MODEL_FAMILY=openai
```

---

## MCP 工具列表及使用示例

### 基础工具（6 个）

| 工具 | 描述 | 参数 |
|------|------|------|
| `init_browser` | 初始化浏览器 | `headless`, `browserType`, `viewportWidth`, `viewportHeight` |
| `close_browser` | 关闭浏览器 | 无 |
| `navigate` | 导航到 URL | `url` |
| `click` | 点击元素 | `selector` |
| `fill` | 填充输入框 | `selector`, `value` |
| `screenshot` | 页面截图 | `name`(可选) |

### AI 工具（3 个）

| 工具 | 描述 | 参数 |
|------|------|------|
| `ai_act` | 自然语言 UI 操作 | `instruction` |
| `ai_query` | 自然语言数据提取 | `query`（含格式描述） |
| `ai_assert` | 自然语言断言 | `assertion`, `errorMsg`(可选) |

### 使用示例

```json
// 1. 初始化浏览器
{ "tool": "init_browser", "arguments": { "headless": true } }

// 2. 导航
{ "tool": "navigate", "arguments": { "url": "https://www.baidu.com" } }

// 3. AI 操作（自然语言搜索）
{ "tool": "ai_act", "arguments": { "instruction": "在搜索框输入 Playwright 并点击搜索按钮" } }

// 4. AI 断言
{ "tool": "ai_assert", "arguments": { "assertion": "搜索结果页面已加载" } }

// 5. AI 数据提取
{ "tool": "ai_query", "arguments": { "query": "string[], 获取前5个搜索结果标题" } }

// 6. 截图保存
{ "tool": "screenshot", "arguments": { "name": "result" } }

// 7. 关闭浏览器
{ "tool": "close_browser", "arguments": {} }
```

---

## Claude Desktop 集成配置

在 Claude Desktop 的配置文件中添加：

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "playwright-mcp-hybrid": {
      "command": "npx",
      "args": ["tsx", "E:\\py-project\\playwright\\src\\index.ts"],
      "env": {
        "MIDSCENE_MODEL_NAME": "qwen-vl-plus",
        "MIDSCENE_MODEL_BASE_URL": "https://dashscope.aliyuncs.com/compatible-mode/v1",
        "MIDSCENE_MODEL_API_KEY": "sk-your-key",
        "MIDSCENE_MODEL_FAMILY": "qwen",
        "HEADLESS": "true"
      }
    }
  }
}
```

配置完成后重启 Claude Desktop，即可在对话中使用 MCP 工具进行浏览器自动化操作。

---

## 项目文件结构

```
src/
├── executors/
│   ├── baseExecutor.ts          # 抽象基类 + 🔜 Phase 3-5 扩展点
│   ├── playwrightExecutor.ts    # Playwright 执行器（基础操作）
│   └── midsceneExecutor.ts      # Midscene 执行器（基础 + AI 操作）
├── mcp/
│   ├── server.ts                # MCP Server（合并 9 个工具）
│   ├── types.ts                 # 公共类型 + 模型配置类型
│   └── tools/
│       ├── playwrightTools.ts   # 6 个基础 MCP 工具
│       └── midsceneTools.ts     # 3 个 AI MCP 工具
├── adapters/
│   └── web.adapter.ts           # 🔜 Phase 4: 设备适配器接口
└── index.ts                     # 主入口
tests/
├── phase1.test.ts               # Phase 1 基础测试（9 个）
├── phase2.test.ts               # Phase 2 AI 测试（6+3 个）
└── hybrid.test.ts               # 混合调用测试（7+2 个）
config/
├── mcp.config.json              # MCP Server 配置
└── models.config.json           # AI 模型配置（Qwen/Doubao/OpenAI）
```

---

## Phase 3-5 路线图

### 🔜 Phase 3: 混合执行与缓存

- **Router 类**：拦截所有操作，分发到最优执行路径
- **缓存层**：对 aiAct 结果按 `getCacheKey()` 缓存，避免重复 AI 调用
- **混合调度**：根据操作类型自动选择 Playwright 或 Midscene 路径
- **自定义工具动态加载**：通过 `config.tools.customPaths` 注册 cacheTools

扩展点位置：
- `baseExecutor.ts:62-69` — `getCacheKey()`
- `baseExecutor.ts:83-99` — `onBeforeAction/onAfterAction` Router 回调
- `midsceneExecutor.ts:148-163` — `getExecutionSteps()`
- `server.ts:75-79` — `_loadCustomTools()` 动态加载

### 🔜 Phase 4: 多设备适配

- **MobileAdapter**：移动端设备适配（触摸、视口、UA）
- **TabletAdapter**：平板设备适配
- **设备特定交互模式**：`InteractionMode.TOUCH` / `HYBRID`
- **多浏览器引擎**：Playwright 的 firefox / webkit 支持

扩展点位置：
- `web.adapter.ts:14-29` — `WebAdapter` 接口
- `web.adapter.ts:48-55` — `InteractionMode` 枚举
- `playwrightExecutor.ts:38-43` — `browserType` 切换

### 🔜 Phase 5: 自愈能力

- **重试装饰器**：`aiAction()` 失败时自动重试
- **定位修复**：`getPageSnapshot()` 分析页面变化，修复元素选择器
- **智能降级**：AI 操作失败后降级到 Playwright 精确操作

扩展点位置：
- `midsceneExecutor.ts:107-108` — aiAction 重试钩子
- `midsceneExecutor.ts:237-240` — `_retryWithSelfHealing()`
- `baseExecutor.ts:74-81` — `getPageSnapshot()`

---

## 常见问题排查

### Q: Phase 1 测试失败 — 百度搜索框不可见

百度新版 UI 的搜索框和按钮可能被层叠元素遮挡。测试中已使用 `evaluate` + `dispatchEvent` 绕过可见性检查。如果仍有问题，尝试调整 viewport 或使用 AI 工具代替精确选择器。

### Q: Phase 2 AI 测试全部跳过

AI 测试需要有效的 `MIDSCENE_MODEL_API_KEY` 环境变量。复制 `.env.example` 到 `.env` 并填入真实的 API Key。

### Q: MCP Server 启动后无响应

MCP Server 使用 stdio 传输，不直接输出到终端。需要通过 MCP 客户端（如 Claude Desktop）发送 JSON-RPC 请求才能交互。调试时可手动发送：

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0.0"}}}' | npx tsx src/index.ts
```

### Q: Midscene 报告文件过大

Midscene 默认生成 HTML 报告（含截图 base64）。可在 `PlaywrightAgent` 初始化时设置 `generateReport: false` 或 `screenshotShrinkFactor: 2` 缩小截图。

### Q: TypeScript 编译报错找不到 @midscene/web 类型

确保 `npm install` 成功执行且 `@midscene/web` 在 dependencies 中。Midscene 使用动态 import，编译时类型通过 `type PlaywrightAgentType = import(...)` 声明。