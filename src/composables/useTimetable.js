/**
 * 课表逻辑层（composable）
 *
 * 职责划分：
 *   组件只负责"长什么样"，所有"第几周""这节课在不在本周""今天上什么"都在这里算。
 *   这样以后加"手动录入"时，只需在 courses 上增删，界面自动跟着变。
 *
 * 用模块级 ref 而不是每次调用新建，是为了让多个组件共享同一份状态（简易版 store）。
 */
import { computed, ref } from 'vue'
import { DAYS, PERIODS, SAMPLE_COURSES, SEMESTER_START, TEACHING_WEEKS, TOTAL_WEEKS } from '../data/sampleData.js'

/** localStorage 的键名，加项目前缀避免和其他页面串数据 */
const STORAGE_KEY = 'timetable-h5/courses'

const DAY_MS = 24 * 60 * 60 * 1000

/** 抹掉时分秒，只比日期，避免"今天几点打开"影响周次计算 */
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/**
 * 今天属于第几周：以学期第 1 周周一为锚点，每满 7 天进一周
 * 结果会被夹在 [1, TOTAL_WEEKS]，日期填错或放寒暑假时不会出现第 -3 周
 */
export function calcWeekOf(date = new Date()) {
  const anchor = new Date(`${SEMESTER_START}T00:00:00`)
  // Math.round 吸收夏令时/时区导致的 23 或 25 小时一天
  const diffDays = Math.round((startOfDay(date) - startOfDay(anchor)) / DAY_MS)
  const week = Math.floor(diffDays / 7) + 1
  return Math.min(Math.max(week, 1), TOTAL_WEEKS)
}

/** 今天是周几，把 JS 的 0=周日 转成数据里用的 1=周一 … 7=周日 */
export function calcTodayIndex(date = new Date()) {
  const day = date.getDay()
  return day === 0 ? 7 : day
}

/** 从本地读课表，读不到就用示例数据 */
function loadCourses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch (err) {
    console.warn('[timetable] 本地课表读取失败，已回退到示例数据：', err)
  }
  // 深拷贝，防止后续改动污染原始常量
  return structuredClone(SAMPLE_COURSES)
}

/** 写回本地；隐私模式或超配额时会抛错，这里只警告不中断 */
function persist(courseList) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(courseList))
  } catch (err) {
    console.warn('[timetable] 本地保存失败（可能是无痕模式或超出配额）：', err)
  }
}

/* ---------------- 模块级状态：全应用只有一份 ---------------- */

const courses = ref(loadCourses())
const currentWeek = ref(calcWeekOf())
const todayIndex = ref(calcTodayIndex())

/* ---------------- 纯函数工具 ---------------- */

/** 判断一门课在某周上不上（周次区间 + 单双周） */
export function isCourseInWeek(course, week) {
  if (week < course.startWeek || week > course.endWeek) return false
  if (course.parity === 'odd') return week % 2 === 1
  if (course.parity === 'even') return week % 2 === 0
  return true
}

/** 把 {start, length} 翻译成"第 3-4 节 10:00-11:40"，给详情页和今日列表用 */
export function describePeriods(course) {
  const first = PERIODS[course.start - 1]
  const last = PERIODS[course.start + course.length - 2]
  if (!first || !last) return ''
  const label = course.length > 1 ? `第${first.index}-${last.index}节` : `第${first.index}节`
  return `${label} ${first.start}-${last.end}`
}

/** 单双周的中文说明 */
export function describeParity(course) {
  if (course.parity === 'odd') return '单周'
  if (course.parity === 'even') return '双周'
  return '每周'
}

/** 完整周次说明，如"1-16周 单周" */
export function describeWeeks(course) {
  const parity = course.parity === 'all' ? '' : ` ${describeParity(course)}`
  return `${course.startWeek}-${course.endWeek}周${parity}`
}

/**
 * 冲突检测：两门课在同一周、周几、且节次有重叠，才算真冲突
 * 只做提示不做拦截 —— 合班课、调课在现实里确实可能重叠，最省事的做法是让人自己判断
 */
