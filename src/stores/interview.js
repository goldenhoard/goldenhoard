import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useInterviewStore = defineStore('interview', () => {
  // ===== 状态 =====
  const resumeFile = ref(null)
  const resumeText = ref('')
  const jdText = ref('')
  const jobTitle = ref('')

  const messages = ref([])
  const isLoading = ref(false)
  const error = ref('')

  // 语音相关
  const isRecording = ref(false)
  const currentTranscript = ref('')

  // 面试进度
  const currentQuestion = ref(0)
  const totalQuestions = ref(10)

  // 反馈
  const feedback = ref(null)

  // 防作弊
  const violations = ref(0)
  const isFullscreen = ref(false)
  const showFeedbackModal = ref(false)

  // ===== 计算属性 =====
  const isInterviewComplete = computed(() => {
    return currentQuestion.value >= totalQuestions.value
  })

  const userMessages = computed(() => {
    return messages.value.filter(m => m.role === 'user')
  })

  const aiMessages = computed(() => {
    return messages.value.filter(m => m.role === 'ai')
  })

  // ===== 方法 =====
  function addMessage(role, content) {
    messages.value.push({
      id: Date.now() + Math.random(),
      role,
      content,
      timestamp: new Date().toISOString(),
    })
  }

  function setLoading(loading) {
    isLoading.value = loading
  }

  function setError(err) {
    error.value = err
    if (err) {
      console.error(err)
    }
  }

  function incrementQuestion() {
    currentQuestion.value++
  }

  function addViolation() {
    violations.value++
    // 同时在消息中插入一条系统警告
    messages.value.push({
      id: Date.now() + Math.random(),
      role: 'system',
      content: `⚠️ 检测到第 ${violations.value} 次切出面试窗口，这可能影响面试评价。`,
      timestamp: new Date().toISOString(),
    })
  }

  function setFeedback(data) {
    feedback.value = data
  }

  function resetAll() {
    resumeFile.value = null
    resumeText.value = ''
    jdText.value = ''
    jobTitle.value = ''
    messages.value = []
    isLoading.value = false
    error.value = ''
    isRecording.value = false
    currentTranscript.value = ''
    currentQuestion.value = 0
    totalQuestions.value = 10
    feedback.value = null
    violations.value = 0
    isFullscreen.value = false
    showFeedbackModal.value = false
  }

  return {
    // state
    resumeFile,
    resumeText,
    jdText,
    jobTitle,
    messages,
    isLoading,
    error,
    isRecording,
    currentTranscript,
    currentQuestion,
    totalQuestions,
    feedback,
    // computed
    isInterviewComplete,
    userMessages,
    aiMessages,
    // state additions
    violations,
    isFullscreen,
    showFeedbackModal,
    // methods
    addMessage,
    setLoading,
    setError,
    incrementQuestion,
    addViolation,
    setFeedback,
    resetAll,
  }
})
