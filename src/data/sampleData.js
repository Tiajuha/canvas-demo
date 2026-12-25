/**
 * 教学数据（唯一的数据源描述文件）
 * 组件里不写死任何节次时间、周数、课程 —— 全部从这里读，
 * 以后接"手动录入"时，只要把 SAMPLE_COURSES 换成用户数据即可，界面不用改。
 */

/**
 * 每天 13 节：上午 1-5、下午 6-9、晚上 10-13 —— 与德州学院正方教务系统（jwglxt）的课表格子完全一致。
 * block 字段用来在格子里画分段粗线，index 是节次序号，必须从 1 连续递增。
 *
 * ⚠️ 下面的起止时间是占位值（按常见作息估算），不是学校官方作息表。
 * 拿到真实作息后只改 start / end 两列即可，其它代码都不用动。
 */
export const PERIODS = [
  { index: 1, start: '08:00', end: '08:45', block: 'morning' },
  { index: 2, start: '08:55', end: '09:40', block: 'morning' },
  { index: 3, start: '10:00', end: '10:45', block: 'morning' },
  { index: 4, start: '10:55', end: '11:40', block: 'morning' },
  { index: 5, start: '11:50', end: '12:35', block: 'morning' },
  { index: 6, start: '14:00', end: '14:45', block: 'afternoon' },
  { index: 7, start: '14:55', end: '15:40', block: 'afternoon' },
  { index: 8, start: '15:50', end: '16:35', block: 'afternoon' },
  { index: 9, start: '16:45', end: '17:30', block: 'afternoon' },
  { index: 10, start: '19:00', end: '19:45', block: 'evening' },
  { index: 11, start: '19:55', end: '20:40', block: 'evening' },
  { index: 12, start: '20:50', end: '21:35', block: 'evening' },
  { index: 13, start: '21:45', end: '22:30', block: 'evening' }
]

/** 七天。index 与课程数据的 day 字段一一对应（1=周一 … 7=周日） */
export const DAYS = [
  { index: 1, label: '周一', short: '一' },
  { index: 2, label: '周二', short: '二' },
  { index: 3, label: '周三', short: '三' },
  { index: 4, label: '周四', short: '四' },
  { index: 5, label: '周五', short: '五' },
  { index: 6, label: '周六', short: '六' },
  { index: 7, label: '周日', short: '日' }
]

/** 学期第 1 周的周一（必须是周一，周次推算以它为锚点） */
export const SEMESTER_START = '2026-09-07'

/** 学期总周数，超出范围的周次会被夹住 */
export const TOTAL_WEEKS = 20

/** 实际排课的教学周（后面几周是复习考试周，默认不排课），新增课程的默认结束周用它 */
export const TEACHING_WEEKS = 16

/**
 * 示例课程
 * day    周几（1-7）
 * start  起始节次
 * length 连上几节
 * parity all=每周 / odd=单周 / even=双周
 * 同一门课的多个时段用 name 相同、id 不同来区分，颜色会自动一致
 */
export const SAMPLE_COURSES = [
  { id: 'c01', name: '数据结构', teacher: '张明', location: '信息楼 A302', day: 1, start: 1, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c02', name: '计算机组成原理', teacher: '李伟', location: '信息楼 B205', day: 1, start: 3, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c03', name: '高等数学', teacher: '王芳', location: '教学楼 C101', day: 1, start: 6, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c04', name: '编程实践', teacher: '赵磊', location: '实验楼 D401', day: 1, start: 10, length: 2, startWeek: 2, endWeek: 16, parity: 'odd' },

  { id: 'c05', name: '大学英语', teacher: '刘洋', location: '教学楼 C205', day: 2, start: 1, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c06', name: '数据结构', teacher: '张明', location: '信息楼 A302', day: 2, start: 3, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c07', name: '离散数学', teacher: '孙倩', location: '教学楼 C303', day: 2, start: 8, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },

  { id: 'c08', name: '马克思主义基本原理', teacher: '周涛', location: '教学楼 A108', day: 3, start: 1, length: 2, startWeek: 1, endWeek: 16, parity: 'odd' },
  { id: 'c09', name: '大学物理', teacher: '陈立', location: '教学楼 B202', day: 3, start: 3, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c10', name: '计算机组成原理', teacher: '李伟', location: '信息楼 B205', day: 3, start: 6, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },

  { id: 'c11', name: '面向对象程序设计', teacher: '赵磊', location: '实验楼 D302', day: 4, start: 1, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c12', name: '线性代数', teacher: '王芳', location: '教学楼 C101', day: 4, start: 3, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },
  { id: 'c13', name: '体育', teacher: '马强', location: '风雨操场', day: 4, start: 8, length: 2, startWeek: 1, endWeek: 16, parity: 'all' },

  { id: 'c14', name: '数据结构实验', teacher: '张明', location: '实验楼 D401', day: 5, start: 6, length: 2, startWeek: 2, endWeek: 16, parity: 'even' },
  { id: 'c15', name: '离散数学', teacher: '孙倩', location: '教学楼 C303', day: 5, start: 8, length: 2, startWeek: 1, endWeek: 16, parity: 'all' }
]
