<template>
  <div class="interview-panel">
    <!-- 防作弊警告 -->
    <div v-if="violationWarning" class="violation-banner">
      ⚠️ 检测到你切出了面试窗口（第 {{ store.violations }} 次）！请专注面试，频繁切换窗口会影响面试评价的可信度。
    </div>

    <!-- 全屏提示 -->
    <div v-if="!store.isFullscreen && showFullscreenHint" class="fullscreen-hint">
      <span>📺 建议开启全屏模式以保持专注</span>
      <button class="btn btn-primary" @click="requestFullscreen">进入全屏</button>
      <button class="btn btn-secondary" @click="showFullscreenHint = false">暂不</button>
    </div>

    <!-- 进度条 -->
    <div class="progress-bar">
      <div class="progress-track">
        <div
          class="progress-fill"
          :style="{ width: (store.currentQuestion / store.totalQuestions * 100) + '%' }"
        ></div>
      </div>
      <span class="progress-text">
        第 {{ store.currentQuestion }} / {{ store.totalQuestions }} 题
      </span>
      <span v-if="store.violations > 0" class="violation-badge" :title="`切出窗口 ${store.violations} 次`">
        ⚠️ {{ store.violations }}
      </span>
    </div>

    <!-- 错误提示 -->
    <div v-if="store.error" class="error-banner">{{ store.error }}</div>

    <!-- 聊天区域 -->
    <div class="chat-container" ref="chatContainer">
      <div v-if="store.messages.length === 0" class="chat-empty">
        <span class="empty-icon">🤖</span>
        <span class="empty-text">AI 面试官正在准备问题...</span>
      </div>

      <template v-for="msg in store.messages" :key="msg.id">
        <div v-if="msg.role === 'system'" class="system-message">{{ msg.content }}</div>
        <ChatBubble v-else :message="msg" :role="msg.role" />
      </template>

      <!-- AI 正在输入... -->
      <div v-if="store.isLoading" class="chat-message ai">
        <div class="chat-avatar">🤖</div>
        <div class="chat-bubble">
          <div class="loading-dots">
            <span></span><span></span><span></span>
          </div>
        </div>
      </div>
    </div>

    <!-- 输入区域 -->
    <div class="input-area" v-if="!store.feedback">
      <!-- 语音输入 -->
      <VoiceButton @send="handleVoiceSend" />

      <!-- 文字输入 -->
      <div class="input-row">
        <textarea
          class="input-textarea"
          v-model="textInput"
          placeholder="输入你的回答...（或使用上方语音按钮）"
          rows="1"
          @keydown.enter.exact.prevent="handleTextSend"
          :disabled="store.isLoading"
          ref="textInputEl"
        ></textarea>
        <button
          class="send-btn"
          :disabled="!textInput.trim() || store.isLoading"
          @click="handleTextSend"
        >
          ➤
        </button>
      </div>

      <!-- 结束面试按钮 -->
      <div class="end-interview-area" v-if="store.messages.length >= 4">
        <button
          class="btn btn-secondary"
          @click="endInterview"
          :disabled="store.isLoading"
        >
          🏁 结束面试并查看反馈
        </button>
      </div>
    </div>

    <!-- 面试完成，查看反馈 -->
    <div class="end-interview-area" v-if="store.isInterviewComplete && !store.feedback">
      <button
        class="btn btn-primary btn-lg"
        @click="endInterview"
        :disabled="store.isLoading"
      >
        📊 查看面试反馈报告
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useInterviewStore } from '../stores/interview.js'
import { sendMessage, generateFeedback } from '../services/api.js'
import ChatBubble from './ChatBubble.vue'
import VoiceButton from './VoiceButton.vue'

const router = useRouter()
const store = useInterviewStore()

const textInput = ref('')
const chatContainer = ref(null)
const showFullscreenHint = ref(true)
const violationWarning = ref(false)
let violationTimer = null

