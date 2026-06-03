<template>
  <div class="feedback-panel">
    <!-- 加载中 -->
    <div v-if="!store.feedback" class="loading-overlay">
      <div class="spinner"></div>
      <p>正在生成反馈报告...</p>
    </div>

    <!-- 用户反馈弹窗 -->
    <FeedbackModal
      v-if="showModal"
      @close="showModal = false"
      @submit="onFeedbackSubmitted"
    />

    <!-- 反馈内容 -->
    <template v-if="store.feedback">
      <div class="card">
        <!-- 总体评分 -->
        <div class="feedback-header">
          <h2 class="card-title">📊 模拟面试反馈报告</h2>
          <div class="feedback-score">
            <div class="score-circle">{{ feedback.overallScore || '--' }}</div>
            <div>
              <div class="score-label">综合评分</div>
              <div style="font-size: 12px; color: var(--text-light);">满分 10 分</div>
            </div>
          </div>
          <p class="feedback-summary">{{ feedback.summary }}</p>
          <div v-if="store.violations > 0" class="violation-summary">
            ⚠️ 面试期间检测到 {{ store.violations }} 次切出窗口行为
          </div>
        </div>

        <!-- 下载完整报告按钮 -->
        <div class="transcript-bar">
          <button class="btn btn-primary" @click="downloadFullReport">
            📥 下载完整面试报告（Word .doc）
          </button>
          <span class="transcript-hint">Word 文档，包含反馈评分 + 逐题分析 + 建议 + 完整对话</span>
        </div>

        <!-- 五维评分 -->
        <div class="section-title">📈 分维度评价</div>
        <div class="dimensions-grid" v-if="feedback.dimensions?.length">
          <div class="dimension-card" v-for="dim in feedback.dimensions" :key="dim.name">
            <div class="dimension-name">{{ dim.name }}</div>
            <div class="dimension-score">{{ dim.score }}</div>
            <div class="dimension-comment">{{ dim.comment }}</div>
          </div>
        </div>

        <!-- 逐题回顾 -->
        <div class="section-title" style="margin-top: 28px;">📝 逐题回顾</div>
        <div class="qa-list" v-if="feedback.qaReview?.length">
          <div class="qa-item" v-for="(qa, idx) in feedback.qaReview" :key="idx">
            <div class="qa-question">{{ qa.question }}</div>
            <div class="qa-answer">{{ qa.answer }}</div>
            <div class="qa-comment">{{ qa.comment }}</div>
          </div>
        </div>
        <div v-else style="text-align:center;color:var(--text-light);padding:20px;">暂无逐题回顾数据</div>

        <!-- 优势与待改进 -->
        <div class="section-title" style="margin-top: 28px;">🔍 综合评价</div>
        <div class="strengths-weaknesses">
          <div class="sw-column strengths" v-if="feedback.strengths?.length">
            <h3>✅ 你的优势</h3>
            <ul>
              <li v-for="(s, idx) in feedback.strengths" :key="idx">{{ s }}</li>
            </ul>
          </div>
          <div class="sw-column weaknesses" v-if="feedback.weaknesses?.length">
            <h3>🔧 需要改进</h3>
            <ul>
              <li v-for="(w, idx) in feedback.weaknesses" :key="idx">{{ w }}</li>
            </ul>
          </div>
        </div>

        <!-- 改进建议 -->
        <div class="section-title">💡 改进建议</div>
        <ul class="suggestions-list" v-if="feedback.suggestions?.length">
          <li v-for="(sg, idx) in feedback.suggestions" :key="idx">
            <strong>{{ idx + 1 }}.</strong> {{ sg }}
          </li>
        </ul>

        <!-- 总结 -->
        <div class="feedback-conclusion" v-if="feedback.conclusion">{{ feedback.conclusion }}</div>

        <!-- 重新开始 -->
        <div style="text-align: center; margin-top: 8px;">
          <button class="btn btn-primary btn-lg" @click="restart">🔄 重新开始面试</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useInterviewStore } from '../stores/interview.js'
import FeedbackModal from './FeedbackModal.vue'

const router = useRouter()
const store = useInterviewStore()
const showModal = ref(false)

const feedback = computed(() => store.feedback)

onMounted(() => {
  setTimeout(() => { showModal.value = true }, 3000)
})

function onFeedbackSubmitted() {}

