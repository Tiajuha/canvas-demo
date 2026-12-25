<!--
  新增 / 编辑课程表单
  同一个组件两用：mode='create' 从空白开始（周几和节次由点击的格子预填），
  mode='edit' 用传入的 course 回填。保存时把整份数据抛给父组件，父组件决定是 add 还是 update。
-->
<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { findConflicts, useTimetable } from '../composables/useTimetable.js'

const props = defineProps({
  mode: { type: String, default: 'create' }, // create | edit
  initial: { type: Object, required: true }
})

const emit = defineEmits(['save', 'close'])

const { days, periods, teachingWeeks, courses } = useTimetable()

/** 表单状态：所有字段集中在一个 reactive 对象里，v-model 直接绑 */
const form = reactive({
  id: props.initial.id ?? null,
  name: props.initial.name ?? '',
  teacher: props.initial.teacher ?? '',
  location: props.initial.location ?? '',
  day: props.initial.day ?? 1,
  start: props.initial.start ?? 1,
  length: props.initial.length ?? 2,
  startWeek: props.initial.startWeek ?? 1,
  endWeek: props.initial.endWeek ?? teachingWeeks,
  parity: props.initial.parity ?? 'all'
})

const errorMsg = ref('')

/** 连上节数不能越过当天最后一节 */
const maxLength = computed(() => periods.length - form.start + 1)
watch(
  () => form.start,
  () => {
    if (form.length > maxLength.value) form.length = maxLength.value
  }
)

/**
 * 实时冲突列表：与已有课程在同一周、同一天、节次有重叠
 * 一旦非空就禁止保存 —— 课表里两门课叠在一起，说明数据本身错
 */
const conflicts = computed(() => findConflicts(courses.value, { ...form }))

/** 冲突提示整句在这里拼，避免模板里出现多余空格 */
const conflictTip = computed(() => {
  const list = conflicts.value
  if (!list.length) return ''
  const suffix = list.length > 1 ? `等 ${list.length} 门课` : ''
  return `与「${list[0].name}」${suffix}时间重叠，保存会被拦截`
})

const title = computed(() => (props.mode === 'edit' ? '编辑课程' : '新增课程'))

function submit() {
  if (!form.name.trim()) {
    errorMsg.value = '课程名称不能为空'
    return
  }
  if (form.endWeek < form.startWeek) {
    errorMsg.value = '结束周不能早于起始周'
    return
  }
  // 硬拦截：时段重叠直接不让保存，避免课表出现两层叠在一起的块
  if (conflicts.value.length > 0) {
    const names = conflicts.value.map((c) => c.name).join('、')
    errorMsg.value = `与「${names}」时间重复，无法保存`
    return
  }
  errorMsg.value = ''
  emit('save', {
    ...form,
    name: form.name.trim(),
    teacher: form.teacher.trim(),
    location: form.location.trim()
  })
}
</script>

<template>
  <div class="mask" @click.self="emit('close')">
    <div class="panel" role="dialog" aria-modal="true">
      <div class="head">
        <h3>{{ title }}</h3>
        <button class="close" aria-label="关闭" @click="emit('close')">✕</button>
      </div>

      <div class="body">
        <label class="field full">
          <span>课程名称 *</span>
          <input v-model="form.name" name="courseName" type="text" placeholder="如：数据结构" />
        </label>

        <label class="field">
          <span>教师</span>
          <input v-model="form.teacher" name="teacher" type="text" placeholder="如：张明" />
        </label>

        <label class="field">
          <span>地点</span>
          <input v-model="form.location" name="location" type="text" placeholder="如：信息楼 A302" />
        </label>

        <label class="field">
          <span>星期</span>
          <select v-model.number="form.day" name="day">
            <option v-for="d in days" :key="d.index" :value="d.index">{{ d.label }}</option>
          </select>
        </label>

        <label class="field">
          <span>开始节次</span>
          <select v-model.number="form.start" name="start">
            <option v-for="p in periods" :key="p.index" :value="p.index">
              第 {{ p.index }} 节（{{ p.start }}）
            </option>
          </select>
        </label>

        <label class="field">
          <span>连上节数</span>
          <select v-model.number="form.length" name="length">
            <option v-for="n in maxLength" :key="n" :value="n">{{ n }} 节</option>
          </select>
        </label>

        <label class="field">
          <span>起始周</span>
          <select v-model.number="form.startWeek" name="startWeek">
            <option v-for="w in teachingWeeks" :key="w" :value="w">第 {{ w }} 周</option>
          </select>
        </label>

        <label class="field">
          <span>结束周</span>
          <select v-model.number="form.endWeek" name="endWeek">
            <option v-for="w in teachingWeeks" :key="w" :value="w">第 {{ w }} 周</option>
          </select>
        </label>

        <div class="field full">
          <span>周次类型</span>
          <div class="segmented">
            <button
              v-for="opt in [
                { value: 'all', label: '每周' },
                { value: 'odd', label: '单周' },
                { value: 'even', label: '双周' }
              ]"
              :key="opt.value"
              type="button"
              :class="{ active: form.parity === opt.value }"
              @click="form.parity = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <p v-if="conflictTip" class="warn">{{ conflictTip }}</p>
        <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      </div>

      <div class="foot">
        <button class="btn ghost" @click="emit('close')">取消</button>
        <button class="btn primary" @click="submit">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  background: rgba(16, 24, 40, 0.42);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 30;
}

.panel {
  width: 100%;
  max-width: 460px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: var(--card);
  border-radius: 16px 16px 0 0;
  animation: slide-up 0.2s ease-out;
}

@keyframes slide-up {
  from {
    transform: translateY(16px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

.head {
  display: flex;
  align-items: center;
  padding: 16px 18px 12px;
  border-bottom: 1px solid var(--line);
}
.head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  flex: 1;
}
.close {
  color: var(--text-weak);
  font-size: 15px;
  padding: 4px;
}

.body {
  padding: 14px 18px 6px;
  overflow-y: auto;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.field.full {
  grid-column: 1 / -1;
}
.field > span {
  font-size: 12px;
  color: var(--text-weak);
}

input,
select {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  font-size: 13px;
  font-family: inherit;
  color: var(--text);
  background: #f7f8fa;
  border: 1px solid var(--line);
  border-radius: 8px;
  outline: none;
  transition: border-color 0.15s, background 0.15s;
}
input:focus,
select:focus {
  border-color: var(--primary);
  background: #fff;
}

.segmented {
  display: flex;
  gap: 6px;
}
.segmented button {
  flex: 1;
  height: 34px;
  font-size: 13px;
  border-radius: 8px;
  background: #f7f8fa;
  border: 1px solid var(--line);
  color: var(--text-weak);
}
.segmented button.active {
  background: rgba(59, 130, 246, 0.1);
  border-color: var(--primary);
  color: var(--primary);
  font-weight: 500;
}

.warn,
.error {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 8px;
}
.warn {
  color: #b45309;
  background: #fffbeb;
}
.error {
  color: #b91c1c;
  background: #fef2f2;
}

.foot {
  display: flex;
  gap: 10px;
  padding: 12px 18px calc(16px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
}

.btn {
  flex: 1;
  height: 40px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
}
.btn.ghost {
  background: #f2f4f7;
  color: var(--text);
}
.btn.primary {
  background: var(--primary);
  color: #fff;
}

@media (min-width: 520px) {
  .mask {
    align-items: center;
    padding: 20px;
  }
  .panel {
    border-radius: 16px;
  }
}
</style>
