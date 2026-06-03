const BASE_URL = '/api'

/**
 * 上传简历 PDF + JD，开始面试
 */
export async function parseResume(resumeFile, jdText) {
  const formData = new FormData()
  formData.append('resume', resumeFile)
  formData.append('jd', jdText)

  const res = await fetch(`${BASE_URL}/parse-resume`, {
    method: 'POST',
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error || '上传失败')
  }

  return res.json()
}

/**
 * 发送面试对话消息，获取 AI 回复
 */
export async function sendMessage({ messages, resumeText, jdText, totalQuestions }) {
  const res = await fetch(`${BASE_URL}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, resumeText, jdText, totalQuestions }),
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error || '请求失败')
  }

  return res.json()
}

/**
 * 生成面试反馈报告
 */
export async function generateFeedback({ messages, resumeText, jdText }) {
  const res = await fetch(`${BASE_URL}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, resumeText, jdText }),
  })

  if (!res.ok) {
    const err = await res.json()
    throw new Error(err.error || '反馈生成失败')
  }

  return res.json()
}
