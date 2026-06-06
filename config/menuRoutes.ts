/**
 * 精灵云系统菜单路由配置
 * 每次系统菜单变更时更新此文件
 *
 * 格式：
 *   group: 菜单分组名
 *   tab:  菜单项名称
 *   path: SPA 路由路径（相对于 BASE_URL）
 *   restricted: 是否为受限页面（当前账号无权限访问）
 */

export interface MenuRoute {
  group: string;
  tab: string;
  path: string;
  restricted?: boolean;
}

export const JL_MENU_ROUTES: MenuRoute[] = [
  // ─── 销售统计 ──────────────────────────────────────
  { group: '销售统计', tab: 'KPI统计',           path: '/salesStatistics/kpiStatics' },
  { group: '销售统计', tab: '客户分类',           path: '/salesStatistics/customerClassifyTag' },
  { group: '销售统计', tab: '销售数据看板',       path: '/salesStatistics/ba' },
  { group: '销售统计', tab: '回款',               path: '/salesStatistics/paymentCollection' },
  { group: '销售统计', tab: '待办事项总表',       path: '/salesStatistics/todoList' },
  { group: '销售统计', tab: '日报周报',           path: '/salesStatistics/dailyweekly' },
  { group: '销售统计', tab: '营销管理数据看板',   path: '/salesStatistics/dataBoard' },

  // ─── 销售管理 ──────────────────────────────────────
  { group: '销售管理', tab: '人员管理',           path: '/projectManagement/peopleManagement' },
  { group: '销售管理', tab: '客户单位管理',       path: '/projectManagement/clientManage' },
  { group: '销售管理', tab: '客户画布',           path: '/projectManagement/customerCanvas' },
  { group: '销售管理', tab: '拜访计划',           path: '/projectManagement/visit' },
  { group: '销售管理', tab: '线索管理',           path: '/projectManagement/thread' },
  { group: '销售管理', tab: '合同回款台账',       path: '/projectManagement/contractReceivable' },
  { group: '销售管理', tab: 'POC表单',            path: '/projectManagement/poc' },
  { group: '销售管理', tab: '营销异常监控',       path: '/projectManagement/abnormalActivityList' },

  // ─── 项目管理 ──────────────────────────────────────
  { group: '项目管理', tab: '项目进展跟踪',       path: '/proManage/projectProgressTracking' },
  { group: '项目管理', tab: '项目成本管理',       path: '/proManage/manPower' },
  { group: '项目管理', tab: '项目进度管理',       path: '/proManage/projectSchedule' },
  { group: '项目管理', tab: '项目节点进度',       path: '/proManage/projectNodeProgress' },
  { group: '项目管理', tab: '项目损益对比',       path: '/proManage/projectIncomeContrast' },
  { group: '项目管理', tab: '项目周报管理',       path: '/proManage/projectWeekPaperManagement' },
  { group: '项目管理', tab: '项目损益表',         path: '/proManage/projectIncomeStatement' },

  // ─── 工时管理 ──────────────────────────────────────
  { group: '工时管理', tab: '工时权重',           path: '/manhourManagement/selectWorkHoursWeightList' },
  { group: '工时管理', tab: '工时日报',           path: '/manhourManagement/workHourDailyReport', restricted: true },
  { group: '工时管理', tab: '工时查看',           path: '/manhourManagement/toView', restricted: true },
  { group: '工时管理', tab: '工时审核',           path: '/manhourManagement/audit', restricted: true },
  { group: '工时管理', tab: '工时统计',           path: '/manhourManagement/statistical', restricted: true },
];