function weeksOverlap(a, b) {
  return a.startWeek <= b.endWeek && b.startWeek <= a.endWeek
}

function parityOverlap(a, b) {
  if (a.parity === 'all' || b.parity === 'all') return true
  return a.parity === b.parity
}

export function findConflicts(list, draft) {
  return list.filter(
    (c) =>
      c.id !== draft.id &&
      c.day === draft.day &&
      c.start < draft.start + draft.length &&
      draft.start < c.start + c.length &&
      weeksOverlap(c, draft) &&
      parityOverlap(c, draft)
  )
}

/* 同一门课固定同一个颜色：对课程名做哈希取色，不用手工给每门课配颜色 */
const PALETTE = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#ef4444', '#6366f1']

export function colorOf(name) {
  let hash = 0
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 100000
  }
  return PALETTE[hash % PALETTE.length]
}

/* ---------------- 对外暴露的能力 ---------------- */

export function useTimetable() {
  /** 当前周真正要上的课（已过滤单双周和起止周） */
  const weekCourses = computed(() => courses.value.filter((c) => isCourseInWeek(c, currentWeek.value)))

  /** 今天的课，按节次升序 */
  const todayCourses = computed(() =>
    weekCourses.value.filter((c) => c.day === todayIndex.value).sort((a, b) => a.start - b.start)
  )

  /** 是否正在看"本周"，用来决定要不要高亮周几那一列 */
  const isCurrentWeek = computed(() => currentWeek.value === calcWeekOf())

  /** 当前周的日期范围，如"12月21日 - 12月27日" */
  const weekRangeText = computed(() => {
    const anchor = new Date(`${SEMESTER_START}T00:00:00`)
    const monday = new Date(anchor.getTime() + (currentWeek.value - 1) * 7 * DAY_MS)
    const sunday = new Date(monday.getTime() + 6 * DAY_MS)
    const fmt = (d) => `${d.getMonth() + 1}月${d.getDate()}日`
    return `${fmt(monday)} - ${fmt(sunday)}`
  })

  /** 上一周 / 下一周，越界自动停住 */
  function goWeek(delta) {
    const next = currentWeek.value + delta
    currentWeek.value = Math.min(Math.max(next, 1), TOTAL_WEEKS)
  }

  /** 回到当前真实周 */
  function goThisWeek() {
    currentWeek.value = calcWeekOf()
    todayIndex.value = calcTodayIndex()
  }

  /**
   * 新增一门课。整体替换数组而不是 push，保证 Vue 一定检测到变化；
   * 每次写都立刻落盘，避免用户关页面时丢数据
   */
  function addCourse(data) {
    const id = `c${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`
    courses.value = [...courses.value, { ...data, id }]
    persist(courses.value)
    return id
  }

  /** 改一门课，只覆盖传进来的字段 */
  function updateCourse(id, patch) {
    courses.value = courses.value.map((c) => (c.id === id ? { ...c, ...patch } : c))
    persist(courses.value)
  }

  /** 删一门课 */
  function removeCourse(id) {
    courses.value = courses.value.filter((c) => c.id !== id)
    persist(courses.value)
  }

  /**
   * 全量替换（导入用）
   * 直接换掉整个数组，不做增量合并 —— 增量合并在课表场景里很容易产生重复和残留
   */
  function replaceAllCourses(list) {
    courses.value = list.map((c) => ({ ...c }))
    persist(courses.value)
  }

  /** 重置为示例数据（调试用，后续可挂到设置页） */
  function resetToSample() {
    courses.value = structuredClone(SAMPLE_COURSES)
    persist(courses.value)
  }

  return {
    // 常量，组件里直接用来渲染表头和节次
    days: DAYS,
    periods: PERIODS,
    totalWeeks: TOTAL_WEEKS,
    teachingWeeks: TEACHING_WEEKS,
    // 状态
    courses,
    weekCourses,
    todayCourses,
    currentWeek,
    todayIndex,
    isCurrentWeek,
    weekRangeText,
    // 动作
    goWeek,
    goThisWeek,
    addCourse,
    updateCourse,
    removeCourse,
    replaceAllCourses,
    resetToSample,
    persist
  }
}
