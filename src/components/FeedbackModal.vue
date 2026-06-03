<template>
  <transition name="modal">
    <div class="modal-overlay" v-if="visible" @click.self="closeWithoutSubmit">
      <div class="modal-card">
        <div class="modal-header">
          <span class="modal-icon">{{ submitted ? '🎉' : '💬' }}</span>
          <h3>{{ submitted ? '感谢你的反馈！' : '请评价本次面试体验' }}</h3>
          <button class="modal-close" @click="closeWithoutSubmit" :disabled="submitting">✕</button>
        </div>

        <div class="modal-body" v-if="!submitted">
          <p class="modal-desc">你的反馈将帮助我们改进面试质量和用户体验</p>

          <!-- 星级评分 -->
          <div class="rating-section">
            <div class="rating-label">整体满意度打分</div>
            <div class="star-rating">
              <button
                v-for="n in 10"
                :key="n"
                class="star-btn"
                :class="{ active: rating >= n, hover: hoverRating >= n }"
                @click="rating = n"
                @mouseenter="hoverRating = n"
                @mouseleave="hoverRating = 0"
              >
                {{ rating >= n ? '⭐' : '☆' }}
              </button>
            </div>
            <div class="rating-text" v-if="rating > 0">
              {{ ratingText }}
            </div>
          </div>

          <!-- 文字反馈 -->
          <div class="feedback-input-section">
            <label class="rating-label">留下你的建议（可选）</label>
            <textarea
              class="feedback-textarea"
              v-model="feedbackText"
              placeholder="例如：面试问题是否贴切、系统是否好用、有什么建议..."
              rows="4"
              maxlength="500"
            ></textarea>
            <div class="char-count">{{ feedbackText.length }}/500</div>
          </div>

          <!-- 提交按钮 -->
          <button
            class="btn btn-primary btn-lg"
            style="width: 100%; margin-top: 16px;"
            :disabled="rating === 0 || submitting"
            @click="submitFeedback"
          >
            <span v-if="submitting">
              <span class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></span>
              提交中...
            </span>
            <span v-else>✅ 提交反馈</span>
          </button>

          <button
            class="btn btn-secondary"
            style="width: 100%; margin-top: 8px;"
            @click="closeWithoutSubmit"
            :disabled="submitting"
          >
            跳过
          </button>
        </div>

        <!-- 已提交 -->
        <div class="modal-body submitted-body" v-else>
          <p style="font-size: 16px; color: var(--text-secondary);">你的评价已收录，我们会持续优化体验。</p>
          <button class="btn btn-primary" style="margin-top: 16px;" @click="$emit('close')">
            关闭
          </button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup>
import { ref, computed } from 'vue'

const emit = defineEmits(['close', 'submit'])

const visible = ref(true)
const rating = ref(0)
const hoverRating = ref(0)
const feedbackText = ref('')
const submitting = ref(false)
const submitted = ref(false)

const ratingText = computed(() => {
  if (rating.value <= 3) return '很抱歉没有帮到你 😞'
  if (rating.value <= 5) return '感谢，我们会努力改进 🙏'
  if (rating.value <= 7) return '还不错，谢谢你的肯定 👍'
  if (rating.value <= 9) return '很棒，非常高兴能帮到你 😊'
  return '完美！感谢你的高度认可 🎉'
})

function closeWithoutSubmit() {
  if (submitting.value) return
  visible.value = false
  emit('close')
}

async function submitFeedback() {
  if (rating.value === 0 || submitting.value) return
  submitting.value = true

  try {
    await fetch('/api/feedback/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rating: rating.value,
        feedback: feedbackText.value.trim(),
      }),
    })
    submitted.value = true
    emit('submit', { rating: rating.value, feedback: feedbackText.value.trim() })
  } catch (e) {
    console.error('提交反馈失败:', e)
    submitted.value = true
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
  backdrop-filter: blur(4px);
}

.modal-card {
  background: var(--bg-white);
  border-radius: var(--radius-lg);
  width: 100%;
  max-width: 460px;
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 24px 0;
}

.modal-icon {
  font-size: 28px;
}

.modal-header h3 {
  flex: 1;
  font-size: 17px;
  color: var(--text);
}

.modal-close {
  border: none;
  background: none;
  font-size: 20px;
  cursor: pointer;
  color: var(--text-light);
  padding: 4px 8px;
  border-radius: 4px;
}

.modal-close:hover {
  background: var(--bg);
}

.modal-body {
  padding: 16px 24px 24px;
}

.modal-desc {
  font-size: 13px;
  color: var(--text-light);
  margin-bottom: 4px;
}

.rating-section {
  text-align: center;
  margin: 16px 0;
}

.rating-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 10px;
  display: block;
}

.star-rating {
  display: flex;
  justify-content: center;
  gap: 4px;
  flex-wrap: wrap;
}

.star-btn {
  border: none;
  background: none;
  font-size: 28px;
  cursor: pointer;
  padding: 2px;
  transition: transform 0.15s ease;
  filter: grayscale(0.6);
}

.star-btn.active,
.star-btn.hover {
  filter: none;
  transform: scale(1.15);
}

.rating-text {
  margin-top: 8px;
  font-size: 14px;
  color: var(--primary);
  font-weight: 600;
}

.feedback-input-section {
  margin-top: 12px;
}

.feedback-textarea {
  width: 100%;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 14px;
  line-height: 1.6;
  resize: vertical;
  font-family: inherit;
  transition: border-color var(--transition);
  background: #fafbfc;
}

.feedback-textarea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(79, 110, 247, 0.1);
}

.char-count {
  text-align: right;
  font-size: 11px;
  color: var(--text-light);
  margin-top: 4px;
}

.submitted-body {
  text-align: center;
  padding-bottom: 24px;
}

/* 过渡动画 */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.25s ease;
}
.modal-enter-active .modal-card,
.modal-leave-active .modal-card {
  transition: transform 0.25s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}
.modal-enter-from .modal-card {
  transform: scale(0.9) translateY(20px);
}
.modal-leave-to .modal-card {
  transform: scale(0.95) translateY(10px);
}
</style>
