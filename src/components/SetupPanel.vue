<template>
  <div class="setup-panel">
    <!-- 免责声明弹窗 -->
    <DisclaimerModal v-if="showDisclaimer" @confirm="onDisclaimerConfirmed" />

    <div class="card">
      <h2 class="card-title">📋 面试准备</h2>
      <p class="card-subtitle">上传你的简历并粘贴岗位 JD，AI 将为你定制模拟面试</p>

      <!-- 错误提示 -->
      <div v-if="store.error" class="error-banner">{{ store.error }}</div>

      <!-- 上传简历 -->
      <div class="form-group">
        <label class="form-label">📄 上传简历（PDF）</label>
        <div
          class="upload-zone"
          :class="{ 'dragover': isDragover, 'has-file': store.resumeFile }"
          @click="$refs.fileInput.click()"
          @dragover.prevent="isDragover = true"
          @dragleave="isDragover = false"
          @drop.prevent="handleDrop"
        >
          <span class="upload-icon">📁</span>
          <p class="upload-text" v-if="!store.resumeFile">
            点击上传或拖拽文件到此处
          </p>
          <p class="upload-text" v-else>✅ 文件已选择</p>
          <p class="upload-file-name" v-if="store.resumeFile">
            {{ store.resumeFile.name }}
          </p>
          <p class="upload-hint">支持 PDF、TXT 格式</p>
        </div>
        <input
          type="file"
          ref="fileInput"
          accept=".pdf,.txt"
          @change="handleFileChange"
        />
      </div>

      <!-- 填写 JD -->
      <div class="form-group">
        <label class="form-label">💼 岗位描述（JD）</label>
        <textarea
          class="form-textarea"
          v-model="jdText"
          placeholder="粘贴目标岗位的 JD（岗位描述），越详细越好。&#10;&#10;例如：&#10;岗位名称：高级前端工程师&#10;岗位职责：...&#10;任职要求：..."
        ></textarea>
      </div>

      <!-- 开始按钮 -->
      <div style="text-align: center;">
        <button
          class="btn btn-primary btn-lg"
          :disabled="!canStart || store.isLoading"
          @click="handleStartClick"
        >
          <span v-if="store.isLoading">
            <span class="spinner" style="width:18px;height:18px;border-width:2px;"></span>
            AI 正在解析...
          </span>
          <span v-else>🚀 开始模拟面试</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useInterviewStore } from '../stores/interview.js'
import { parseResume } from '../services/api.js'
import DisclaimerModal from './DisclaimerModal.vue'

const router = useRouter()
const store = useInterviewStore()

const jdText = ref('')
const isDragover = ref(false)
const fileInput = ref(null)
const showDisclaimer = ref(false)

const canStart = computed(() => {
  return store.resumeFile && jdText.value.trim().length > 10
})

function handleFileChange(e) {
  const file = e.target.files[0]
  if (file) {
    store.resumeFile = file
  }
}

function handleDrop(e) {
  isDragover.value = false
  const file = e.dataTransfer.files[0]
  if (file) {
    store.resumeFile = file
  }
}

// 点击开始 → 先弹出免责声明
function handleStartClick() {
  if (!canStart.value || store.isLoading) return
  if (showDisclaimer.value) return
  showDisclaimer.value = true
}

// 同意免责声明 → 真正开始
function onDisclaimerConfirmed() {
  showDisclaimer.value = false
  startInterview()
}

async function startInterview() {
  store.setLoading(true)
  store.setError('')
  store.jdText = jdText.value

  try {
    const data = await parseResume(store.resumeFile, jdText.value)
    store.resumeText = data.resumeText || ''
    store.jobTitle = data.jobTitle || ''

    store.addMessage('ai', data.greeting || '你好！我已经看过了你的简历和岗位要求，准备好开始模拟面试了吗？')
    if (data.firstQuestion) {
      store.addMessage('ai', data.firstQuestion)
    }
    store.currentQuestion = 1

    router.push('/interview')
  } catch (err) {
    store.setError(err.message)
  } finally {
    store.setLoading(false)
  }
}
</script>
