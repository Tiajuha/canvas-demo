# 我的课表 · 简易课表 H5

一个只用 Vue 3 + Vite 做的课表页面：**周次切换 + 七日课格 + 今日课程 + 课程详情**。
数据先内置示例，存在浏览器 localStorage，不需要后端和登录。

## 快速开始

```bash
npm install            # 装依赖（只需一次）
npm run dev            # 开发模式，http://localhost:5173
npm run build          # 常规构建，产物在 dist/
npm run build:single   # 单文件构建，产物在 dist-single/index.html
npm run preview        # 本地预览 dist/，默认 http://localhost:4173
```

环境要求：Node.js **20.19+ 或 22.12+**（Vite 8 的硬性要求），本项目在 Node 22.24 上验证通过。

## 两种构建产物（这一节很关键）

| 产物 | 命令 | 体积 | 怎么打开 |
|---|---|---|---|
| `dist/` | `npm run build` | HTML + JS + CSS 三个文件 | **必须走 http**：`npm run preview`，或丢到任意静态服务器。双击会白屏 |
| `dist-single/index.html` | `npm run build:single` | 单个 HTML，83 KB（gzip 32 KB） | **双击即开**，也可以直接发给别人 |

为什么 `dist/` 双击白屏：Vite 产物是 `<script type="module">` 加带 `crossorigin` 的样式外链，而 `file://`
的源是 `null`，浏览器按 CORS 规则拒绝加载，控制台会报
`Access to script at 'file:///…' from origin 'null' has been blocked by CORS policy`。
`build:single` 用 `vite-plugin-singlefile` 把 JS、CSS 全部内联进一个 HTML，就不再触发跨源限制。

## 发布到 GitHub Pages

前提：仓库必须是 **public**（免费账号的 Pages 只对公开仓库开放），且默认分支叫 `main`。

1. 在 GitHub 新建空仓库，不要在网页上勾选初始化 README
2. 本地把项目推上去：

   ```bash
   git init
   git add .
   git commit -m "init: 课表 H5"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```

3. 打开仓库 **Settings → Pages**，把 **Source** 从 "Deploy from a branch" 改成 **GitHub Actions**
4. 回到 **Actions** 标签，看到 "Deploy to GitHub Pages" 这条工作流跑完变绿
5. 访问 `https://<你的用户名>.github.io/<仓库名>/`

工作流在 `.github/workflows/deploy.yml`，只要往 `main` 推代码就自动重新构建部署，不用手动 build。

**`base` 是这条链路上唯一的坑。** 这里的 `vite.config.js` 已经从 `GITHUB_REPOSITORY`
自动推导：项目页得到 `/<仓库名>/`，用户页（仓库名叫 `<用户名>.github.io`）得到 `/`，本地构建仍是 `./`。
三种情况都实测过：

| 场景 | `src` 引用 | 结果 |
|---|---|---|
| 本地 `npm run build` | `./assets/index-*.js` | 正常 |
| `GITHUB_REPOSITORY=someuser/timetable-h5` | `/timetable-h5/assets/index-*.js` | 正常 |
| `GITHUB_REPOSITORY=someuser/someuser.github.io` | `/assets/index-*.js` | 正常 |

如果页面打开是白屏、控制台报 `404 (Not Found)` 找不到 assets，99% 是 `base` 没匹配上仓库名。

工作流里各个 action 用的是当前最新主版本：`checkout@v7`、`setup-node@v7`、
`configure-pages@v6`、`upload-pages-artifact@v5`、`deploy-pages@v5`。
换成旧版本（v3/v4）会因 GitHub 跑步机不再提供 Node 20 而报废弃错误。

## 从教务系统导入（正方 jwglxt V-9.x）

### 为什么要绕一下：跨域读不到

"输入教务系统网址 → 在本站跳转登录 → 自动导入"这条路在纯前端不成立，实测证据：

| 检查 | 实测结果 | 后果 |
|---|---|---|
| 响应头 | `x-frame-options: SAMEORIGIN` | 本站不能用 iframe 嵌教务系统 |
| 未登录访问课表页 | `302 → /jwglxt/xtgl/login_slogin.html` | 数据需要登录会话 |
| 会话 Cookie | `JSESSIONID=...; HttpOnly` | 第三方页面读不到，也无法代带 |
| CORS | 无 `Access-Control-Allow-Origin` | 跨域 `fetch()` 被浏览器拦 |
| 裸请求 | `403`，带浏览器 UA 才 `200` | 站前有 WAF |

所以代码只能**在教务系统页面内部**执行——这就是书签脚本（bookmarklet）的做法：
它只读 DOM、不发网络请求、不接触账号密码，因此不改变任何安全模型。

### 方式一：一键书签（推荐）

1. 打开「导入课表」，按 `Ctrl+Shift+B` 显示书签栏，把弹层里蓝色「抓取课表」按钮**拖进书签栏**
   （拖不动就点「复制脚本」，在书签管理器里新建书签、把代码粘到"网址"栏）
