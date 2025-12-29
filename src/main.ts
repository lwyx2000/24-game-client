import { createApp } from 'vue'
import App from './App.vue'
import { createRouter, createWebHistory } from 'vue-router'
import naive from 'naive-ui'

const app = createApp(App)

// 如果你一定要用 router，确保定义了根路径
const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: {} }] // 至少给个空对象防止报错
})

app.use(router)
app.use(naive)
app.mount('#app')
