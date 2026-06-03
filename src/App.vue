<template>
  <div class="app-container">
    <header class="app-header">
      <div class="header-left">
        <span class="logo">💼</span>
        <h1>AI 模拟面试</h1>
      </div>
      <div class="header-right">
        <span v-if="store.currentQuestion > 0 && !store.feedback" class="badge">
          面试中
        </span>
        <router-link to="/admin" class="admin-link" title="管理后台">
          📊
        </router-link>
      </div>
    </header>
    <main class="app-main">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { useInterviewStore } from './stores/interview.js'

const store = useInterviewStore()
</script>
