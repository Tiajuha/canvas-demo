<!--
  课程详情弹层
  纯展示 + 三个动作出口：编辑、删除、关闭。
  删除做二次确认（点第一次变成"确认删除"），避免手滑删掉录好的课。
-->
<script setup>
import { computed, ref } from 'vue'
import { colorOf, describePeriods, describeWeeks } from '../composables/useTimetable.js'

const props = defineProps({
  course: { type: Object, required: true },
  dayLabel: { type: String, default: '' }
})

const emit = defineEmits(['close', 'edit', 'delete'])

const color = computed(() => colorOf(props.course.name))

/** 是否处于"待确认删除"状态 */
const confirming = ref(false)
</script>

<template>
  <div class="mask" @click.self="emit('close')">
    <div class="panel" role="dialog" aria-modal="true">
      <div class="top">
        <span class="dot" :style="{ background: color }" />
        <h3>{{ course.name }}</h3>
        <button class="close" aria-label="关闭" @click="emit('close')">✕</button>
      </div>

      <dl class="info">
        <div>
          <dt>时间</dt>
          <dd>{{ dayLabel }} {{ describePeriods(course) }}</dd>
        </div>
        <div>
          <dt>周次</dt>
          <dd>{{ describeWeeks(course) }}</dd>
        </div>
        <div>
          <dt>地点</dt>
          <dd>{{ course.location || '未填写' }}</dd>
        </div>
        <div>
          <dt>教师</dt>
          <dd>{{ course.teacher || '未填写' }}</dd>
        </div>
        <!-- 从教务系统导入的课程带类型（讲课/上机/实验/实践），示例数据没有则不显示 -->
        <div v-if="course.type">
          <dt>类型</dt>
          <dd>{{ course.type }}</dd>
        </div>
      </dl>

      <!-- 待确认删除时，底部按钮换成一组确认操作 -->
      <div v-if="!confirming" class="foot">
        <button class="btn danger-ghost" @click="confirming = true">删除</button>
        <button class="btn primary" @click="emit('edit')">编辑</button>
      </div>
      <div v-else class="confirm">
        <p>删除「{{ course.name }}」？此操作不可撤销。</p>
        <div class="confirm-actions">
          <button class="btn ghost" @click="confirming = false">取消</button>
          <button class="btn danger" @click="emit('delete')">确认删除</button>
        </div>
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
  z-index: 20;
}

.panel {
  width: 100%;
  max-width: 420px;
  background: var(--card);
  border-radius: 16px 16px 0 0;
  padding: 18px 18px calc(18px + env(safe-area-inset-bottom));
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

.top {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}
.top h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  flex: 1;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
}
.close {
  color: var(--text-weak);
  font-size: 15px;
  padding: 4px;
}

.info {
  margin: 12px 0 4px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.info > div {
  display: flex;
  gap: 12px;
}
dt {
  width: 40px;
  flex: none;
  font-size: 13px;
  color: var(--text-weak);
}
dd {
  margin: 0;
  font-size: 14px;
}

.foot {
  display: flex;
  gap: 10px;
  margin-top: 16px;
}

.btn {
  flex: 1;
  height: 40px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 500;
}
.btn.primary {
  background: var(--primary);
  color: #fff;
}
.btn.ghost {
  background: #f2f4f7;
  color: var(--text);
}
.btn.danger {
  background: #dc2626;
  color: #fff;
}
.btn.danger-ghost {
  background: #fef2f2;
  color: #dc2626;
}

.confirm {
  margin-top: 16px;
  padding: 12px;
  border-radius: 10px;
  background: #fef2f2;
}
.confirm p {
  margin: 0 0 10px;
  font-size: 13px;
  color: #b91c1c;
}
.confirm-actions {
  display: flex;
  gap: 10px;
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
