<!--
  从正方教务系统导入课表
  流程刻意分成"解析 → 预览 → 确认替换"三步：
  解析结果全部先摊开给人看，确认无误才写库，避免一键把课表冲掉。
-->
<script setup>
import { computed, ref } from 'vue'
import { parseZfTimetable } from '../utils/parseZfTimetable.js'
import { ZF_BOOKMARKLET_CODE, ZF_BOOKMARKLET_HREF } from '../utils/bookmarklet.js'
import { describePeriods, describeWeeks, useTimetable } from '../composables/useTimetable.js'

const emit = defineEmits(['close', 'confirm'])

const { days, totalWeeks } = useTimetable()

const raw = ref('')
/** 解析结果，null 表示还没点过"解析" */
const parsed = ref(null)
const bookmarkletHref = ZF_BOOKMARKLET_HREF
const scriptCopied = ref(false)
const hint = ref('')

/**
 * 书签按钮在本页被点到时，不能真的执行脚本（那会在课表页里瞎跑找表）
 * 只能提示用户该怎么用
 */
function onBookmarkClick(event) {
  event.preventDefault()
  hint.value = '这个按钮要拖到书签栏，然后在教务系统页面点它，不要在本页点。'
}

async function copyScript() {
  try {
    await navigator.clipboard.writeText(ZF_BOOKMARKLET_CODE)
    scriptCopied.value = true
    hint.value = '脚本已复制。到书签管理器新建一个书签，名称随意，网址粘贴这段代码。'
  } catch (e) {
    hint.value = '浏览器拒绝写入剪贴板，请手动拖左侧按钮到书签栏。'
  }
  setTimeout(() => {
    scriptCopied.value = false
  }, 2000)
}

const canConfirm = computed(() => Boolean(parsed.value && parsed.value.courses.length))

function doParse() {
  parsed.value = parseZfTimetable(raw.value)
}

function reset() {
  raw.value = ''
  parsed.value = null
}

function confirmImport() {
  if (!canConfirm.value) return
  emit('confirm', parsed.value.courses)
}

function dayLabel(index) {
  return days.find((d) => d.index === index)?.label ?? ''
}
</script>

<template>
  <div class="mask" @click.self="emit('close')">
    <div class="panel" role="dialog" aria-modal="true">
      <div class="head">
        <h3>从教务系统导入</h3>
        <button class="close" aria-label="关闭" @click="emit('close')">✕</button>
      </div>

      <div class="body">
        <!-- 方式一：书签抓取。教务系统有 X-Frame-Options 和 HttpOnly 会话，
             本站无法跨域读取，所以把代码放进去在对方页面里执行，只读 DOM -->
        <section class="grab">
          <div class="grab-head">
            <span class="badge">推荐</span>
            <b>一键抓取：拖一个书签，在教务系统页面点它</b>
          </div>
          <ol class="steps">
            <li>按 <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>B</kbd> 显示书签栏，把右边蓝色按钮<b>拖进去</b></li>
            <li>登录教务系统，打开「学生课表查询」，等表格出来</li>
            <li>点书签栏里那个书签，页面弹出抓好的文本（文本框已全选，按 <kbd>Ctrl</kbd>+<kbd>C</kbd> 或点「全选并复制」）</li>
            <li>回到这里粘到下面文本框，点「解析」</li>
          </ol>
          <div class="grab-row">
            <a class="grab-link" :href="bookmarkletHref" @click="onBookmarkClick">抓取课表</a>
            <button class="btn ghost small" @click="copyScript">
              {{ scriptCopied ? '已复制' : '复制脚本' }}
            </button>
            <span class="grab-note">拖不动就用「复制脚本」手动建书签</span>
          </div>
          <p v-if="hint" class="grab-hint">{{ hint }}</p>
        </section>

        <div class="or">方式二：手动复制</div>

        <ol class="steps">
          <li>教务系统打开「学生课表查询」，等表格完全加载</li>
          <li>在页面上按 <kbd>Ctrl</kbd> + <kbd>A</kbd> 全选，<kbd>Ctrl</kbd> + <kbd>C</kbd> 复制</li>
          <li>粘贴到下面文本框，点「解析」核对预览，再点「替换全部」</li>
        </ol>

        <textarea
          v-model="raw"
          name="rawText"
          rows="7"
          spellcheck="false"
          placeholder="把课表页面复制的内容粘贴到这里（包含表头和多天课程）"
        />

        <div class="tools">
          <button class="btn ghost small" @click="doParse">解析</button>
          <button class="btn ghost small" @click="reset">清空</button>
          <span v-if="parsed" class="stat">
            识别 <b>{{ parsed.courses.length }}</b> 门课
            <template v-if="parsed.term">· {{ parsed.term }}</template>
          </span>
        </div>

        <!-- 提醒：解析能识别但数据模型表达不了的，全部列出来让人自己判断 -->
        <ul v-if="parsed && parsed.warnings.length" class="warn-list">
          <li v-for="(w, i) in parsed.warnings" :key="i">{{ w }}</li>
        </ul>

        <div v-if="parsed && parsed.courses.length" class="preview">
          <table>
            <thead>
              <tr>
                <th>星期</th>
                <th>节次</th>
                <th>课程</th>
                <th>周次</th>
                <th>地点</th>
                <th>教师</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in parsed.courses" :key="c.id">
                <td>{{ dayLabel(c.day) }}</td>
                <td>{{ describePeriods(c) }}</td>
                <td>
                  {{ c.name }}
                  <span v-if="c.type && c.type !== '讲课'" class="tag">{{ c.type }}</span>
                </td>
                <td>{{ describeWeeks(c) }}</td>
                <td>{{ c.location }}</td>
                <td>{{ c.teacher || '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p class="note">
          导入是<b>全量替换</b>：现有课表会被清空。另请确认
          <code>src/data/sampleData.js</code> 里的 <code>SEMESTER_START</code>
          与教务系统的第 1 周周一对得上，否则周次会整体偏移（当前学期共 {{ totalWeeks }} 周）。
        </p>
      </div>

      <div class="foot">
        <button class="btn ghost" @click="emit('close')">取消</button>
        <button class="btn primary" :disabled="!canConfirm" @click="confirmImport">
          {{ canConfirm ? `替换全部 ${parsed.courses.length} 门课` : '请先解析' }}
        </button>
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
  z-index: 40;
}

.panel {
  width: 100%;
  max-width: 720px;
  max-height: 92vh;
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
  padding: 14px 18px 8px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.steps {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: var(--text-weak);
  line-height: 1.9;
}

.grab {
  padding: 12px;
  border: 1px solid #dbe6fb;
  background: #f5f9ff;
  border-radius: 12px;
}

.grab-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text);
  margin-bottom: 8px;
}
.badge {
  flex: none;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--primary);
  color: #fff;
  font-size: 10px;
  line-height: 1.6;
}

