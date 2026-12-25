<!--
  根组件：只做三件事
  1) 从 useTimetable 取状态和方法
  2) 把状态分发给各子组件，把子组件的事件接起来
  3) 管住"当前选中的课程"和"表单是否打开"这两个 UI 状态
  业务计算一律不写在这里。
-->
<script setup>
import { computed, ref } from 'vue'
import WeekSwitcher from './components/WeekSwitcher.vue'
import TodayList from './components/TodayList.vue'
import TimetableGrid from './components/TimetableGrid.vue'
import CourseDetail from './components/CourseDetail.vue'
import CourseForm from './components/CourseForm.vue'
import ImportDialog from './components/ImportDialog.vue'
import { useTimetable } from './composables/useTimetable.js'

const {
  days,
  periods,
  totalWeeks,
  teachingWeeks,
  weekCourses,
  todayCourses,
  currentWeek,
  todayIndex,
  isCurrentWeek,
  weekRangeText,
  goWeek,
  goThisWeek,
  addCourse,
  updateCourse,
  removeCourse,
  replaceAllCourses
} = useTimetable()

/** 当前点开的课程，null 表示详情关闭 */
const selected = ref(null)

/** 表单状态：null 表示表单关闭；{ mode, initial } 表示打开 */
const editing = ref(null)

/** 导入弹层开关 */
const importOpen = ref(false)

/** 导入确认：全量替换后关闭弹层 */
function handleImport(list) {
  replaceAllCourses(list)
  importOpen.value = false
}

function openDetail(course) {
  selected.value = course
}

function closeDetail() {
  selected.value = null
}

/** 点空白格子：用点中的周几和节次预填表单，省掉两次下拉选择 */
function openCreate(day, period) {
  selected.value = null // 先关详情，避免两个弹层叠在一起
  editing.value = {
    mode: 'create',
    initial: {
      day,
      start: period,
      length: 2,
      startWeek: 1,
      endWeek: teachingWeeks,
      parity: 'all'
    }
  }
}

/** 详情页点"编辑"：把当前课程原样回填到表单 */
function openEdit() {
  if (!selected.value) return
  editing.value = { mode: 'edit', initial: { ...selected.value } }
  selected.value = null
}

function closeForm() {
  editing.value = null
}

/** 表单保存：有 id 就是改，没 id 就是新增 */
function handleSave(payload) {
  if (editing.value?.mode === 'edit' && payload.id) {
    updateCourse(payload.id, payload)
  } else {
    addCourse(payload)
  }
  editing.value = null
}

function handleDelete() {
  if (!selected.value) return
  removeCourse(selected.value.id)
  selected.value = null
}

/** 详情页要显示"周五"，从课程数据的 day 反查中文名 */
const selectedDayLabel = computed(
  () => days.find((day) => day.index === selected.value?.day)?.label ?? ''
)
</script>

<template>
  <div class="app">
    <header class="brand">
      <div>
        <h1>我的课表</h1>
        <p>软件工程 · 每天 {{ periods.length }} 节 · 共 {{ totalWeeks }} 周</p>
      </div>
      <button class="import-btn" @click="importOpen = true">导入课表</button>
    </header>

    <WeekSwitcher
      :week="currentWeek"
      :total="totalWeeks"
      :range-text="weekRangeText"
      :is-current="isCurrentWeek"
      @prev="goWeek(-1)"
      @next="goWeek(1)"
      @today="goThisWeek"
    />

    <!-- 只在看本周时显示"今天的课"；翻到别的周时，今天的课没有意义，容易误读 -->
    <TodayList v-if="isCurrentWeek" :courses="todayCourses" @select="openDetail" />

    <TimetableGrid
      :days="days"
      :periods="periods"
      :courses="weekCourses"
      :today-index="todayIndex"
      :highlight-today="isCurrentWeek"
      @select="openDetail"
      @pick-slot="openCreate"
    />

    <CourseDetail
      v-if="selected"
      :course="selected"
      :day-label="selectedDayLabel"
      @close="closeDetail"
      @edit="openEdit"
      @delete="handleDelete"
    />

    <CourseForm
      v-if="editing"
      :mode="editing.mode"
      :initial="editing.initial"
      @save="handleSave"
      @close="closeForm"
    />

    <ImportDialog v-if="importOpen" @close="importOpen = false" @confirm="handleImport" />
  </div>
</template>

<style scoped>
.app {
  max-width: 960px;
  margin: 0 auto;
  /* 底部留出 iOS 安全区，避免被小白条遮住 */
  padding: 18px 14px calc(24px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.brand h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: -0.2px;
}
.brand p {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-weak);
}

.import-btn {
  flex: none;
  height: 32px;
  padding: 0 12px;
  font-size: 12px;
  border-radius: 8px;
  color: var(--primary);
  background: rgba(59, 130, 246, 0.1);
  white-space: nowrap;
}
</style>