// 自动滚动到底部
watch(
  () => store.messages.length,
  async () => {
    await nextTick()
    if (chatContainer.value) {
      chatContainer.value.scrollTop = chatContainer.value.scrollHeight
    }
  }
)

// ====== 防作弊：标签切换检测 ======
function handleVisibilityChange() {
  if (document.hidden) {
    // 用户切出页面
    store.addViolation()
    violationWarning.value = true
    if (violationTimer) clearTimeout(violationTimer)
    violationTimer = setTimeout(() => {
      violationWarning.value = false
    }, 5000)
  }
}

// ====== 防作弊：窗口失焦检测（监控切到其他应用） ======
function handleBlur() {
  // 窗口失焦也算一次潜在违规
  store.addViolation()
  violationWarning.value = true
  if (violationTimer) clearTimeout(violationTimer)
  violationTimer = setTimeout(() => {
    violationWarning.value = false
  }, 5000)
}

// ====== 全屏 ======
function handleFullscreenChange() {
  store.isFullscreen = !!document.fullscreenElement
}

async function requestFullscreen() {
  try {
    await document.documentElement.requestFullscreen()
    store.isFullscreen = true
    showFullscreenHint.value = false
  } catch (e) {
    // 全屏被拒绝，静默处理
    showFullscreenHint.value = false
  }
}

onMounted(() => {
  // 请求全屏
  setTimeout(() => requestFullscreen(), 1500)

  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('blur', handleBlur)
  document.addEventListener('fullscreenchange', handleFullscreenChange)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  window.removeEventListener('blur', handleBlur)
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  if (violationTimer) clearTimeout(violationTimer)

  // 退出全屏（如果还在全屏状态）
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
  }
})

// 文字发送
async function handleTextSend() {
  const text = textInput.value.trim()
  if (!text || store.isLoading) return
  textInput.value = ''
  await sendUserMessage(text)
}

// 语音发送
async function handleVoiceSend(text) {
  if (!text || store.isLoading) return
  await sendUserMessage(text)
}

// 发送用户消息并获取 AI 回复
async function sendUserMessage(content) {
  store.setError('')

  store.addMessage('user', content)
  store.setLoading(true)

  try {
    const data = await sendMessage({
      messages: store.messages,
      resumeText: store.resumeText,
      jdText: store.jdText,
      totalQuestions: store.totalQuestions,
    })

    const aiMsg = { id: Date.now() + Math.random(), role: 'ai', content: data.message, timestamp: new Date().toISOString() }
    store.messages.push(aiMsg)
    store.incrementQuestion()

    if (data.isComplete) {
      store.totalQuestions = store.currentQuestion
    }
  } catch (err) {
    store.setError(err.message)
  } finally {
    store.setLoading(false)
  }
}

// 结束面试，获取反馈
async function endInterview() {
  store.setLoading(true)
  store.setError('')

  try {
    const feedback = await generateFeedback({
      messages: store.messages,
      resumeText: store.resumeText,
      jdText: store.jdText,
    })

    store.setFeedback(feedback)
    // 面试完成，退出全屏
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
    router.push('/feedback')
  } catch (err) {
    store.setError(err.message)
  } finally {
    store.setLoading(false)
  }
}
</script>

<style scoped>
.violation-banner {
  background: #fef2f2;
  border: 2px solid #ef4444;
  color: #991b1b;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  animation: shake 0.5s ease;
}

@keyframes shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-6px); }
  50% { transform: translateX(6px); }
  75% { transform: translateX(-3px); }
}

.violation-badge {
  font-size: 12px;
  font-weight: 700;
  color: var(--danger);
  background: #fef2f2;
  padding: 2px 8px;
  border-radius: 12px;
}

.fullscreen-hint {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  background: var(--primary-light);
  border-radius: var(--radius-sm);
  font-size: 14px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.system-message {
  text-align: center;
  font-size: 12px;
  color: #ef4444;
  background: #fef2f2;
  padding: 6px 12px;
  border-radius: 16px;
  margin: 4px auto;
  max-width: 80%;
  animation: fadeInUp 0.3s ease;
}
</style>
