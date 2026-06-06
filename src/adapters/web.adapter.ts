import type { BaseExecutor } from '../executors/baseExecutor.js';

/**
 * Web 适配器接口
 * [Phase 4 预留] 多设备适配的抽象层
 *
 * Phase 4 将实现：
 * - MobileAdapter：移动端设备适配（触摸、视口、UA）
 * - TabletAdapter：平板设备适配
 * - DesktopAdapter：桌面端设备适配
 *
 * 适配器模式允许在不修改执行器的情况下切换设备配置
 */
export interface WebAdapter {
  /** 获取当前适配器使用的执行器实例 */
  getExecutor(): BaseExecutor;

  /** 获取适配器支持的能力列表 */
  getCapabilities(): AdapterCapability[];

  /** 获取设备视口配置 */
  getViewport(): ViewportConfig;

  /** 获取 User-Agent 字符串 */
  getUserAgent(): string;

  /** 🔜 Phase 4: 获取设备特定的交互模式 */
  getInteractionMode(): InteractionMode;
}

/** 适配器能力 */
export interface AdapterCapability {
  name: string;
  description: string;
  supported: boolean;
}

/** 视口配置 */
export interface ViewportConfig {
  width: number;
  height: number;
  deviceScaleFactor?: number;
  isMobile?: boolean;
  hasTouch?: boolean;
}

/** 交互模式 */
export enum InteractionMode {
  /** 鼠标点击（桌面端） */
  MOUSE = 'mouse',
  /** 触摸（移动端） */
  TOUCH = 'touch',
  /** 混合（平板） */
  HYBRID = 'hybrid',
}

/**
 * 默认 Web 适配器实现
 * 适用于桌面端浏览器测试
 */
export class DefaultWebAdapter implements WebAdapter {
  private executor: BaseExecutor;
  private viewport: ViewportConfig;

  constructor(executor: BaseExecutor, viewport?: ViewportConfig) {
    this.executor = executor;
    this.viewport = viewport || {
      width: parseInt(process.env.VIEWPORT_WIDTH || '1280', 10),
      height: parseInt(process.env.VIEWPORT_HEIGHT || '720', 10),
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
    };
  }

  getExecutor(): BaseExecutor {
    return this.executor;
  }

  getCapabilities(): AdapterCapability[] {
    return [
      { name: 'navigate', description: 'Page navigation', supported: true },
      { name: 'click', description: 'Element click', supported: true },
      { name: 'fill', description: 'Input field fill', supported: true },
      { name: 'screenshot', description: 'Page screenshot', supported: true },
      { name: 'touch', description: 'Touch interaction', supported: false }, // 🔜 Phase 4
      { name: 'gesture', description: 'Gesture interaction', supported: false }, // 🔜 Phase 4
    ];
  }

  getViewport(): ViewportConfig {
    return this.viewport;
  }

  getUserAgent(): string {
    return ''; // 空字符串表示使用浏览器默认 UA
  }

  getInteractionMode(): InteractionMode {
    return InteractionMode.MOUSE;
  }
}
