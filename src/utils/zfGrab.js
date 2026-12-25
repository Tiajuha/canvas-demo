/**
 * 书签脚本（bookmarklet）的执行体
 *
 * 为什么需要它：教务系统有 X-Frame-Options: SAMEORIGIN，登录态是 HttpOnly Cookie，
 * 也没有 CORS 头，所以课表页（GitHub Pages 或本地文件）无论如何都读不到它。
 * 唯一不改安全模型的办法是：在教务系统页面内部执行代码，把课表"搬"出来。
 *
 * 这个函数会被 toString() 后塞进 javascript: 书签，所以：
 *   1. 必须自包含：不能引用外部变量、不能 import
 *   2. 只用 ES5 + 少量 ES6 语法，避免构建压缩后 toString 出错
 *   3. 只读 DOM，不发任何网络请求，不碰账号密码
 */
export function zfGrab() {
  // 只认这种带区间的课程格： (1-2节) / (8-9节)
  var COURSE_RE = /[（(]\s*第?\s*\d{1,2}\s*[-－~～]\s*\d{1,2}\s*节\s*[）)]/

  function txt(el) {
    return (el.innerText || el.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim()
  }

  /** 给表格打分：有星期表头 +1，每个课程格 +2 */
  function scoreTable(table) {
    var score = 0
    var heads = table.querySelectorAll('th, td')
    for (var i = 0; i < heads.length; i += 1) {
      var t = txt(heads[i])
      if (t === '星期一' || t === '周一' || t === '星期一 ') score += 1
      if (COURSE_RE.test(t)) score += 2
    }
    return score
  }

  /**
   * 把表格按"真实网格"还原成文本表格
   * 关键点：教务系统的"上午/下午"格用了 rowspan，直接按 tr.children 数格子会错位，
   * 所以先建立占位矩阵，再按坐标填内容。
   */
  function tableToText(table) {
    var trs = table.querySelectorAll('tr')
    var occupied = {}
    var grid = []
    var maxCol = 0

    for (var r = 0; r < trs.length; r += 1) {
      grid[r] = grid[r] || {}
      var col = 0
      var cells = trs[r].children
      for (var k = 0; k < cells.length; k += 1) {
        var cell = cells[k]
        while (occupied[r + ':' + col]) col += 1
        var cs = cell.colSpan || 1
        var rs = cell.rowSpan || 1
        var value = txt(cell)
        for (var i = 0; i < rs; i += 1) {
          for (var j = 0; j < cs; j += 1) {
            occupied[r + i + ':' + (col + j)] = 1
            if (i > 0 || j > 0) {
              grid[r + i] = grid[r + i] || {}
              if (grid[r + i][col + j] === undefined) grid[r + i][col + j] = ''
            }
          }
        }
        grid[r][col] = value
        if (col + cs - 1 > maxCol) maxCol = col + cs - 1
        col += cs
      }
    }

    var lines = []
    for (var row = 0; row < grid.length; row += 1) {
      var arr = []
      var empty = true
      var isHead = false
      for (var c = 0; c <= maxCol; c += 1) {
        var v = grid[row][c] === undefined ? '' : grid[row][c]
        if (v) empty = false
        // 表头行（星期一/周二…）跳过，输出时统一由脚本补一行表头
        if (/^星期[一二三四五六日天]$/.test(v) || /^周[一二三四五六日天]$/.test(v)) isHead = true
        arr.push(v)
      }
      if (!empty && !isHead) lines.push(arr.join('\t'))
    }
    return lines.join('\n')
  }

  // ---------- 1. 选表格 ----------
  var tables = document.querySelectorAll('table')
  var best = null
  var bestScore = 0
  for (var i = 0; i < tables.length; i += 1) {
    var s = scoreTable(tables[i])
    if (s > bestScore) {
      bestScore = s
      best = tables[i]
    }
  }
  if (!best || bestScore < 2) {
    alert('没找到课表表格。请确认已经登录，并且在「学生课表查询」页面上。')
    return
  }

  // ---------- 2. 拼文本 ----------
  var bodyText = txt(document.body)
  var termMatch = bodyText.match(/(\d{4})\s*-\s*(\d{4})\s*学年第\s*(\d)\s*学期/)
  var head = termMatch ? termMatch[1] + '-' + termMatch[2] + '学年第' + termMatch[3] + '学期' : document.title
  var text = head + '\n时间段\t节次\t星期一\t星期二\t星期三\t星期四\t星期五\t星期六\t星期日\n' + tableToText(best)

  // 调试用：测试时可以读这个变量
  window.__zfGrabResult = text

  // ---------- 3. 弹出可复制的框 ----------
  // 注意：navigator.clipboard.writeText 返回 Promise，失败是异步 reject，
  // 用同步 try/catch 包不住（会误报"已复制"），所以文案要等 Promise 落地再改。
  var old = document.getElementById('zfgrab-mask')
  if (old) old.parentNode.removeChild(old)

  var mask = document.createElement('div')
  mask.id = 'zfgrab-mask'
  mask.setAttribute(
    'style',
    'position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(16,24,40,.5);z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;'
  )

  var box = document.createElement('div')
  box.setAttribute(
    'style',
    'width:100%;max-width:620px;background:#fff;border-radius:14px;padding:18px;box-shadow:0 20px 60px rgba(0,0,0,.3);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;'
  )

  var title = document.createElement('div')
  title.setAttribute('style', 'font-size:16px;font-weight:600;color:#1f2329;margin-bottom:6px;')
  title.textContent = '课表已抓取'

  var tip = document.createElement('div')
  tip.setAttribute('style', 'font-size:12px;color:#8a8f99;line-height:1.7;margin-bottom:10px;')

  function setTip(msg) {
    tip.textContent = msg
  }

  var area = document.createElement('textarea')
  area.setAttribute(
    'style',
    'width:100%;height:200px;font-size:11px;line-height:1.6;padding:8px;border:1px solid #ebedf0;border-radius:8px;resize:vertical;font-family:ui-monospace,Menlo,Consolas,monospace;color:#1f2329;background:#f7f8fa;box-sizing:border-box;outline:none;'
  )
  area.value = text

  var MANUAL = '浏览器不允许自动复制，请点文本框全选后按 Ctrl+C，再回课表页粘贴。'
  setTip('已抓取。正在尝试复制到剪贴板…')

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          setTip('已复制到剪贴板，回到课表页点「导入课表」粘贴即可。')
        },
        function () {
          setTip(MANUAL)
        }
      )
    } else {
      setTip(MANUAL)
    }
  } catch (e) {
    setTip(MANUAL)
  }

  var actions = document.createElement('div')
  actions.setAttribute('style', 'display:flex;gap:8px;margin-top:10px;justify-content:flex-end;')

  function mkBtn(label, primary) {
    var b = document.createElement('button')
    b.textContent = label
    b.setAttribute(
      'style',
      'height:34px;padding:0 16px;border-radius:8px;border:none;cursor:pointer;font-size:13px;' +
        (primary
          ? 'background:#3b82f6;color:#fff;'
          : 'background:#f2f4f7;color:#1f2329;')
    )
    return b
  }

  var copyBtn = mkBtn('全选并复制', true)
  copyBtn.onclick = function () {
    area.focus()
    area.select()
    try {
      document.execCommand('copy')
      copyBtn.textContent = '已复制'
    } catch (e) {
      copyBtn.textContent = '请手动 Ctrl+C'
    }
  }

  var closeBtn = mkBtn('关闭', false)
  closeBtn.onclick = function () {
    mask.parentNode.removeChild(mask)
  }

  actions.appendChild(copyBtn)
  actions.appendChild(closeBtn)
  box.appendChild(title)
  box.appendChild(tip)
  box.appendChild(area)
  box.appendChild(actions)
  mask.appendChild(box)
  mask.onclick = function (e) {
    if (e.target === mask) mask.parentNode.removeChild(mask)
  }
  document.body.appendChild(mask)
  area.focus()
  area.select()
}
