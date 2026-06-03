<template>
  <div class="chat-message" :class="role">
    <div class="chat-avatar">
      {{ role === 'ai' ? '🤖' : '👤' }}
    </div>
    <div>
      <div class="chat-bubble">{{ message.content }}</div>
      <div class="chat-time">{{ formatTime(message.timestamp) }}</div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  message: {
    type: Object,
    required: true,
  },
  role: {
    type: String,
    required: true,
    validator: v => ['ai', 'user'].includes(v),
  },
})

function formatTime(ts) {
  const d = new Date(ts)
  return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}
</script>
