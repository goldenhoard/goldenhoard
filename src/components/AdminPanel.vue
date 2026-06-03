<template>
  <div class="admin-panel">
    <!-- 未登录 -->
    <div class="card" v-if="!authed">
      <div class="login-box">
        <div class="login-icon">🔐</div>
        <h2>管理后台</h2>
        <p style="color: var(--text-secondary); margin-bottom: 20px;">请输入管理密码以查看统计数据</p>
        <div v-if="loginError" class="error-banner">{{ loginError }}</div>
        <input
          class="login-input"
          type="password"
          v-model="password"
          placeholder="请输入管理密码"
          @keydown.enter="doLogin"
          :disabled="loginLoading"
        />
        <button
          class="btn btn-primary btn-lg"
          style="width:100%; margin-top:12px;"
          @click="doLogin"
          :disabled="!password || loginLoading"
        >
          <span v-if="loginLoading">
            <span class="spinner" style="width:16px;height:16px;border-width:2px;"></span>
            验证中...
          </span>
          <span v-else>登录</span>
        </button>
      </div>
    </div>

    <!-- 已登录 - 数据看板 -->
    <template v-else>
      <div class="admin-header">
        <h2>📊 数据看板</h2>
        <button class="btn btn-secondary" @click="refresh" :disabled="loading">
          🔄 刷新
        </button>
      </div>

      <!-- 加载中 -->
      <div v-if="loading && !stats" class="loading-overlay">
        <div class="spinner"></div>
        <p>加载数据中...</p>
      </div>

      <template v-if="stats">
        <!-- 总览卡片 -->
        <div class="metrics-grid">
          <div class="metric-card visits">
            <div class="metric-icon">👁️</div>
            <div class="metric-value">{{ stats.totals.visits }}</div>
            <div class="metric-label">总访问量</div>
          </div>
          <div class="metric-card interviews">
            <div class="metric-icon">🚀</div>
            <div class="metric-value">{{ stats.totals.interviewsStarted }}</div>
            <div class="metric-label">面试启动次数</div>
          </div>
          <div class="metric-card completed">
            <div class="metric-icon">✅</div>
            <div class="metric-value">{{ stats.totals.interviewsCompleted }}</div>
            <div class="metric-label">面试完成次数</div>
          </div>
          <div class="metric-card rate">
            <div class="metric-icon">📈</div>
            <div class="metric-value">{{ stats.totals.completionRate }}%</div>
            <div class="metric-label">完成率</div>
          </div>
          <div class="metric-card api">
            <div class="metric-icon">🤖</div>
            <div class="metric-value">{{ stats.totals.apiCalls }}</div>
            <div class="metric-label">API 调用次数</div>
          </div>
          <div class="metric-card tokens">
            <div class="metric-icon">🔢</div>
            <div class="metric-value">{{ formatTokens(stats.totals.tokensUsed) }}</div>
            <div class="metric-label">Token 消耗</div>
          </div>
          <div class="metric-card cost">
            <div class="metric-icon">💰</div>
            <div class="metric-value">¥{{ stats.totals.estimatedCost }}</div>
            <div class="metric-label">预估费用</div>
          </div>
          <div class="metric-card rating">
            <div class="metric-icon">⭐</div>
            <div class="metric-value">{{ stats.totals.avgUserRating || '--' }}</div>
            <div class="metric-label">用户平均评分 ({{ stats.totals.totalUserFeedbacks }}人)</div>
          </div>
        </div>

        <!-- 用户反馈汇总 -->
        <div class="two-col" style="margin-top: 20px;" v-if="stats.totals.totalUserFeedbacks > 0">
          <div class="card">
            <h3 class="section-title">⭐ 评分分布</h3>
            <div class="rating-bars" v-if="stats.ratingDistribution">
              <div class="rating-bar-row" v-for="(count, range) in stats.ratingDistribution" :key="range">
                <span class="rating-range">{{ range }}分</span>
                <div class="rating-bar-track">
                  <div class="rating-bar-fill" :style="{ width: ratingBarWidth(count) + '%' }"></div>
                </div>
                <span class="rating-count">{{ count }}</span>
              </div>
            </div>
          </div>
          <div class="card">
            <h3 class="section-title">💬 最近用户留言</h3>
            <div class="feedback-list" v-if="stats.recentFeedbacks?.length">
              <div class="feedback-item" v-for="(fb, idx) in stats.recentFeedbacks" :key="idx">
                <span class="fb-stars">{{ '⭐'.repeat(fb.rating) }}</span>
                <span class="fb-text">{{ fb.feedback || '(无文字反馈)' }}</span>
                <span class="fb-time">{{ formatTime(fb.time) }}</span>
              </div>
            </div>
            <div v-else style="text-align:center;color:var(--text-light);padding:16px;">暂无反馈</div>
          </div>
        </div>

        <!-- 日趋势图 -->
        <div class="card" style="margin-top: 20px;">
          <h3 class="section-title">📅 最近 7 天趋势</h3>
          <div class="chart-bars">
            <div class="bar-group" v-for="day in stats.recentDays" :key="day.date">
              <div class="bar-stack">
                <div
                  class="bar bar-visits"
                  :style="{ height: barHeight(day.visits, maxDayValue) + '%' }"
                  :title="`访问: ${day.visits}`"
                ></div>
                <div
                  class="bar bar-interviews"
                  :style="{ height: barHeight(day.interviewsCompleted, maxDayValue) + '%' }"
                  :title="`完成: ${day.interviewsCompleted}`"
                ></div>
              </div>
              <div class="bar-label">{{ day.date.slice(5) }}</div>
              <div class="bar-value">{{ day.visits }}</div>
            </div>
          </div>
          <div class="chart-legend">
            <span><span class="dot visits"></span> 访问量</span>
            <span><span class="dot interviews"></span> 面试完成</span>
          </div>
        </div>

        <!-- 小时热力 + 最近事件 -->
        <div class="two-col" style="margin-top: 20px;">
          <!-- 最近24小时 -->
          <div class="card">
            <h3 class="section-title">⏰ 最近 24 小时活跃度</h3>
            <div class="hour-heatmap">
              <div
                class="hour-cell"
                v-for="h in stats.recentHours"
                :key="h.hour"
                :style="{ opacity: Math.min(h.count / maxHourCount, 1) || 0.05 }"
                :title="`${h.label}: ${h.count} 次`"
              ></div>
            </div>
            <div class="hour-labels">
              <span>24小时前</span>
              <span>现在</span>
            </div>
          </div>

          <!-- 最近事件 -->
          <div class="card">
            <h3 class="section-title">📋 最近事件</h3>
            <div class="event-list" v-if="stats.recentEvents?.length">
              <div class="event-item" v-for="ev in stats.recentEvents" :key="ev.id">
                <span class="event-icon">{{ ev.type === '面试开始' ? '🚀' : ev.type === '面试完成' ? '✅' : '📌' }}</span>
                <span class="event-detail">{{ ev.detail }}</span>
                <span class="event-time">{{ formatTime(ev.time) }}</span>
              </div>
            </div>
            <div v-else style="text-align:center;color:var(--text-light);padding:20px;">
              暂无事件
            </div>
          </div>
        </div>

        <!-- 重置按钮 -->
        <div style="text-align:center; margin-top: 24px; padding-bottom: 20px;">
          <button class="btn btn-danger" @click="resetStats" :disabled="loading">
            🗑️ 重置统计数据
          </button>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const BASE_URL = '/api'

