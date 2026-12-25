// 应用入口：创建 Vue 实例并挂载到 index.html 的 #app 节点
import { createApp } from 'vue'
import App from './App.vue'
import './styles/global.css'

createApp(App).mount('#app')