2. 登录教务系统，打开「学生课表查询」，等表格渲染完
3. 点书签栏里的书签 → 页面弹出已抓好的文本，文本框自动全选，按 `Ctrl+C` 或点「全选并复制」
   （正方是 `http:` 页面，属于非安全上下文，`navigator.clipboard` 不可用，所以走 `execCommand` 兜底，不会"静默假装已复制"）
4. 回本站「导入课表」粘进文本框 → 「解析」→ 核对预览 → 「替换全部 N 门课」

脚本源码在 `src/utils/zfGrab.js`，经 `src/utils/bookmarklet.js` 用 `toString()` 拼成
`javascript:` 链接——书签里跑的就是仓库里这份代码，不存在两份实现漂移。

它做了两件容易出错的事：

- **按网格还原而非按行数格子**：正方用 `rowspan` 合并"上午/下午/晚上"列，
  直接数 `tr.children` 会整体左移，所以先建占位矩阵再按坐标取值
- **自动跳过表头行**，抓完补一行标准表头，保证 7 天严格对齐

### 方式二：手动复制

1. 教务系统打开「学生课表查询」，等表格完全加载
2. 在页面上 `Ctrl+A` 全选、`Ctrl+C` 复制
3. 点右上角「导入课表」→ 粘贴 → 「解析」→ 核对预览表 → 「替换全部 N 门课」

导入是**全量替换**，不做增量合并（增量合并在课表场景极易产生重复和残留）。
解析器在 `src/utils/parseZfTimetable.js`，不依赖固定列宽，靠结构特征识别：

- 逐行找"节次行"：第一格（或第二格，若前面有 上午/下午/晚上，或首格为空）是纯数字
- 节次行右边最多 7 格，按顺序对应周一到周日
- 每个课程格拆成 `课程名 + 类型符号 + (节次区间) + 周次 + 地点 + 教师`

**支持的写法**（已用真实样本和构造样本验证）：

| 字段 | 支持的写法 |
|---|---|
| 节次 | `(1-2节)`、`(8-9节)`、`第1-2节`、`(3节)` 单节 |
| 周次 | `1-17周`、`1-16周(单)`、`1-16周（双）`、`3-15周` |
| 类型符号 | `♦ ☆` 讲课、`※` 实践、`▲` 上机、`★` 实验 |
| 单元格分隔 | 制表符、`|`、全角 `｜` |

**解析时会主动提醒的异常**：课程块画错行（与括号里节次不一致）、超出 13 节、结束周超出学期、周次不连续（如 `1,3,5周` 被压成 1-5 区间）、解析结果自身时段重叠（多半是列错位）。

## 验收清单

| 检查项 | 预期 | 实测 |
|---|---|---|
| 首屏周次 | 第 16 周（2026-12-25 所在周） | 第 16 周，12月21日 - 12月27日 |
| 第 16 周课程数 | 13（12 门每周课 + 1 门双周实验） | 13 |
| 第 15 周课程数 | 14（单周多出"编程实践""马克思主义基本原理"） | 14 |
| 第 17 周 | 0 门课，显示空周提示 | 0 门 + "这一周没有课程安排" |
| 今日课程列表 | 仅在看本周时显示 | 第 16 周显示 2 节，第 15/17 周隐藏 |
| 课程详情 | 点课程块弹出，含时间/周次/地点/教师 | 正常，弹层不透明 |
| 控制台报错 | 0 条 | 0 条（`file://` 与 `http://` 下均无） |
| 点空白格新增 | 表单预填周几/节次，保存后入格并落盘 | 周三第7节 → 保存 → 14 个课程块，localStorage 16 条 |
| 编辑回填 | 表单带出原课程字段，改名后格内同步 | 编译原理 → 编译原理（改），块数不变 |
| 刷新后数据 | 刚录的课还在 | 14 个块、"编译原理（改）"仍在 |
| 删除 | 二次确认后才删 | 提示"删除「编译原理（改）」？此操作不可撤销"，确认后回到 13 块 / 15 条 |
| 冲突拦截 | 时段重叠时禁止保存 | 填好名称点保存 → "与「马克思主义基本原理、大学物理」时间重复，无法保存"，弹层不关、块数不变 |
| 非重叠时段 | 照常保存 | 周四第 9 节录"晚课测试" → 13 → 14 块 |
| 空名称校验 | 阻止保存并提示 | "课程名称不能为空" |

## 目录结构

