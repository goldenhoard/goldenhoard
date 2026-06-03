<template>
  <transition name="modal">
    <div class="modal-overlay" v-if="visible">
      <div class="modal-card disclaimer-card">
        <div class="modal-header">
          <span class="modal-icon">📋</span>
          <h3>免责声明与用户须知</h3>
        </div>

        <div class="disclaimer-body">
          <div class="disclaimer-section">
            <h4>🤖 AI 内容免责</h4>
            <p>本平台由 AI 大模型驱动生成面试试题与评价建议。<strong>所有内容仅供参考</strong>，不构成任何形式的面试承诺或录用保证。用户应结合实际情况自主判断。</p>
          </div>

          <div class="disclaimer-section">
            <h4>📄 数据隐私</h4>
            <p>您上传的简历和面试对话将仅用于本次模拟面试，不会外泄。<strong>建议将简历中的真实手机号、身份证号等敏感信息脱敏后上传</strong>。</p>
          </div>

          <div class="disclaimer-section">
            <h4>🎯 面试规则</h4>
            <ul>
              <li>面试过程中<strong>系统将检测切屏行为</strong>并自动记录违规次数</li>
              <li>建议开启<strong>全屏模式</strong>以模拟真实面试场景并保持专注</li>
              <li>面试预计 8-12 轮问答，请认真对待每一道问题</li>
              <li>语音输入需使用 <strong>Chrome</strong> 或 <strong>Edge</strong> 浏览器</li>
            </ul>
          </div>

          <div class="disclaimer-agreement">
            <label class="checkbox-label" @click="agreed = !agreed">
              <span class="checkbox-box" :class="{ checked: agreed }">
                <span v-if="agreed">✓</span>
              </span>
              <span class="checkbox-text">我已阅读并同意以上条款，自愿参与模拟面试</span>
            </label>
          </div>
        </div>

        <div class="disclaimer-footer">
          <button
            class="btn btn-primary btn-lg"
            :disabled="!agreed"
            @click="confirm"
          >
            同意并开始面试
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref } from 'vue'

const emit = defineEmits(['confirm'])
const visible = ref(true)
const agreed = ref(false)

function confirm() {
  if (!agreed.value) return
  visible.value = false
  emit('confirm')
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
  backdrop-filter: blur(4px);
}

.disclaimer-card {
  background: var(--bg-white);
  border-radius: var(--radius-lg);
  width: 100%;
  max-width: 520px;
  max-height: 85vh;
  overflow-y: auto;
  box-shadow: var(--shadow-lg);
}

.modal-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 24px 24px 0;
}

.modal-icon {
  font-size: 28px;
}

.modal-header h3 {
  font-size: 18px;
  color: var(--text);
}

.disclaimer-body {
  padding: 16px 24px 8px;
}

.disclaimer-section {
  margin-bottom: 16px;
}

.disclaimer-section h4 {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 6px;
}

.disclaimer-section p {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.7;
}

.disclaimer-section ul {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.8;
  padding-left: 18px;
}

.disclaimer-section li {
  margin-bottom: 4px;
}

.disclaimer-section strong {
  color: var(--danger);
}

.disclaimer-agreement {
  padding: 12px 0 4px;
  border-top: 1px solid var(--border);
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
}

.checkbox-box {
  width: 22px;
  height: 22px;
  border: 2px solid var(--border);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  color: white;
  flex-shrink: 0;
  transition: all 0.15s;
}

.checkbox-box.checked {
  background: var(--primary);
  border-color: var(--primary);
}

.checkbox-text {
  font-size: 13px;
  color: var(--text-secondary);
}

.disclaimer-footer {
  padding: 12px 24px 24px;
  text-align: center;
}

/* 过渡 */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.25s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .disclaimer-card {
  transform: scale(0.92) translateY(20px);
}
.modal-leave-to .disclaimer-card {
  transform: scale(0.95) translateY(10px);
}
.modal-enter-active .disclaimer-card,
.modal-leave-active .disclaimer-card {
  transition: transform 0.25s ease;
}
</style>
