import { z } from 'zod';

// ─── MCP 工具类型 ─────────────────────────────────

/** MCP 工具定义 */
export interface MCPTool {
  /** 工具名称 */
  name: string;
  /** 工具描述 */
  description: string;
  /** 输入参数 Schema（zod 对象） */
  inputSchema: z.ZodType<Record<string, unknown>>;
  /** 工具处理函数 */
  handler: (params: Record<string, unknown>) => Promise<ToolResult>;
}

// ─── 工具返回类型 ─────────────────────────────────

/** MCP 工具调用结果 */
export interface ToolResult {
  /** 结果内容列表 */
  content: ToolContent[];
  /** 是否为错误结果 */
  isError?: boolean;
}

/** 工具内容项 */
export interface ToolContent {
  /** 内容类型 */
  type: 'text' | 'image';
  /** 文本内容（type=text 时使用） */
  text?: string;
  /** base64 编码数据（type=image 时使用） */
  data?: string;
  /** MIME 类型（type=image 时使用） */
  mimeType?: string;
}

// ─── 错误类型枚举 ─────────────────────────────────

/** 执行错误类型 */
export enum ExecutorErrorType {
  /** 浏览器未初始化 */
  NOT_INITIALIZED = 'NOT_INITIALIZED',
  /** 导航失败 */
  NAVIGATION_FAILED = 'NAVIGATION_FAILED',
  /** 元素未找到 */
  ELEMENT_NOT_FOUND = 'ELEMENT_NOT_FOUND',
  /** 操作超时 */
  TIMEOUT = 'TIMEOUT',
  /** 未知错误 */
  UNKNOWN = 'UNKNOWN',
}

// ─── MCP 配置类型 ─────────────────────────────────

/** MCP 服务器配置 */
export interface MCPConfig {
  /** 服务器信息 */
  server: {
    name: string;
    version: string;
  };
  /** 浏览器配置 */
  browser: {
    type: string;
    headless: boolean;
    viewport: { width: number; height: number };
  };
  /** 超时配置 */
  timeout: {
    navigation: number;
    action: number;
  };
  /** [Phase 2] AI 模型配置 */
  model?: {
    /** 模型配置文件路径 */
    configPath: string;
    /** 当前激活的模型名称 */
    activeModel: string;
  };
  /** 🔜 Phase 3: 工具路径配置，支持动态注册 */
  tools?: {
    /** 内置工具目录 */
    builtinPath?: string;
    /** 🔜 Phase 3: 自定义工具目录（cache 工具等） */
    customPaths?: string[];
  };
}

/** AI 模型配置 */
export interface ModelConfig {
  /** 模型提供商 */
  provider: string;
  /** 模型名称 */
  modelName: string;
  /** API 基础 URL */
  baseUrl: string;
  /** API Key 的环境变量名 */
  apiKeyEnv: string;
  /** 模型家族（用于 Midscene 内部适配） */
  family: string;
}

/** models.config.json 结构 */
export interface ModelsConfigFile {
  /** 可用模型列表 */
  models: Record<string, ModelConfig>;
  /** 当前激活的模型 */
  activeModel: string;
}

// ─── 新增：等待条件类型 ───────────────────────────

/** 等待条件类型 */
export type WaitConditionType = 'selector' | 'url' | 'timeout' | 'networkidle';

/** 等待条件参数 */
export interface WaitCondition {
  /** 等待类型 */
  type: WaitConditionType;
  /** 选择器或 URL 模式（selector/url 类型需要） */
  value?: string;
  /** 超时时间 ms */
  timeout?: number;
}

// ─── 新增：页面信息查询类型 ───────────────────────

/** 页面信息查询类型 */
export type PageInfoQueryType = 'url' | 'title' | 'text' | 'attribute' | 'visible' | 'count';

/** 页面信息查询参数 */
export interface PageInfoQuery {
  /** 查询类型 */
  type: PageInfoQueryType;
  /** 元素选择器（text/attribute/visible/count 需要） */
  selector?: string;
  /** 属性名（attribute 类型需要） */
  attribute?: string;
}

// ─── 新增：页面上下文类型 ─────────────────────────

/** 页面上下文选项 */
export interface PageContextOptions {
  /** 包含可见文本摘要 */
  includeText?: boolean;
  /** 包含可交互元素列表 */
  includeElements?: boolean;
  /** 文本最大长度 */
  maxLength?: number;
}

/** 可交互元素信息 */
export interface InteractiveElement {
  tag: string;
  text: string;
  type?: string;
  placeholder?: string;
  id?: string;
  className?: string;
}

/** 页面上下文数据 */
export interface PageContextData {
  url: string;
  title: string;
  visibleText?: string;
  interactiveElements?: InteractiveElement[];
}

// ─── 新增：日志类型 ───────────────────────────────

/** 控制台日志条目 */
export interface ConsoleLogEntry {
  type: 'error' | 'warning' | 'info' | 'log';
  text: string;
  timestamp: number;
}

/** 网络日志条目 */
export interface NetworkLogEntry {
  url: string;
  method: string;
  status: number;
  duration: number;
  error?: string;
}

// ─── 新增：测试流程类型 ───────────────────────────

/** 测试流程步骤 */
export interface TestFlowStep {
  /** 调用的工具名称 */
  tool: string;
  /** 工具参数 */
  params: Record<string, unknown>;
  /** 执行前检查的自然语言条件（可选） */
  condition?: string;
  /** 失败重试次数 */
  retryCount?: number;
  /** 重试间隔 ms */
  retryDelay?: number;
}

/** 测试流程步骤结果 */
export interface TestFlowStepResult {
  step: number;
  tool: string;
  success: boolean;
  skipped?: boolean;
  error?: string;
  data?: unknown;
}
