<!--
  周次切换器
  只做一件事：把"看第几周"这件事变得可点。
  不持有状态，周次由父组件传入、通过事件回传操作意图（受控组件写法）。
-->
<script setup>
defineProps({
  week: { type: Number, required: true },
  total: { type: Number, required: true },
  rangeText: { type: String, default: '' },
  isCurrent: { type: Boolean, default: false }
})

const emit = defineEmits(['prev', 'next', 'today'])
</script>

<template>
  <div class="switcher">
    <button class="arrow" :disabled="week <= 1" aria-label="上一周" @click="emit('prev')">‹</button>

    <div class="center">
      <div class="week">
        第 {{ week }} 周
        <span class="total">/ 共 {{ total }} 周</span>
      </div>
      <div class="range">{{ rangeText }}</div>
    </div>

    <button class="arrow" :disabled="week >= total" aria-label="下一周" @click="emit('next')">›</button>

    <!-- 不在本周时才显示，减少视觉噪音 -->
    <button v-if="!isCurrent" class="today-btn" @click="emit('today')">回到本周</button>
  </div>
</template>

<style scoped>
.switcher {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--card);
  border-radius: var(--radius);
  padding: 10px 12px;
  box-shadow: var(--shadow);
}

.arrow {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: #f2f4f7;
  font-size: 20px;
  line-height: 1;
  color: var(--text);
  transition: background 0.15s;
}
.arrow:hover:not(:disabled) {
  background: #e6e9ee;
}
.arrow:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.center {
  flex: 1;
  text-align: center;
  min-width: 0;
}

.week {
  font-size: 16px;
  font-weight: 600;
}
.total {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-weak);
}

.range {
  font-size: 12px;
  color: var(--text-weak);
  margin-top: 1px;
}

.today-btn {
  font-size: 12px;
  color: var(--primary);
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(59, 130, 246, 0.1);
  white-space: nowrap;
}
</style>