function downloadFullReport() {
  const fb = store.feedback
  if (!fb) return

  const now = new Date().toLocaleString('zh-CN')
  const escapeHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"/>
<style>
body{font-family:"微软雅黑",sans-serif;color:#333;line-height:1.8;padding:40px;max-width:720px;margin:0 auto;}
h1{text-align:center;font-size:20px;color:#4f6ef7;border-bottom:3px solid #4f6ef7;padding-bottom:12px;margin-bottom:6px;}
h2{font-size:16px;color:#4f6ef7;border-left:4px solid #4f6ef7;padding-left:10px;margin:28px 0 14px;}
.meta{text-align:center;color:#999;font-size:12px;margin-bottom:28px;}
.score-box{text-align:center;margin:16px 0;}
.score-circle{display:inline-block;width:64px;height:64px;border-radius:50%;background:#4f6ef7;color:#fff;font-size:30px;font-weight:bold;line-height:64px;}
.score-label{font-size:12px;color:#888;margin-top:4px;}
table{width:100%;border-collapse:collapse;margin:14px 0;}
td{padding:8px 12px;border:1px solid #e2e8f0;font-size:13px;}
td:first-child{font-weight:bold;background:#f8fafc;width:80px;}
.qa-block{margin:14px 0;padding:12px 16px;background:#f8fafc;border-radius:6px;}
.qa-q{font-weight:bold;font-size:13px;color:#1e293b;margin-bottom:4px;}
.qa-a{font-size:13px;color:#555;margin-bottom:4px;padding-left:12px;border-left:3px solid #4f6ef7;}
.qa-c{font-size:12px;color:#92400e;background:#fefce8;padding:6px 10px;border-radius:4px;margin-top:4px;}
.good{color:#166534;} .bad{color:#991b1b;}
ul{padding-left:18px;} li{font-size:13px;margin:4px 0;}
.foot{text-align:center;color:#aaa;font-size:11px;margin-top:36px;padding-top:16px;border-top:1px solid #e2e8f0;}
.conv-block{margin:8px 0;padding:8px 14px;border-radius:6px;font-size:13px;}
.conv-ai{background:#f0f4ff;}
.conv-user{background:#f8fafc;}
.conv-role{font-weight:bold;font-size:11px;color:#4f6ef7;margin-bottom:2px;}
</style></head><body>`

  html += `<h1>AI 模拟面试 - 完整报告</h1>`
  html += `<p class="meta">生成时间：${now} &nbsp;|&nbsp; 总轮数：${store.currentQuestion}`
  if (store.jobTitle) html += ` &nbsp;|&nbsp; 目标岗位：${escapeHtml(store.jobTitle)}`
  if (store.violations > 0) html += ` &nbsp;|&nbsp; ⚠️ 切窗 ${store.violations} 次`
  html += `</p>`

  // 第一部分：评分
  html += `<h2>一、面试评分</h2>`
  html += `<div class="score-box"><div class="score-circle">${fb.overallScore || '--'}</div><p class="score-label">综合评分（满分 10 分）</p></div>`
  html += `<p>${escapeHtml(fb.summary || '')}</p>`

  if (fb.dimensions?.length) {
    html += `<table><tr><td>维度</td><td>评分</td><td>评价</td></tr>`
    for (const dim of fb.dimensions) {
      html += `<tr><td>${escapeHtml(dim.name)}</td><td>${dim.score}/10</td><td>${escapeHtml(dim.comment)}</td></tr>`
    }
    html += `</table>`
  }

  // 第二部分：逐题回顾
  if (fb.qaReview?.length) {
    html += `<h2>二、逐题回顾与点评</h2>`
    for (let i = 0; i < fb.qaReview.length; i++) {
      const qa = fb.qaReview[i]
      html += `<div class="qa-block">`
      html += `<div class="qa-q">第${i + 1}题：${escapeHtml(qa.question)}</div>`
      html += `<div class="qa-a">${escapeHtml(qa.answer)}</div>`
      html += `<div class="qa-c">💡 点评：${escapeHtml(qa.comment)}</div>`
      html += `</div>`
    }
  }

  // 第三部分：综合评价
  html += `<h2>三、综合评价与改进建议</h2>`
  if (fb.strengths?.length) {
    html += `<p class="good"><b>✅ 你的优势</b></p><ul>`
    for (const s of fb.strengths) html += `<li>${escapeHtml(s)}</li>`
    html += `</ul>`
  }
  if (fb.weaknesses?.length) {
    html += `<p class="bad"><b>🔧 需要改进</b></p><ul>`
    for (const w of fb.weaknesses) html += `<li>${escapeHtml(w)}</li>`
    html += `</ul>`
  }
  if (fb.suggestions?.length) {
    html += `<p><b>💡 改进建议</b></p><ul>`
    for (const sg of fb.suggestions) html += `<li>${escapeHtml(sg)}</li>`
    html += `</ul>`
  }
  if (fb.conclusion) html += `<p style="text-align:center;color:#4f6ef7;font-weight:bold;">${escapeHtml(fb.conclusion)}</p>`

  // 第四部分：完整对话
  const conversation = store.messages.filter(m => m.role !== 'system')
  if (conversation.length > 0) {
    html += `<h2>四、完整对话纪要</h2>`
    let qNum = 0
    for (const msg of conversation) {
      if (msg.role === 'ai') {
        qNum++
        html += `<div class="conv-block conv-ai"><div class="conv-role">🤖 面试官（第${qNum}题）</div>${escapeHtml(msg.content)}</div>`
        if (msg.feedback) html += `<div style="font-size:12px;color:#92400e;padding:2px 14px;">💡 ${escapeHtml(msg.feedback)}</div>`
      } else {
        html += `<div class="conv-block conv-user"><div class="conv-role">👤 候选人</div>${escapeHtml(msg.content)}</div>`
      }
    }
  }

  html += `<div class="foot">AI 模拟面试平台 &nbsp;|&nbsp; goldenhoard<br/>感谢使用，祝面试顺利，早日拿到心仪 offer！🎉</div>`
  html += `</body></html>`

  const blob = new Blob([html], { type: 'application/msword;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `面试完整报告_${now.replace(/[/:]/g, '-')}.doc`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function restart() {
  store.resetAll()
  router.push('/')
}
</script>

<style scoped>
.transcript-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 18px;
  background: var(--primary-light);
  border-radius: var(--radius-sm);
  margin: 16px 0 8px;
  border: 1px solid var(--primary);
  flex-wrap: wrap;
}

.transcript-hint {
  font-size: 12px;
  color: var(--text-secondary);
}

.violation-summary {
  margin-top: 8px;
  font-size: 13px;
  color: #991b1b;
  background: #fef2f2;
  padding: 6px 14px;
  border-radius: 20px;
  display: inline-block;
}
</style>