const authed = ref(false)
const password = ref('')
const loginLoading = ref(false)
const loginError = ref('')
const loading = ref(false)
const stats = ref(null)

// 计算柱状图最大高度
const maxDayValue = computed(() => {
  if (!stats.value) return 1
  const max = Math.max(...stats.value.recentDays.map(d => Math.max(d.visits, d.interviewsCompleted || 0)), 1)
  return max
})

const maxHourCount = computed(() => {
  if (!stats.value) return 1
  const max = Math.max(...stats.value.recentHours.map(h => h.count), 1)
  return max
})

function barHeight(val, max) {
  if (max === 0) return 0
  return Math.max((val / max) * 100, 2)
}

function formatTokens(n) {
  if (!n) return '0'
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K'
  return n.toString()
}

function ratingBarWidth(count) {
  if (!stats.value) return 0
  const max = Math.max(...Object.values(stats.value.ratingDistribution || {}), 1)
  return Math.max((count / max) * 100, 2)
}

function formatTime(ts) {
  const d = new Date(ts)
  const now = new Date()
  const diff = now - d
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前'
  if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前'
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
}

async function doLogin() {
  loginError.value = ''
  loginLoading.value = true
  try {
    const res = await fetch(`${BASE_URL}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: password.value }),
    })
    const data = await res.json()
    if (data.success) {
      authed.value = true
      localStorage.setItem('admin_token', data.token)
      await loadStats()
    } else {
      loginError.value = data.error || '登录失败'
    }
  } catch (e) {
    loginError.value = '网络错误：' + e.message
  } finally {
    loginLoading.value = false
  }
}

async function loadStats() {
  const token = localStorage.getItem('admin_token')
  if (!token) return
  try {
    const res = await fetch(`${BASE_URL}/admin/stats`, {
      headers: { 'Authorization': `Bearer ${token}` },
    })
    if (res.status === 401) {
      authed.value = false
      localStorage.removeItem('admin_token')
      return
    }
    const data = await res.json()
    if (data.success) {
      stats.value = data.data
    }
  } catch (e) {
    console.error('加载统计失败:', e)
  }
}

async function refresh() {
  loading.value = true
  await loadStats()
  loading.value = false
}

async function resetStats() {
  if (!confirm('确定要重置所有统计数据吗？此操作不可恢复！')) return
  loading.value = true
  try {
    const token = localStorage.getItem('admin_token')
    await fetch(`${BASE_URL}/admin/reset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    })
    await loadStats()
  } catch (e) {
    console.error('重置失败:', e)
  } finally {
    loading.value = false
  }
}

