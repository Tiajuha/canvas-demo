<!--
  课表格：8 列 × 13 行（表头 + 12 节）
  核心技巧：用 CSS Grid 的显式定位把课程块"钉"到对应的行和列上，
  一个连上 2 节的课就是 grid-row 跨 2 行，不需要手算像素坐标。
-->
<script setup>
import { colorOf, describePeriods } from '../composables/useTimetable.js'

const props = defineProps({
  days: { type: Array, required: true },
  periods: { type: Array, required: true },
  courses: { type: Array, required: true },
  todayIndex: { type: Number, required: true },
  highlightToday: { type: Boolean, default: true }
})

const emit = defineEmits(['select', 'pick-slot'])

/**
 * 课程块的定位样式
 * 第 1 行是表头，所以节次 index 对应的网格行是 index + 1；
 * 第 1 列是节次时间，所以周几 day 对应的网格列是 day + 1。
 */
function blockStyle(course) {
  return {
    gridColumn: String(course.day + 1),
    gridRow: `${course.start + 1} / span ${course.length}`,
    '--course-color': colorOf(course.name)
  }
}

/** 单元格样式，同样是"列 = 周几 + 1，行 = 节次 + 1" */
function cellStyle(day, periodIndex) {
  return {
    gridColumn: String(day + 1),
    gridRow: String(periodIndex + 1)
  }
}

/** 上午(1-5)/下午(6-9)/晚上(10-13) 三段的交界处画一条粗线，视觉上分块 */
function isBlockStart(period) {
  return period.index === 1 || period.index === 6 || period.index === 10
}
</script>

<template>
  <!-- 手机上 7 列会挤，外层允许横向滚动，而不是压缩列宽 -->
  <div class="grid-scroll">
    <div class="grid">
      <!-- 左上角空格子 -->
      <div class="corner">节次</div>

      <!-- 表头：周一 … 周日 -->
      <div
        v-for="day in days"
        :key="`h-${day.index}`"
        class="day-head"
        :class="{ 'is-today': highlightToday && day.index === todayIndex }"
        :style="{ gridColumn: String(day.index + 1), gridRow: '1' }"
      >
        <span class="long">{{ day.label }}</span>
        <span class="short">{{ day.short }}</span>
      </div>

      <!-- 第一列：节次序号与时间 -->
      <div
        v-for="period in periods"
        :key="`p-${period.index}`"
        class="period"
        :class="{ 'block-start': isBlockStart(period) }"
        :style="{ gridColumn: '1', gridRow: String(period.index + 1) }"
      >
        <div class="no">{{ period.index }}</div>
        <div class="time">{{ period.start }}<br />{{ period.end }}</div>
      </div>

      <!-- 背景格子：负责画出整张网格线，同时是"点空白处新增课程"的点击区 -->
      <template v-for="period in periods" :key="`row-${period.index}`">
        <div
          v-for="day in days"
          :key="`c-${day.index}-${period.index}`"
          class="cell"
          :class="{
            'block-start': isBlockStart(period),
            'is-today': highlightToday && day.index === todayIndex
          }"
          :style="cellStyle(day.index, period.index)"
          :title="`${day.label} 第${period.index}节：点击添加课程`"
          @click="emit('pick-slot', day.index, period.index)"
        />
      </template>

      <!-- 课程块：显式定位在相同网格上，靠 z-index 盖住背景格子 -->
      <button
        v-for="course in courses"
        :key="course.id"
        class="course"
        :style="blockStyle(course)"
        @click="emit('select', course)"
      >
        <span class="name">{{ course.name }}</span>
        <span class="loc">{{ course.location }}</span>
      </button>
    </div>
  </div>

  <!-- 空周提示：学期末几周或假期翻到空白周时，避免误以为页面坏了 -->
  <p v-if="courses.length === 0" class="empty-tip">这一周没有课程安排，点任意空白格子可以添加</p>
  <p v-else class="empty-tip">点空白格子添加课程，点课程块查看/修改</p>
</template>

<style scoped>
.grid-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  background: var(--card);
}

.grid {
  display: grid;
  /* 56px 时间列 + 7 个等宽的周列 */
  grid-template-columns: 56px repeat(7, minmax(96px, 1fr));
  /* 第 1 行是表头 44px，其余 12 行每节 60px */
  grid-template-rows: 44px repeat(13, 60px);
  min-width: 720px;
  position: relative;
}

.corner {
  grid-column: 1;
  grid-row: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--text-weak);
  border-bottom: 1px solid var(--line-strong);
  position: sticky;
  left: 0;
  background: var(--card);
  z-index: 3;
}

.day-head {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 500;
  border-bottom: 1px solid var(--line-strong);
  border-left: 1px solid var(--line);
  color: var(--text-weak);
}
.day-head.is-today {
  color: var(--primary);
  font-weight: 600;
  background: rgba(59, 130, 246, 0.06);
}
.day-head .short {
  display: none;
}

.period {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  border-left: 1px solid var(--line);
  border-top: 1px solid var(--line);
  position: sticky;
  left: 0;
  background: var(--card);
  z-index: 2;
}
.period .no {
  font-size: 12px;
  font-weight: 600;
}
.period .time {
  font-size: 9px;
  color: var(--text-weak);
  line-height: 1.2;
  text-align: center;
  transform: scale(0.98);
}

.cell {
  border-left: 1px solid var(--line);
  border-top: 1px solid var(--line);
  background: var(--card);
  cursor: pointer;
  transition: background 0.12s;
}
/* 悬停提示"这里能点"，不然空白格子看不出是可交互的 */
.cell:hover {
  background: rgba(59, 130, 246, 0.07);
}
.cell.is-today {
  background: rgba(59, 130, 246, 0.035);
}
.cell.is-today:hover {
  background: rgba(59, 130, 246, 0.1);
}

/* 上午 / 下午 / 晚上的分界：更粗更深的一条线 */
.block-start {
  border-top: 2px solid var(--line-strong);
}

.course {
  margin: 3px;
  padding: 6px 6px;
  border-radius: 8px;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: hidden;
  position: relative;
  z-index: 1;
  /* 用课程色做浅底 + 左侧色条，保证文字始终可读 */
  background: color-mix(in srgb, var(--course-color) 12%, #fff);
  box-shadow: inset 3px 0 0 var(--course-color);
  transition: transform 0.12s, box-shadow 0.12s;
}
.course:hover {
  transform: translateY(-1px);
  box-shadow: inset 3px 0 0 var(--course-color), 0 4px 10px rgba(16, 24, 40, 0.12);
}

.course .name {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.3;
  /* 课程名过长时最多两行，超出省略 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.course .loc {
  font-size: 10px;
  color: var(--text-weak);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 空周提示 */
.empty-tip {
  margin: 10px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-weak);
}

/* 窄屏（手机）：表头只显示"一 二 三"，省出列宽 */
@media (max-width: 640px) {
  .grid {
    grid-template-columns: 42px repeat(7, minmax(84px, 1fr));
    min-width: 640px;
  }
  .day-head .long {
    display: none;
  }
  .day-head .short {
    display: inline;
    font-size: 14px;
  }
  .period .time {
    display: none;
  }
}
</style>
