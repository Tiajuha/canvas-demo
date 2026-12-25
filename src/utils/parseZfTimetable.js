/**
 * 正方教务系统（jwglxt，V-9.x）课表文本解析器
 *
 * 输入：在"学生课表查询"页面 Ctrl+A / Ctrl+C 得到的原始文本
 * 输出：{ term, courses, warnings, unknown }
 *
 * 解析思路（不依赖固定列宽，靠结构特征）：
 *   1. 整段文本按行切，逐行判断是不是"节次行"：第一格（或第二格，若前面有上午/下午/晚上）是纯数字
 *   2. 节次行剩下的 7 格按顺序对应周一到周日
 *   3. 每个非空格子用正则拆成：课程名、类型符号、节次区间、周次、地点、教师
 * 这样无论复制出来是制表符分隔、竖线分隔还是空格，只要列还在，就能对齐。
 */
import { PERIODS, TOTAL_WEEKS } from '../data/sampleData.js'

/** 表格最左边的时间段列，出现时要跳过一格 */
const BLOCK_LABELS = ['上午', '下午', '晚上', '中午', '早间']

/** 课程类型符号 → 中文（图例：♦讲课 ※实践 ▲上机 ★实验，实际页面上常见 ☆） */
const TYPE_MAP = {
  '♦': '讲课',
  '☆': '讲课',
  '※': '实践',
  '▲': '上机',
  '★': '实验',
  '◇': '讲课',
  '◆': '实验'
}

/**
 * 把一行切成单元格
 * 必须按"单个"分隔符切：用 /\t+/ 会把 6\t\t\t课程 里的空列吞掉，
 * 导致后面的课整体左移、星期算错。竖线同理。
 */
function splitCells(line) {
  return line.split(/[\t|｜]/).map((s) => s.trim())
}

/**
 * 解析周次片段，如 "1-17周"、"1-16周(单)"、"1,3,5周"
 * 返回消费掉的字符数，方便把后面的地点教师切出来
 */
function parseWeeks(text) {
  const m = text.match(/^([\d,\-－，]+)\s*周\s*(?:[（(]\s*(单|双)\s*[）)])?/)
  if (!m) return null

  const raw = m[1].replace(/，/g, ',').replace(/－/g, '-')
  const warnings = []
  let startWeek
  let endWeek
  let parity = m[2] === '单' ? 'odd' : m[2] === '双' ? 'even' : 'all'

  if (raw.includes(',')) {
    // 离散周次，如 "1,3,5,7周"：只能压成区间，超出数据模型表达能力时给警告
    const list = raw
      .split(',')
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => a - b)
    if (!list.length) return null
    startWeek = list[0]
    endWeek = list[list.length - 1]
    const allOdd = list.every((n) => n % 2 === 1)
    const allEven = list.every((n) => n % 2 === 0)
    const isContinuousOdd = allOdd && list.length === Math.ceil((endWeek - startWeek + 1) / 2)
    const isContinuousEven = allEven && list.length === Math.ceil((endWeek - startWeek + 1) / 2)
    if (isContinuousOdd) parity = 'odd'
    else if (isContinuousEven) parity = 'even'
    else warnings.push(`周次「${raw}周」不连续，已按 ${startWeek}-${endWeek} 周处理，请手动核对`)
  } else if (raw.includes('-')) {
    const [a, b] = raw.split('-').map(Number)
    startWeek = a
    endWeek = b
  } else {
    startWeek = Number(raw)
    endWeek = Number(raw)
  }

  return { startWeek, endWeek, parity, consumed: m[0].length, warnings }
}

/**
 * 解析一个课程格子
 * 典型内容：人机交互设计☆ (1-2节)1-17周 求真楼0101 赵全钢
 */
function parseCourseCell(cell) {
  // 名字、可选类型符号、可选括号、可选"第"、起始节、可选"-结束节"、"节"、剩余内容
  const m = cell.match(
    /^(.+?)\s*([♦☆※▲★◇◆])?\s*[（(]?\s*第?\s*(\d{1,2})\s*(?:[-－~～]\s*(\d{1,2}))?\s*节\s*[）)]?\s*(.*)$/
  )
  if (!m) return null

  const name = m[1].trim()
  const symbol = m[2] || ''
  const start = Number(m[3])
  const end = m[4] ? Number(m[4]) : start
  const rest = (m[5] || '').trim()

  const weeks = parseWeeks(rest)
  if (!weeks || !name) return null

  const after = rest.slice(weeks.consumed).trim()
  const tokens = after ? after.split(/\s+/) : []
  let location = ''
  let teacher = ''

  if (tokens.length >= 2) {
    const last = tokens[tokens.length - 1]
    // 教师名一般是 2-4 个纯汉字；地名常带数字（求真楼0101）或超过 4 字
    if (/^[\u4e00-\u9fa5·]{2,4}$/.test(last)) {
      teacher = last
      location = tokens.slice(0, -1).join(' ')
    } else {
      location = tokens.join(' ')
    }
  } else if (tokens.length === 1) {
    location = tokens[0]
  }

  return {
    name,
    type: TYPE_MAP[symbol] || '',
    start,
    length: Math.max(end - start + 1, 1),
    startWeek: weeks.startWeek,
    endWeek: weeks.endWeek,
    parity: weeks.parity,
    location,
    teacher,
    warnings: weeks.warnings,
    raw: cell
  }
}

