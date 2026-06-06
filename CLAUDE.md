# Playwright MCP Hybrid

TypeScript + Playwright + MCP 的 UI 自动化测试框架，集成 Midscene.js AI 自然语言驱动。

## 架构概述

```
src/
├── executors/              # 执行器层
│   ├── baseExecutor.ts         # 抽象基类 + Phase 3-5 扩展点
│   ├── playwrightExecutor.ts   # Playwright 执行器（基础操作）
│   └── midsceneExecutor.ts     # Midscene 执行器（继承 PW + AI 操作）
├── mcp/                    # MCP 层
│   ├── server.ts               # MCP Server（合并基础工具 + AI 工具）
│   ├── types.ts                # 公共类型 + 模型配置类型
│   └── tools/
│       ├── playwrightTools.ts   # 6 个基础工具
│       └── midsceneTools.ts     # 3 个 AI 工具
├── adapters/               # 适配器层（Phase 4 预留）
│   └── web.adapter.ts          # Web 适配器接口
└── index.ts                # 主入口
config/
├── mcp.config.json              # MCP Server 配置
└── models.config.json           # AI 模型配置（Qwen/Doubao/OpenAI）
```

## 快速开始

```bash
# 安装依赖
npm install

# 安装 Playwright 浏览器
npx playwright install chromium

# 构建
npm run build

# 启动 MCP Server（stdio 模式）
npm run start:mcp

# 运行 Phase 1 基础测试
npm run test:phase1

# 运行 Phase 2 AI 测试（需要配置 API Key）
npm run test:phase2
```

## AI 模型配置

在 `.env` 文件中配置 AI 模型（从 `.env.example` 复制）：

```env
# 默认模型（阿里云 Qwen / DashScope）
MIDSCENE_MODEL_NAME=qwen-vl-plus
MIDSCENE_MODEL_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
MIDSCENE_MODEL_API_KEY=your-api-key
MIDSCENE_MODEL_FAMILY=qwen
```

支持的模型提供商在 `config/models.config.json` 中配置，包括：
- **Qwen**（阿里云 DashScope）
- **Doubao**（火山引擎）
- **OpenAI**

## MCP 工具列表

### 基础工具（Phase 1）

| 工具 | 描述 |
|------|------|
| `init_browser` | 初始化浏览器实例 |
| `close_browser` | 关闭浏览器 |
| `navigate` | 导航到指定 URL |
| `click` | 点击元素（CSS/XPath 选择器） |
| `fill` | 填充输入框 |
| `screenshot` | 页面截图 |

### AI 工具（Phase 2）

| 工具 | 描述 |
|------|------|
| `ai_act` | 自然语言 UI 操作 |
| `ai_query` | 自然语言数据提取 |
| `ai_assert` | 自然语言断言 |

## Phase 3-5 扩展点

代码中以注释标注的扩展点：

- **Phase 3**（混合执行/缓存）：`getCacheKey()`、`getExecutionSteps()`、Router 拦截（`onBeforeAction`/`onAfterAction`）、动态工具注册、`customPaths` 配置
- **Phase 4**（多设备）：`WebAdapter` 接口 → `MobileAdapter/TabletAdapter`，`InteractionMode` 枚举
- **Phase 5**（自愈）：`MidsceneExecutor.aiAction()` 失败重试钩子、`getPageSnapshot()` DOM 快照

## 向后兼容

Phase 2 的 `MidsceneExecutor` 继承 `PlaywrightExecutor`，所有 Phase 1 的基础操作（navigate/click/fill/screenshot）完全兼容，无需修改 Phase 1 测试用例。