/**
 * 解析器回归测试（无需测试框架，直接 node 跑）
 *
 * 说明：项目没装 vitest，而解析器是纯函数，用 node 自带能力就够。
 * 这里用正则把 ESM 模块降级成一段函数体，避免为两行 import 引入打包器。
 *
 * 用法：npm run test:parser
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const dataSrc = fs
  .readFileSync(path.join(root, 'src/data/sampleData.js'), 'utf8')
  .replace(/^export /gm, '')
const parserSrc = fs
  .readFileSync(path.join(root, 'src/utils/parseZfTimetable.js'), 'utf8')
  .replace(/^import .*$/gm, '')
  .replace(/^export /gm, '')

const { parseZfTimetable } = new Function(
  dataSrc + '\n' + parserSrc + '\nreturn { parseZfTimetable };'
)()

let failed = 0
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  if (!ok) failed += 1
  console.log(`${ok ? '  ok  ' : '  FAIL'} ${name}`)
  if (!ok) {
    console.log('        期望:', JSON.stringify(expected))
    console.log('        实际:', JSON.stringify(actual))
  }
}

// ---------- 1. 书签脚本 zfGrab.js 的真实输出（rowspan 已展开成空首列） ----------
const fromBookmarklet = `2026-2027学年第2学期
时间段\t节次\t星期一\t星期二\t星期三\t星期四\t星期五\t星期六\t星期日
上午\t1\t人机交互设计☆ (1-2节)1-17周 求真楼0101 赵全钢\t\t\t\t\t\t
\t2\t\t\t\t\t\t\t
\t3\t\t\t\t\t\t\t
\t4\t\t\t\t\t\t\t
\t5\t\t\t\t\t\t\t
下午\t6\t\t\t\t\t\t\t
\t7\t\t\t\t\t\t\t
\t8\t公共体育4☆ (8-9节)1-17周 操场1区 王宏\t\t人机交互设计▲ (8-9节)1-17周 明理楼0415 赵全钢\t\t\t\t
\t9\t\t\t\t\t\t\t
晚上\t10\t\t\t\t\t\t\t
\t11\t\t\t\t\t\t\t
\t12\t\t\t\t\t\t\t
\t13\t\t\t\t\t\t\t`

const r1 = parseZfTimetable(fromBookmarklet)
console.log('\n[1] 书签抓取文本')
check('学期', r1.term, '2026-2027学年第2学期')
check('课程数', r1.courses.length, 3)
check(
  '三门课的关键字段',
  r1.courses.map((c) => [c.name, c.type, c.day, c.start, c.length, `${c.startWeek}-${c.endWeek}`, c.location, c.teacher]),
  [
    ['人机交互设计', '讲课', 1, 1, 2, '1-17', '求真楼0101', '赵全钢'],
    ['公共体育4', '讲课', 1, 8, 2, '1-17', '操场1区', '王宏'],
    ['人机交互设计', '上机', 3, 8, 2, '1-17', '明理楼0415', '赵全钢']
  ]
)
check('警告数', r1.warnings.length, 0)
check('未识别格数', r1.unknown.length, 0)

// ---------- 2. 空首列的行不能整行被跳过（课程起于第 3 节） ----------
const emptyFirstCell = `2026-2027学年第1学期
上午\t1\t\t数据结构★ (1-2节)1-16周 明理楼0301 李四\t\t\t\t\t
\t2\t\t\t\t\t\t\t
\t3\t操作系统☆ (3-4节)1-16周(单) 求真楼0202 王五\t\t\t\t\t\t
\t4\t\t\t\t\t\t\t`

const r2 = parseZfTimetable(emptyFirstCell)
console.log('\n[2] rowspan 之后的空首列')
check('课程数', r2.courses.length, 2)
check(
  '第 3 节那门课没丢',
  r2.courses.map((c) => [c.name, c.day, c.start, c.parity]),
  [
    ['数据结构', 2, 1, 'all'],
    ['操作系统', 1, 3, 'odd']
  ]
)

// ---------- 3. 用户最初提供的原始样本 ----------
const handPasted = `2026-2027学年第2学期 张三的课表 　学号：20240001
时间段 | 节次 | 星期一 | 星期二 | 星期三 | 星期四 | 星期五 | 星期六 | 星期日
上午 | 1 | 人机交互设计☆ (1-2节)1-17周 求真楼0101 赵全钢 | | | | | |
2 | | | | | |
3 | | | | | |
4 | | | | | |
5 | | | | | |
下午 | 6 | | | | | | |
7 | | | | | | |
8 | 公共体育4☆ (8-9节)1-17周 操场1区 王宏 | | 人机交互设计▲ (8-9节)1-17周 明理楼0415 赵全钢 | | | |
9 | | | | |
晚上 | 10 | | | | | | |
11 | | | | | | |
12 | | | | | | |
13 | | | | | | |`

const r3 = parseZfTimetable(handPasted)
console.log('\n[3] 手动 Ctrl+A 复制的竖线文本')
check('课程数', r3.courses.length, 3)
check(
  '课程位置',
  r3.courses.map((c) => [c.name, c.day, c.start]),
  [
    ['人机交互设计', 1, 1],
    ['公共体育4', 1, 8],
    ['人机交互设计', 3, 8]
  ]
)

// ---------- 4. 异常输入 ----------
console.log('\n[4] 异常输入')
check('空文本给出警告', parseZfTimetable('').warnings.length > 0, true)
const overflow = parseZfTimetable('上午 | 1 | 课程A☆ (14-15节)1-17周 某楼 某某 | | | | | |')
check('超出 13 节的课被跳过', overflow.courses.length, 0)
check('并且有警告', overflow.warnings.some((w) => w.includes('超出')), true)

console.log(failed ? `\n${failed} 项失败` : '\n全部通过')
process.exit(failed ? 1 : 0)
