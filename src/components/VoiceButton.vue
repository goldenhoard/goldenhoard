<template>
  <div class="voice-section">
    <!-- iOS 不支持提示 -->
    <div v-if="isIOS" class="voice-ios-hint">
      ⚠️ iOS 不支持浏览器语音，请用 Android / PC Chrome 或使用下方文字输入
    </div>

    <!-- 语音转录文本显示 -->
    <div class="voice-transcript" v-if="isRecording || transcript">
      <span v-if="isRecording && !transcript" class="placeholder">正在聆听...</span>
      <span v-else>{{ transcript || '点击下方按钮开始说话' }}</span>
      <!-- 编辑修正按钮 -->
      <button
        v-if="transcript && !isRecording"
        class="edit-btn"
        @click="editing = !editing"
        title="编辑修正"
      >
        ✏️
      </button>
    </div>

    <!-- 编辑模式 -->
    <div class="edit-area" v-if="editing && transcript && !isRecording">
      <textarea
        class="form-textarea"
        style="min-height: 80px;"
        v-model="transcript"
        placeholder="修正识别内容..."
      ></textarea>
      <button class="btn btn-secondary btn-sm" @click="editing = false">完成编辑</button>
    </div>

    <!-- 录制按钮 -->
    <div class="voice-btn-wrapper">
      <button
        class="voice-btn"
        :class="{ recording: isRecording }"
        @pointerdown.prevent="startRecording"
        @pointerup.prevent="stopRecording"
        @pointerleave.prevent="stopRecording"
        @pointercancel.prevent="stopRecording"
        :disabled="!isSupported || isIOS"
        :title="iosTitle"
      >
        🎤
      </button>
      <p class="voice-hint" :class="{ recording: isRecording }">
        <template v-if="isIOS">📱 iOS 不支持语音识别</template>
        <template v-else-if="!isSupported">⚠️ 浏览器不支持语音</template>
        <template v-else-if="isRecording">🔴 正在录制，松开发送</template>
        <template v-else>按住说话（移动端同样适用）</template>
      </p>
    </div>

    <!-- 发送按钮 -->
    <button
      v-if="transcript && !isRecording && !editing"
      class="btn btn-primary"
      @click="sendTranscript"
    >
      📤 发送语音内容
    </button>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'

const emit = defineEmits(['send'])

const isRecording = ref(false)
const transcript = ref('')
const isSupported = ref(false)
const editing = ref(false)
const isIOS = ref(false)

// 累积的最终结果
let accumulatedFinal = ''
let debounceTimer = null
let recognition = null
let restartTimer = null

const iosTitle = computed(() => {
  if (isIOS.value) return 'iOS 不支持浏览器语音识别，请使用下方文字输入'
  if (!isSupported.value) return '您的浏览器不支持语音识别，请使用 Chrome 或 Edge'
  return '按住说话，松开发送'
})

onMounted(() => {
  // 检测 iOS
  isIOS.value = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

  // 检查是否支持 SpeechRecognition
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (SpeechRecognition && !isIOS.value) {
    isSupported.value = true
    initRecognition(SpeechRecognition)
  }
})

function initRecognition(SpeechRecognition) {
  recognition = new SpeechRecognition()
  recognition.lang = 'zh-CN'
  recognition.interimResults = true
  // 移动端用 continuous=false，每句话断句后自动重启，更稳定
  recognition.continuous = false
  recognition.maxAlternatives = 1

  recognition.onresult = (event) => {
    let interim = ''
    let finalSegment = ''
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i]
      if (result.isFinal) {
        finalSegment += result[0].transcript
      } else {
        interim += result[0].transcript
      }
    }

    if (finalSegment) {
      accumulatedFinal += finalSegment
    }

    // 防抖更新 UI
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      transcript.value = accumulatedFinal + interim
    }, 100)
  }

  recognition.onerror = (event) => {
    console.error('语音识别错误:', event.error)
    if (event.error === 'not-allowed') {
      transcript.value = '（麦克风权限被拒绝，请在浏览器设置中允许麦克风权限）'
    } else if (event.error === 'no-speech') {
      // 没有说话，静默处理，continuous=false 模式下会自动重启
    } else if (event.error === 'network') {
      transcript.value = '（网络连接不可用，请检查网络）'
    }
    // 非致命错误不停止录制
    if (['not-allowed', 'service-not-allowed', 'network'].includes(event.error)) {
      stopRecording()
    }
  }

  recognition.onend = () => {
    // continuous=false 时每句话结束后自动重启
    if (isRecording.value) {
      clearTimeout(restartTimer)
      restartTimer = setTimeout(() => {
        if (isRecording.value && recognition) {
          try {
            recognition.start()
          } catch (e) { /* 忽略连续启动冲突 */ }
        }
      }, 200)
    }
  }
}

onUnmounted(() => {
  clearTimeout(debounceTimer)
  clearTimeout(restartTimer)
  if (recognition) {
    try { recognition.abort() } catch (e) { /* */ }
  }
})

function startRecording() {
  if (!recognition || isRecording.value) return
  transcript.value = ''
  accumulatedFinal = ''
  editing.value = false
  isRecording.value = true

  // 先强制停止上一个实例（如果存在）
  try { recognition.stop() } catch (e) { /* */ }

  setTimeout(() => {
    if (!isRecording.value) return
    try {
      recognition.start()
    } catch (e) {
      // 如果还在运行中，再试一次
      try { recognition.stop() } catch (e2) { /* */ }
      setTimeout(() => {
        try { recognition.start() } catch (e2) { /* */ }
      }, 150)
    }
  }, 100)
}

function stopRecording() {
  if (!recognition || !isRecording.value) return
  isRecording.value = false
  clearTimeout(restartTimer)
  try {
    recognition.stop()
  } catch (e) { /* 忽略 */ }
}

function sendTranscript() {
  const text = transcript.value.trim()
  if (text) {
    emit('send', text)
    transcript.value = ''
    accumulatedFinal = ''
    editing.value = false
  }
}
</script>

<style scoped>
.edit-btn {
  border: none;
  background: none;
  cursor: pointer;
  font-size: 14px;
  padding: 2px 6px;
  border-radius: 4px;
  opacity: 0.6;
  transition: opacity 0.15s;
  float: right;
}
.edit-btn:hover { opacity: 1; background: rgba(0,0,0,0.05); }
.edit-area { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.btn-sm { padding: 6px 14px; font-size: 13px; }

.voice-ios-hint {
  text-align: center;
  font-size: 13px;
  color: #92400e;
  background: #fefce8;
  padding: 10px 14px;
  border-radius: var(--radius-sm);
  margin-bottom: 8px;
  border: 1px solid #fde68a;
}
</style>
