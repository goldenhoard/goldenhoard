import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'setup',
    component: () => import('../components/SetupPanel.vue'),
  },
  {
    path: '/interview',
    name: 'interview',
    component: () => import('../components/InterviewPanel.vue'),
  },
  {
    path: '/feedback',
    name: 'feedback',
    component: () => import('../components/FeedbackPanel.vue'),
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../components/AdminPanel.vue'),
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

export default router