// 页面加载时尝试恢复登录
const savedToken = localStorage.getItem('admin_token')
if (savedToken) {
  authed.value = true
  loadStats()
}
</script>

<style scoped>
.admin-panel {
  max-width: 900px;
  margin: 0 auto;
  width: 100%;
}

/* ============ 登录 ============ */
.login-box {
  max-width: 360px;
  margin: 40px auto;
  text-align: center;
}

.login-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.login-input {
  width: 100%;
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 15px;
  text-align: center;
  font-family: inherit;
  letter-spacing: 4px;
}

.login-input:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(79, 110, 247, 0.1);
}

/* ============ 头部 ============ */
.admin-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.admin-header h2 {
  font-size: 22px;
}

/* ============ 指标卡片 ============ */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
}

.metric-card {
  background: var(--bg-white);
  border-radius: var(--radius);
  padding: 20px 16px;
  text-align: center;
  box-shadow: var(--shadow);
  border: 1px solid var(--border);
}

.metric-icon {
  font-size: 28px;
  margin-bottom: 8px;
}

.metric-value {
  font-size: 28px;
  font-weight: 800;
  color: var(--text);
}

.metric-label {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.metric-card.cost .metric-value {
  color: #f59e0b;
}

/* ============ 柱状图 ============ */
.chart-bars {
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  gap: 8px;
  height: 160px;
  padding: 0 4px;
}

.bar-group {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  gap: 4px;
}

.bar-stack {
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 2px;
  max-width: 40px;
}

.bar {
  border-radius: 4px 4px 0 0;
  transition: height 0.4s ease;
  min-height: 2px;
  cursor: pointer;
}

.bar-visits {
  background: #93c5fd;
}

.bar-interviews {
  background: var(--primary);
}

.bar-label {
  font-size: 11px;
  color: var(--text-light);
}

.bar-value {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

.chart-legend {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.chart-legend .dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 2px;
  margin-right: 4px;
  vertical-align: middle;
}

.chart-legend .dot.visits { background: #93c5fd; }
.chart-legend .dot.interviews { background: var(--primary); }

/* ============ 热力图 ============ */
.hour-heatmap {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 4px;
  height: 64px;
}

.hour-cell {
  background: var(--primary);
  border-radius: 4px;
  transition: opacity 0.3s ease;
  min-width: 0;
}

.hour-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 6px;
  font-size: 11px;
  color: var(--text-light);
}

/* ============ 事件列表 ============ */
.event-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 260px;
  overflow-y: auto;
}

.event-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: var(--bg);
  border-radius: var(--radius-sm);
  font-size: 13px;
}

.event-icon {
  font-size: 16px;
  flex-shrink: 0;
}

.event-detail {
  flex: 1;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-time {
  font-size: 11px;
  color: var(--text-light);
  flex-shrink: 0;
}

/* ============ 双列 ============ */
.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

@media (max-width: 640px) {
  .two-col {
    grid-template-columns: 1fr;
  }
  .metrics-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* ============ 评分分布 ============ */
.rating-bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rating-bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.rating-range {
  width: 40px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.rating-bar-track {
  flex: 1;
  height: 10px;
  background: var(--border);
  border-radius: 5px;
  overflow: hidden;
}

.rating-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #f59e0b, #fbbf24);
  border-radius: 5px;
  transition: width 0.4s ease;
}

.rating-count {
  width: 24px;
  text-align: right;
  color: var(--text);
  font-weight: 600;
}

/* ============ 用户留言 ============ */
.feedback-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 220px;
  overflow-y: auto;
}

.feedback-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  background: var(--bg);
  border-radius: var(--radius-sm);
}

.fb-stars {
  font-size: 12px;
}

.fb-text {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.fb-time {
  font-size: 11px;
  color: var(--text-light);
}

.metric-card.rating .metric-value {
  color: #f59e0b;
}
</style>
