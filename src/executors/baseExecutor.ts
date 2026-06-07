import type { WaitCondition, PageInfoQuery, PageContextOptions } from '../mcp/types.js';

/**
 * 执行器抽象基类
 * 定义所有执行器必须实现的接口，并预留扩展点
 */
export abstract class BaseExecutor {
  /** 浏览器实例是否已初始化 */
  protected _initialized = false;

  /** 当前页面 URL */
  protected _currentUrl = '';

  /** 获取执行器是否已初始化 */
  get initialized(): boolean {
    return this._initialized;
  }

  /** 获取当前 URL */
  get currentUrl(): string {
    return this._currentUrl;
  }

  // ─── 生命周期方法 ─────────────────────────────────

  /**
   * 初始化浏览器实例
   * @param options 浏览器启动选项
   */
  abstract init(options?: Record<string, unknown>): Promise<void>;

  /**
   * 关闭浏览器并释放资源
   */
  abstract close(): Promise<void>;

  // ─── 核心操作方法 ─────────────────────────────────

  /**
   * 导航到指定 URL
   * @param url 目标 URL
   */
  abstract navigate(url: string): Promise<ExecutionResult>;

  /**
   * 点击指定选择器的元素
   * @param selector CSS/XPath 选择器
   */
  abstract click(selector: string): Promise<ExecutionResult>;

  /**
   * 在指定输入框中填入内容
   * @param selector CSS/XPath 选择器
   * @param value 填入的值
   */
  abstract fill(selector: string, value: string): Promise<ExecutionResult>;

  /**
   * 截取当前页面截图
   * @param name 截图名称（可选）
   */
  abstract screenshot(name?: string): Promise<ExecutionResult>;

  /**
   * 等待条件满足
   * @param condition 等待条件（元素出现/URL 变化/网络空闲/固定延时）
   */
  abstract waitFor(condition: WaitCondition): Promise<ExecutionResult>;

  /**
   * 获取页面信息
   * @param query 查询参数（URL/标题/元素文本/属性/可见性/数量）
   */
  abstract getPageInfo(query: PageInfoQuery): Promise<ExecutionResult>;

  /**
   * 键盘按键操作
   * @param key 按键名称（Enter/Tab/Escape/ArrowDown 等，支持组合键如 Control+a）
   */
  abstract pressKey(key: string): Promise<ExecutionResult>;

  /**
   * 页面滚动
   * @param direction 滚动方向
   * @param selector 在指定元素内滚动（可选，默认整页滚动）
   * @param amount 滚动量（像素，默认 300）
   */
  abstract scroll(direction: 'up' | 'down' | 'left' | 'right', selector?: string, amount?: number): Promise<ExecutionResult>;

  /**
   * 鼠标悬停
   * @param selector 要悬停的元素选择器
   */
  abstract hover(selector: string): Promise<ExecutionResult>;

  /**
   * 获取页面上下文（URL、标题、可见文本、可交互元素）
   * @param options 选项
   */
  abstract getPageContext(options?: PageContextOptions): Promise<ExecutionResult>;

  /**
   * 获取浏览器控制台日志
   * @param type 日志类型过滤
   */
  abstract getConsoleLogs(type?: 'error' | 'warning' | 'all'): Promise<ExecutionResult>;

  /**
   * 获取网络请求日志
   */
  abstract getNetworkLogs(): Promise<ExecutionResult>;

  // ─── 🔜 Phase 3: 缓存与快照 ─────────────────────

  /**
   * 🔜 Phase 3: 生成缓存键，用于混合执行中的结果缓存
   * 基于 URL + 操作类型 + 选择器 生成唯一键
   */
  getCacheKey(action: string, selector?: string): string {
    return `${this._currentUrl}::${action}${selector ? `::${selector}` : ''}`;
  }

  /**
   * 🔜 Phase 3: 获取页面快照，用于自愈能力中的元素定位修复
   * 返回页面结构化信息（accessibility tree 或 DOM 快照）
   */
  async getPageSnapshot(): Promise<ExecutionResult> {
    return {
      success: false,
      error: 'getPageSnapshot() is reserved for Phase 3 (self-healing)',
    };
  }

  // ─── 🔜 Phase 3: 路由层 ─────────────────────────

  /**
   * 🔜 Phase 3: 路由拦截回调
   * Router 将在执行操作前调用此方法，可拦截和修改请求
   */
  async onBeforeAction?(_action: string, _params: Record<string, unknown>): Promise<void> {
    // Phase 3: Router 拦截点
  }

  /**
   * 🔜 Phase 3: 路由分发回调
   * Router 将在执行操作后调用此方法，可记录和分发结果
   */
  async onAfterAction?(_action: string, _result: ExecutionResult): Promise<void> {
    // Phase 3: Router 分发点
  }
}

// ─── 公共类型定义 ─────────────────────────────────

/** 执行结果 */
export interface ExecutionResult {
  /** 操作是否成功 */
  success: boolean;
  /** 返回数据（文本内容、base64 图片等） */
  data?: unknown;
  /** 错误信息 */
  error?: string;
}