.grab-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  flex-wrap: wrap;
}

/* 可拖拽的书签按钮，样式做得像个书签才不会让人误以为是普通按钮 */
.grab-link {
  flex: none;
  display: inline-flex;
  align-items: center;
  height: 30px;
  padding: 0 14px;
  border-radius: 8px;
  background: var(--primary);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  text-decoration: none;
  cursor: grab;
  user-select: none;
}
.grab-link:active {
  cursor: grabbing;
}

.grab-note {
  font-size: 11px;
  color: var(--text-weak);
}

.grab-hint {
  margin: 8px 0 0;
  font-size: 11px;
  color: #b45309;
  line-height: 1.6;
}

.or {
  position: relative;
  text-align: center;
  font-size: 11px;
  color: var(--text-weak);
}
.or::before,
.or::after {
  content: '';
  position: absolute;
  top: 50%;
  width: calc(50% - 52px);
  height: 1px;
  background: var(--line);
}
.or::before {
  left: 0;
}
.or::after {
  right: 0;
}

kbd {
  font-family: inherit;
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 4px;
  background: #f2f4f7;
  border: 1px solid var(--line);
}

textarea {
  width: 100%;
  padding: 10px;
  font-size: 12px;
  line-height: 1.6;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--text);
  background: #f7f8fa;
  border: 1px solid var(--line);
  border-radius: 10px;
  resize: vertical;
  outline: none;
}
textarea:focus {
  border-color: var(--primary);
  background: #fff;
}

.tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stat {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-weak);
}
.stat b {
  color: var(--text);
  font-size: 14px;
}

.warn-list {
  margin: 0;
  padding: 8px 12px 8px 28px;
  background: #fffbeb;
  border-radius: 10px;
  font-size: 12px;
  color: #b45309;
  line-height: 1.8;
  max-height: 120px;
  overflow-y: auto;
}

.preview {
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: auto;
  max-height: 260px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
th,
td {
  padding: 6px 8px;
  text-align: left;
  white-space: nowrap;
  border-bottom: 1px solid var(--line);
}
th {
  position: sticky;
  top: 0;
  background: #f7f8fa;
  color: var(--text-weak);
  font-weight: 500;
}
tbody tr:last-child td {
  border-bottom: none;
}

.tag {
  display: inline-block;
  margin-left: 4px;
  padding: 0 5px;
  font-size: 10px;
  border-radius: 4px;
  background: rgba(59, 130, 246, 0.12);
  color: var(--primary);
}

.note {
  margin: 0 0 4px;
  font-size: 11px;
  color: var(--text-weak);
  line-height: 1.7;
}
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  padding: 0 3px;
  border-radius: 3px;
  background: #f2f4f7;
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
.btn.small {
  flex: none;
  height: 30px;
  padding: 0 14px;
  font-size: 12px;
}
.btn.ghost {
  background: #f2f4f7;
  color: var(--text);
}
.btn.primary {
  background: var(--primary);
  color: #fff;
}
.btn.primary:disabled {
  background: #c7d8f5;
  cursor: not-allowed;
}

@media (min-width: 560px) {
  .mask {
    align-items: center;
    padding: 20px;
  }
  .panel {
    border-radius: 16px;
  }
}
</style>