```
timetable-h5/
├── index.html                  页面骨架，Vite 的唯一入口 HTML
├── vite.config.js              构建配置：Vue 插件、单文件模式、base 自动推导、端口
├── package.json                依赖与 npm 脚本
├── .github/workflows/deploy.yml  推送 main 自动构建并发布到 GitHub Pages
├── docs/                       运行效果截图
├── dist/                       常规构建产物（需 http 打开）
├── dist-single/                单文件构建产物（可双击打开）
└── src/
    ├── main.js                 应用入口：createApp().mount('#app')
    ├── App.vue                 根组件：取状态、分发数据、接子组件事件
    ├── styles/global.css       全局样式与设计变量（配色只改这里）
    ├── data/sampleData.js      唯一数据源：13 节作息表、七天、学期起始日、示例课程
    ├── composables/
    │   └── useTimetable.js     逻辑层：周次推算、单双周过滤、增删改、颜色哈希
    ├── utils/
    │   ├── parseZfTimetable.js 正方教务系统课表文本解析器（纯函数，可单测）
    │   ├── zfGrab.js           书签脚本本体：在教务系统页面里读表格还原成文本
    │   └── bookmarklet.js      把 zfGrab 序列化成可拖拽的 javascript: 书签链接
    └── components/
        ├── WeekSwitcher.vue    周次切换器（受控组件，只抛事件）
        ├── TodayList.vue       今日课程列表
        ├── TimetableGrid.vue   七日课格（13 节，CSS Grid 显式定位）+ 空白格点击
        ├── CourseDetail.vue    课程详情弹层（编辑 / 删除二次确认）
        ├── CourseForm.vue      新增与编辑共用的表单（预填、冲突拦截、校验）
        └── ImportDialog.vue    教务系统导入：粘贴 → 解析 → 预览 → 全量替换
```

## 两个核心设计

**1. 周次怎么算**
`calcWeekOf()` 以 `SEMESTER_START`（学期第 1 周周一，当前配置为 2026-09-07）为锚点，
把"今天"和锚点都抹掉时分秒后算相差天数，`Math.floor(天数/7)+1` 得到周次，再夹到 `[1, TOTAL_WEEKS]`。
用 `Math.round` 吸收夏令时/时区造成的 23 或 25 小时误差。

**2. 课程块怎么落格**
课表格是 8 列（时间列 + 7 天）× 14 行（表头 + 13 节）的 CSS Grid。
课程块的 `grid-column = day + 1`、`grid-row = start + 1 / span length`，
一门连上两节的课就是 `span 2`，不需要手算像素坐标。背景格子单独画网格线，课程块靠 `z-index` 盖在上面。

## 怎么用

- **录课**：点课表里任意空白格子，表单会自动带上周几和节次，填名称保存即可
- **看/改**：点课程块 → 详情 → 编辑（字段回填）或删除（需二次确认）
- **冲突**：新增或改动后若与已有课程在同一周、同一时段重叠，表单实时显示黄条提示，且**保存会被直接拦截**，提示"与「XX、YY」时间重复，无法保存"。判定条件：同一天 + 节次区间有交集 + 周次区间有交集 + 单双周不互斥
- **持久化**：每次增删改立即写 localStorage，关掉页面再打开数据还在；换浏览器或清缓存会回落到示例数据

## 改数据

所有教学内容都在 `src/data/sampleData.js`：

- `PERIODS`：每天 13 节的起止时间（上午 1-5、下午 6-9、晚上 10-13）。**当前时间是占位估值，需按学校真实作息替换**
- `SEMESTER_START`：学期第 1 周周一，改这一行就能对齐你自己的学期
- `TOTAL_WEEKS`：学期总周数（当前 20）
- `SAMPLE_COURSES`：示例课程，字段为 `day / start / length / startWeek / endWeek / parity`

`parity` 取值 `all`（每周）、`odd`（单周）、`even`（双周）。
课程颜色由课程名哈希自动分配，同名课程颜色一致，不用手工配色。

## 已实现 / 未实现

已实现：周次前后切换、回到本周、七天课格（13 节）、今日课程列表、课程详情、点空白格新增课程、编辑与删除（带二次确认）、时间冲突硬拦截、必填校验、**教务系统课表导入（书签一键抓取 / 粘贴 → 解析 → 预览 → 全量替换）**、今日列高亮、空周提示、手机端横向滚动与单字表头、单文件离线构建、GitHub Pages 自动部署。

未实现（后续阶段）：作业与考试提醒、多课表与历史学期、云同步。
“在站内输入网址→跳转登录→自动抓取”受 `X-Frame-Options: SAMEORIGIN`、HttpOnly 会话、无 CORS 三重限制，纯前端无法实现，已改为书签脚本方案（见上文对比表）。
代码里 `resetToSample()` 已预留为"恢复示例数据"的入口，`persist()` 是唯一的写本地口子，
所有增删改都会经过它。

## 已知限制

- **作息时间是占位值**：`PERIODS` 里的 08:00/08:55… 是按常见作息估的，不是学校官方作息。拿到真实时间后改 `start`/`end` 两列即可，其它代码不用动
- **13 节制**：与正方教务系统一致（上午 1-5、下午 6-9、晚上 10-13），若你的作息只有 12 节，删掉 `PERIODS` 最后一条即可
- 示例课程只覆盖 1-16 周，所以第 17-20 周翻过去是空的（会显示空周提示）
- 导入不覆盖 `SEMESTER_START`：它是"学期第 1 周周一"，必须手工与教务系统的周次对齐，否则整表周次偏移
- 周次不连续的写法（`1,3,5周`）会被压成区间并给警告，无法精确表达
- 课程类型（讲课/上机/实验）只在详情和导入预览里显示，格子里不标注
- localStorage 只在当前浏览器有效，换浏览器或清缓存就回落到示例数据
- 周次按本机时间计算，系统时间不对会算错周
