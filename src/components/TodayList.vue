<!--
  今日课程列表
  课表格在手机上不好读，所以单独给"今天"一个纵向列表视图。
  数据由父组件传入，点击同样抛 select 事件，和课表格共用同一个详情弹层。
-->
<script setup>
import { colorOf, describePeriods } from '../composables/useTimetable.js'

defineProps({
  courses: { type: Array, required: true }
})

const emit = defineEmits(['select'])
</script>

<template>
  <section class="today">
    <div class="head">
      <h2>今天的课</h2>
      <span class="count">{{ courses.length }} 节</span>
    </div>

    <p v-if="courses.length === 0" class="empty">今天没有课，可以安排自习或休息。</p>

    <ul v-else class="list">
      <li v-for="course in courses" :key="course.id">
        <button class="row" :style="{ '--c': colorOf(course.name) }" @click="emit('select', course)">
          <span class="bar" />
          <span class="main">
            <span class="name">{{ course.name }}</span>
            <span class="meta">{{ describePeriods(course) }} · {{ course.location }}</span>
          </span>
          <span class="teacher">{{ course.teacher }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.today {
  background: var(--card);
  border-radius: var(--radius);
  padding: 12px 14px 6px;
  box-shadow: var(--shadow);
}

.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 6px;
}
.head h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}
.count {
  font-size: 12px;
  color: var(--text-weak);
}

.empty {
  margin: 4px 0 10px;
  font-size: 13px;
  color: var(--text-weak);
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 0;
  border-top: 1px solid var(--line);
  text-align: left;
}
.list li:first-child .row {
  border-top: none;
}

.bar {
  width: 3px;
  height: 26px;
  border-radius: 2px;
  background: var(--c);
  flex: none;
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.name {
  font-size: 13px;
  font-weight: 500;
}
.meta {
  font-size: 11px;
  color: var(--text-weak);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.teacher {
  font-size: 12px;
  color: var(--text-weak);
  flex: none;
}
</style>
