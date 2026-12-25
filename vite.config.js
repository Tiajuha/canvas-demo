// Vite 配置文件：整个构建过程只有这一段是必需的
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'

/**
 * 自动推导资源路径前缀 base
 * - 本地构建：没有 GITHUB_REPOSITORY，用 './'（相对路径，放哪都能跑）
 * - GitHub Actions 构建：该变量形如 "用户名/仓库名"
 *     · 项目页 https://<user>.github.io/<repo>/  → base 必须是 '/<repo>/'
 *     · 用户页 https://<user>.github.io/         → base 必须是 '/'
 * 这一步写错的表现：页面能打开，但 JS/CSS 全部 404，白屏。
 */
function resolveBase() {
  const repoFullName = process.env.GITHUB_REPOSITORY
  if (!repoFullName) return './'
  const repoName = repoFullName.split('/')[1] ?? ''
  if (repoName.endsWith('.github.io')) return '/'
  return `/${repoName}/`
}

// mode 由命令行决定：npm run build 走默认；npm run build:single 传 --mode single
export default defineConfig(({ mode }) => {
  const single = mode === 'single'

  return {
    // 让 .vue 单文件组件能被正确编译成浏览器可执行的 JS
    plugins: [
      vue(),
      // 只在单文件模式下启用：把 JS / CSS 全部内联进 index.html
      ...(single ? [viteSingleFile()] : [])
    ],

    // 见上方 resolveBase：本地 './'，线上 '/<仓库名>/'
    base: resolveBase(),

    server: {
      port: 5173,
      host: true, // 允许局域网内手机访问，方便真机调试
      open: false
    },

    build: {
      // 两种产物分开放，互不覆盖
      outDir: single ? 'dist-single' : 'dist',
      sourcemap: false
    }
  }
})