/**
 * 主入口
 * @param {string} raw 教务系统课表页面复制出来的整段文本
 */
export function parseZfTimetable(raw) {
  const result = { term: '', courses: [], warnings: [], unknown: [] }
  const text = String(raw || '')
  if (!text.trim()) {
    result.warnings.push('没有收到任何文本')
    return result
  }

  // 学年学期：形如 "2026-2027学年第2学期"
  const termMatch = text.match(/(\d{4})\s*-\s*(\d{4})\s*学年第\s*(\d)\s*学期/)
  if (termMatch) result.term = `${termMatch[1]}-${termMatch[2]}学年第${termMatch[3]}学期`

  const lines = text.replace(/\r/g, '').replace(/\u3000/g, ' ').split('\n')
  let seq = 0

  lines.forEach((rawLine, lineIndex) => {
    const line = rawLine.trim()
    if (!line) return

    const cells = splitCells(line)
    if (cells.length < 2) return

    // 最左格是"上午/下午/晚上"时整体右移一格；
    // 书签脚本抓出来的行里，rowspan 之后的那些行首格是空的（如 "\t2\t..."），也要右移一格
    let offset = 0
    if (BLOCK_LABELS.includes(cells[0])) offset = 1
    else if (cells[0] === '' && /^\d{1,2}$/.test(cells[1] || '')) offset = 1

    const periodCell = cells[offset]
    if (!/^\d{1,2}$/.test(periodCell)) return

    const rowPeriod = Number(periodCell)
    if (!rowPeriod || rowPeriod > 20) return

    // 节次格右边最多 7 格 = 周一到周日
    const dayCells = cells.slice(offset + 1, offset + 8)
    dayCells.forEach((cell, idx) => {
      if (!cell) return
      const day = idx + 1
      const parsed = parseCourseCell(cell)
      if (!parsed) {
        result.unknown.push({ line: lineIndex + 1, day, text: cell })
        return
      }

      // 校验：课程块画在起始节次那一行，与括号里的区间不一致说明表结构变了
      if (parsed.start !== rowPeriod) {
        result.warnings.push(
          `「${parsed.name}」写在第 ${rowPeriod} 行，但标注为第 ${parsed.start} 节开始，已按标注处理`
        )
      }
      if (parsed.start + parsed.length - 1 > PERIODS.length) {
        result.warnings.push(
          `「${parsed.name}」占第 ${parsed.start}-${parsed.start + parsed.length - 1} 节，超出当前 ${PERIODS.length} 节排版，已跳过`
        )
        return
      }
      if (parsed.endWeek > TOTAL_WEEKS) {
        result.warnings.push(`「${parsed.name}」结束周 ${parsed.endWeek} 超出学期 ${TOTAL_WEEKS} 周，已截断`)
      }
      parsed.warnings.forEach((w) => result.warnings.push(`「${parsed.name}」${w}`))

      seq += 1
      result.courses.push({
        id: `imp-${Date.now().toString(36)}-${seq}`,
        name: parsed.name,
        type: parsed.type,
        teacher: parsed.teacher,
        location: parsed.location,
        day,
        start: parsed.start,
        length: parsed.length,
        startWeek: parsed.startWeek,
        endWeek: Math.min(parsed.endWeek, TOTAL_WEEKS),
        parity: parsed.parity,
        source: parsed.raw
      })
    })
  })

  if (!result.courses.length && !result.unknown.length) {
    result.warnings.push('没有识别到课程，请确认复制的是课表表格区域')
  }

  // 导入前自查：同一份数据里自己跟自己冲突，多半是列错位
  for (let i = 0; i < result.courses.length; i += 1) {
    for (let j = i + 1; j < result.courses.length; j += 1) {
      const a = result.courses[i]
      const b = result.courses[j]
      const sameDay = a.day === b.day
      const overlap = a.start < b.start + b.length && b.start < a.start + a.length
      const weeksOverlap = a.startWeek <= b.endWeek && b.startWeek <= a.endWeek
      const parityOk = a.parity === 'all' || b.parity === 'all' || a.parity === b.parity
      if (sameDay && overlap && weeksOverlap && parityOk) {
        result.warnings.push(`「${a.name}」与「${b.name}」解析后时段重叠，请核对是否列错位`)
      }
    }
  }

  return result
}
