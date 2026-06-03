import 'dotenv/config'
import express from 'express'
import multer from 'multer'
import cors from 'cors'
import OpenAI from 'openai'
import pdf from 'pdf-parse'
import path from 'path'
import { fileURLToPath } from 'url'
import fs from 'fs'
import crypto from 'crypto'
import https from 'https'
import http from 'http'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const upload = multer({ storage: multer.memoryStorage() })

const app = express()
app.use(cors())
app.use(express.json({ limit: '10mb' }))

// DeepSeek client
const client = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY || 'sk-placeholder',
  baseURL: 'https://api.deepseek.com',
})

const MODEL = 'deepseek-chat'

// 辅助函数：将前端消息的 role 转为 DeepSeek API 兼容格式
function remapMessages(msgs) {
  return msgs
    .filter(m => m.role !== 'system') // 过滤掉系统警告消息
    .map(m => ({
      role: m.role === 'ai' ? 'assistant' : 'user',
      content: m.content,
    }))
}

// 辅助函数：从 AI 回复中安全解析 JSON
function parseJsonResponse(response) {
  const content = response.choices[0].message.content
  const jsonMatch = content.match(/\{[\s\S]*\}/)
  return JSON.parse(jsonMatch ? jsonMatch[0] : content)
}

// ============ 分析追踪系统 ============
const DATA_FILE = path.join(__dirname, '.analytics.json')
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123'

function loadAnalytics() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'))
    }
  } catch (e) { /* ignore */ }
  return {
    totalVisits: 0,
    totalInterviewsStarted: 0,
    totalInterviewsCompleted: 0,
    totalApiCalls: 0,
    totalTokensUsed: 0,
    dailyStats: {},
    hourlyStats: {},
    recentEvents: [],
    userRatings: [],      // [{ rating: 8, feedback: '...', time: '...' }]
  }
}

function saveAnalytics(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2))
  } catch (e) { /* ignore */ }
}

const analytics = loadAnalytics()

// 自动保存（每30秒）
setInterval(() => saveAnalytics(analytics), 30_000)

function today() {
  return new Date().toISOString().slice(0, 10)
}

function thisHour() {
  const d = new Date()
  return `${d.toISOString().slice(0, 13)}:00`
}

function trackVisit() {
  analytics.totalVisits++
  const day = today()
  if (!analytics.dailyStats[day]) analytics.dailyStats[day] = { visits: 0, interviewsStarted: 0, interviewsCompleted: 0, apiCalls: 0, tokens: 0 }
  analytics.dailyStats[day].visits++
  // 每小时统计
  const hour = thisHour()
  analytics.hourlyStats[hour] = (analytics.hourlyStats[hour] || 0) + 1
  saveAnalytics(analytics)
}

function trackInterviewStart() {
  analytics.totalInterviewsStarted++
  const day = today()
  if (!analytics.dailyStats[day]) analytics.dailyStats[day] = { visits: 0, interviewsStarted: 0, interviewsCompleted: 0, apiCalls: 0, tokens: 0 }
  analytics.dailyStats[day].interviewsStarted++
  addEvent('面试开始', '用户上传简历并开始模拟面试')
  saveAnalytics(analytics)
}

function trackInterviewComplete() {
  analytics.totalInterviewsCompleted++
  const day = today()
  if (!analytics.dailyStats[day]) analytics.dailyStats[day] = { visits: 0, interviewsStarted: 0, interviewsCompleted: 0, apiCalls: 0, tokens: 0 }
  analytics.dailyStats[day].interviewsCompleted++
  addEvent('面试完成', '用户完成一轮模拟面试并查看反馈')
  saveAnalytics(analytics)
}

function trackApiCall(tokens) {
  analytics.totalApiCalls++
  analytics.totalTokensUsed += tokens
  const day = today()
  if (!analytics.dailyStats[day]) analytics.dailyStats[day] = { visits: 0, interviewsStarted: 0, interviewsCompleted: 0, apiCalls: 0, tokens: 0 }
  analytics.dailyStats[day].apiCalls++
  analytics.dailyStats[day].tokens += tokens
  saveAnalytics(analytics)
}

function addEvent(type, detail) {
  analytics.recentEvents.unshift({
    id: Date.now(),
    type,
    detail,
    time: new Date().toISOString(),
  })
  if (analytics.recentEvents.length > 50) {
    analytics.recentEvents = analytics.recentEvents.slice(0, 50)
  }
}

// 访问追踪中间件
app.use((req, res, next) => {
  // 仅追踪页面访问（非 API 调用）
  if (!req.path.startsWith('/api') && req.method === 'GET') {
    trackVisit()
  }
  next()
})

// ============ Admin API ============

// 登录
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body
  if (password === ADMIN_PASSWORD) {
    const token = crypto.randomBytes(32).toString('hex')
    // 简单的内存 token 存储
    adminTokens.add(token)
    res.json({ success: true, token })
  } else {
    res.status(401).json({ error: '密码错误' })
  }
})

const adminTokens = new Set()

// 验证中间件
function requireAdmin(req, res, next) {
  const auth = req.headers.authorization
  if (!auth || !auth.startsWith('Bearer ') || !adminTokens.has(auth.slice(7))) {
    return res.status(401).json({ error: '未授权访问' })
  }
  next()
}

// 获取统计数据
app.get('/api/admin/stats', requireAdmin, (req, res) => {
  const days = 7
  const recentDays = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = d.toISOString().slice(0, 10)
    const dayData = analytics.dailyStats[key] || { visits: 0, interviewsStarted: 0, interviewsCompleted: 0, apiCalls: 0, tokens: 0 }
    recentDays.push({ date: key, ...dayData })
  }

  // 最近24小时的热力数据
  const recentHours = []
  for (let i = 23; i >= 0; i--) {
    const d = new Date()
    d.setHours(d.getHours() - i)
    const key = `${d.toISOString().slice(0, 13)}:00`
    recentHours.push({
      hour: `${String(d.getHours()).padStart(2, '0')}:00`,
      label: i === 0 ? '现在' : `${i}小时前`,
      count: analytics.hourlyStats[key] || 0,
    })
  }

  // 估算费用（DeepSeek 约 ¥1/百万token）
  const estimatedCost = ((analytics.totalTokensUsed / 1_000_000) * 1).toFixed(4)

  // 用户反馈统计
  const ratings = analytics.userRatings || []
  const avgRating = ratings.length > 0
    ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1)
    : 0
  const ratingDistribution = { '1-3': 0, '4-6': 0, '7-8': 0, '9-10': 0 }
  ratings.forEach(r => {
    if (r.rating <= 3) ratingDistribution['1-3']++
    else if (r.rating <= 6) ratingDistribution['4-6']++
    else if (r.rating <= 8) ratingDistribution['7-8']++
    else ratingDistribution['9-10']++
  })

  res.json({
    success: true,
    data: {
      totals: {
        visits: analytics.totalVisits,
        interviewsStarted: analytics.totalInterviewsStarted,
        interviewsCompleted: analytics.totalInterviewsCompleted,
        apiCalls: analytics.totalApiCalls,
        tokensUsed: analytics.totalTokensUsed,
        estimatedCost: parseFloat(estimatedCost),
        completionRate: analytics.totalInterviewsStarted > 0
          ? Math.round((analytics.totalInterviewsCompleted / analytics.totalInterviewsStarted) * 100)
          : 0,
        avgUserRating: parseFloat(avgRating),
        totalUserFeedbacks: ratings.length,
      },
      ratingDistribution,
      recentFeedbacks: ratings.slice(-10).reverse(),
      recentDays,
      recentHours,
      recentEvents: analytics.recentEvents.slice(0, 20),
    },
  })
})

// 提交用户反馈
app.post('/api/feedback/submit', (req, res) => {
  try {
    const { rating, feedback } = req.body
    if (!rating || rating < 1 || rating > 10) {
      return res.status(400).json({ error: '评分无效' })
    }
    analytics.userRatings.push({
      rating,
      feedback: (feedback || '').slice(0, 500),
      time: new Date().toISOString(),
    })
    // 只保留最近 200 条
    if (analytics.userRatings.length > 200) {
      analytics.userRatings = analytics.userRatings.slice(-200)
    }
    addEvent('用户反馈', `用户给出 ${rating}/10 分评价`)
    saveAnalytics(analytics)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: '提交失败：' + err.message })
  }
})

// 重置统计
app.post('/api/admin/reset', requireAdmin, (req, res) => {
  Object.assign(analytics, {
    totalVisits: 0,
    totalInterviewsStarted: 0,
    totalInterviewsCompleted: 0,
    totalApiCalls: 0,
    totalTokensUsed: 0,
    dailyStats: {},
    hourlyStats: {},
    recentEvents: [],
    userRatings: [],
  })
  saveAnalytics(analytics)
  res.json({ success: true, message: '统计数据已重置' })
})

// ============ API 路由 ============

// 1. 解析简历 + JD，开始面试
app.post('/api/parse-resume', upload.single('resume'), async (req, res) => {
  try {
    let resumeText = ''

    if (req.file) {
      const buffer = req.file.buffer
      if (req.file.mimetype === 'application/pdf' || req.file.originalname.endsWith('.pdf')) {
        const data = await pdf(buffer)
        resumeText = data.text
      } else if (req.file.mimetype === 'text/plain' || req.file.originalname.endsWith('.txt')) {
        resumeText = buffer.toString('utf-8')
      } else {
        return res.status(400).json({ error: '不支持的文件格式，请上传 PDF 或 TXT 文件' })
      }
    } else {
      return res.status(400).json({ error: '请上传简历文件' })
    }

    const jdText = req.body.jd || ''

    resumeText = resumeText.replace(/\n{3,}/g, '\n\n').trim()
    if (resumeText.length < 50) {
      return res.status(400).json({ error: '简历内容过短，请检查文件是否正确' })
    }

    const response = await client.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: `你是一位资深的 HR 面试官。你需要根据候选人的简历和岗位 JD 进行一场专业的模拟面试。

你的面试风格：
- 专业、友好，有亲和力
- 问题由浅入深，先了解基本情况，再深入专业技能
- 根据简历和 JD 的匹配度，有针对性地提问
- 每个回答后给出简要、建设性的反馈（1-2句话），然后问下一个问题
- 面试预计 8-12 个问题，覆盖：自我介绍、工作经历、专业技能、项目经验、行为面试、职业规划等

请严格按照以下 JSON 格式回复（不要输出其他内容）：
{
  "greeting": "开场白，介绍你自己并说明面试目的（50字以内）",
  "analysis": "对简历和JD匹配度的简要分析（80字以内）",
  "firstQuestion": "第一个面试问题"
}`
        },
        {
          role: 'user',
          content: `请分析以下简历和岗位 JD，准备开始面试。\n\n=== 简历内容 ===\n${resumeText.slice(0, 5000)}\n\n=== 岗位 JD ===\n${jdText.slice(0, 3000)}`
        }
      ],
      temperature: 0.8,
      max_tokens: 1500,
      stream: false,
    })

    // 追踪
    trackApiCall(response.usage?.total_tokens || 1500)
    trackInterviewStart()

    let result
    try {
      const content = response.choices[0].message.content
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      result = JSON.parse(jsonMatch ? jsonMatch[0] : content)
    } catch (e) {
      result = {
        greeting: '你好！我已经看过了你的简历和岗位要求，准备好开始模拟面试了吗？',
        analysis: '简历已解析完成。',
        firstQuestion: '请先简单介绍一下你自己。'
      }
    }

    res.json({
      success: true,
      resumeText: resumeText.slice(0, 8000),
      ...result
    })
  } catch (err) {
    console.error('解析简历出错:', err)
    res.status(500).json({ error: '解析简历失败：' + err.message })
  }
})

// 2. 面试对话
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, resumeText, jdText, totalQuestions = 10 } = req.body

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: '缺少对话历史' })
    }

    const currentCount = messages.filter(m => m.role === 'user').length
    const isLastQuestion = currentCount >= totalQuestions

    const systemPrompt = isLastQuestion
      ? `你是一位资深的 HR 面试官。面试已经进行了 ${currentCount} 轮，这是最后一个问题。问完之后请自然地收尾结束面试。

直接以面试官的口吻回复，就像真实面试对话一样。回复末尾加上 [结束] 标记。`
      : `你是一位资深的 HR 面试官，正在对候选人进行一场真实、自然的一对一模拟面试。现在正在进行第 ${currentCount + 1} 轮。

你的角色：
- 你就是面试官本人，用自然的口语化语言直接与候选人对话
- 像真实面试一样：候选人回答 → 你简短回应（如"了解""明白"）→ 自然抛出下一个问题
- 不需要打分，不需要点评，你的任务就是提问和推进面试
- 问题多样化，覆盖：自我介绍、工作经历、技能深度、项目难点、团队协作、问题解决、职业规划等
- 根据简历和JD的内容调整方向，不要重复已问过的问题
- 保持专业但友好，有亲和力

直接以面试官口吻回复，无需 JSON 格式包裹。`

    const response = await client.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `=== 简历摘要 ===\n${resumeText?.slice(0, 3000) || '无'}\n\n=== 岗位 JD ===\n${jdText?.slice(0, 2000) || '无'}\n\n=== 面试对话历史 ===\n请根据以上信息和对话历史，给出你的回复。` },
        ...remapMessages(messages.slice(-20))
      ],
      temperature: 0.8,
      max_tokens: 1000,
      stream: false,
    })

    trackApiCall(response.usage?.total_tokens || 1000)

    const content = response.choices[0].message.content
    const isComplete = content.includes('[结束]')
    const message = content.replace(/\[结束\]/g, '').trim()

    res.json({ success: true, message, isComplete })
  } catch (err) {
    console.error('对话出错:', err)
    res.status(500).json({ error: '对话失败：' + err.message })
  }
})

// 3. 生成面试反馈报告
app.post('/api/feedback', async (req, res) => {
  try {
    const { messages, resumeText, jdText } = req.body

    const response = await client.chat.completions.create({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: `你是一位资深的 HR 面试官。请根据候选人的简历、岗位JD和整场面试的表现，生成一份详细的中文面试反馈报告。

请严格按照以下 JSON 格式回复（不要输出其他内容）：
{
  "overallScore": 7.5,
  "summary": "整体评价（100字左右）",
  "dimensions": [
    { "name": "沟通表达", "score": 7, "comment": "评价内容" },
    { "name": "专业技能", "score": 8, "comment": "评价内容" },
    { "name": "岗位匹配度", "score": 7, "comment": "评价内容" },
    { "name": "应变能力", "score": 6, "comment": "评价内容" },
    { "name": "综合素质", "score": 8, "comment": "评价内容" }
  ],
  "qaReview": [
    { "question": "面试官问题", "answer": "候选人回答摘要", "comment": "AI点评和建议" }
  ],
  "strengths": ["优点1", "优点2", "优点3"],
  "weaknesses": ["待改进1", "待改进2", "待改进3"],
  "suggestions": ["具体建议1", "具体建议2", "具体建议3", "具体建议4"],
  "conclusion": "总结鼓励语（50字以内）"
}`
        },
        {
          role: 'user',
          content: `=== 简历 ===\n${resumeText?.slice(0, 3000) || '无'}\n\n=== 岗位 JD ===\n${jdText?.slice(0, 2000) || '无'}\n\n=== 面试对话记录 ===\n${JSON.stringify(remapMessages(messages), null, 2)}\n\n请生成面试反馈报告。`
        }
      ],
      temperature: 0.7,
      max_tokens: 3000,
      stream: false,
    })

    trackApiCall(response.usage?.total_tokens || 3000)
    trackInterviewComplete()

    let result
    try {
      const content = response.choices[0].message.content
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      result = JSON.parse(jsonMatch ? jsonMatch[0] : content)
    } catch (e) {
      result = {
        overallScore: 7,
        summary: '面试完成。请查看下方的详细评价。',
        dimensions: [],
        qaReview: [],
        strengths: ['完成面试'],
        weaknesses: [],
        suggestions: ['多参加模拟面试积累经验'],
        conclusion: '感谢你的参与，继续加油！'
      }
    }

    res.json({ success: true, ...result })
  } catch (err) {
    console.error('生成反馈出错:', err)
    res.status(500).json({ error: '生成反馈失败：' + err.message })
  }
})

// ============ 生产环境：服务前端静态文件 ============
const DIST = path.join(__dirname, 'dist')
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST))
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(DIST, 'index.html'))
    }
  })
}

// ============ HTTPS 证书（仅本地）============
const CERT_DIR = path.join(__dirname)
const KEY_PATH = path.join(CERT_DIR, '.cert.key')
const CERT_PATH = path.join(CERT_DIR, '.cert.crt')

// ============ 启动：自动识别本地/云端 ============
const HOST = '0.0.0.0'
// 云端平台（Render）会设置 process.env.PORT，本地则不设
const IS_CLOUD = !!process.env.RENDER || !!process.env.RAILWAY || !!process.env.FLY_APP_NAME

// 获取本机 IP（仅本地需要）
let localIP = ''
if (!IS_CLOUD) {
  const osMod = await import('os')
  const nets = osMod.networkInterfaces()
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254')) {
        localIP = net.address
        break
      }
    }
    if (localIP) break
  }
}

async function startLocal() {
  const HTTP_PORT = process.env.HTTP_PORT || 3000
  const HTTPS_PORT = process.env.HTTPS_PORT || 3443

  // 自动生成证书
  if (!fs.existsSync(KEY_PATH) || !fs.existsSync(CERT_PATH)) {
    console.log('🔐 正在生成 SSL 证书...')
    try {
      const { execSync } = await import('child_process')
      execSync(
        `openssl req -x509 -nodes -days 3650 -newkey rsa:2048 ` +
        `-keyout "${KEY_PATH}" -out "${CERT_PATH}" ` +
        `-subj "//CN=localhost"`,
        { cwd: CERT_DIR, stdio: 'pipe' }
      )
    } catch (e) { /* 证书生成失败降级为纯 HTTP */ }
  }

  // HTTP
  http.createServer(app).listen(HTTP_PORT, HOST, () => {
    console.log(`\n🚀 面试服务已启动`)
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
    console.log(`  💻 PC 端：http://localhost:${HTTP_PORT}`)
    if (localIP) console.log(`  📱 手机：http://${localIP}:${HTTP_PORT}`)
    console.log(`  📊 后台：http://localhost:${HTTP_PORT}/#/admin`)
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`)
  })

  // HTTPS（手机语音用）
  if (fs.existsSync(KEY_PATH) && fs.existsSync(CERT_PATH) && localIP) {
    try {
      const sslOpts = { key: fs.readFileSync(KEY_PATH), cert: fs.readFileSync(CERT_PATH) }
      https.createServer(sslOpts, app).listen(HTTPS_PORT, HOST, () => {
        console.log(`\n🔐 HTTPS（手机语音）：https://${localIP}:${HTTPS_PORT}`)
        console.log(`   📱 先点"高级"→"继续前往"再使用`)
      })
    } catch (e) { console.warn('⚠️ 证书读取失败') }
  }
}

async function startCloud() {
  const PORT = process.env.PORT || 3000
  http.createServer(app).listen(PORT, HOST, () => {
    console.log(`\n🚀 面试服务已部署上线（云端）`)
    console.log(`   ✅ HTTPS 由平台自动提供，手机语音可用`)
  })
}

// 启动
if (IS_CLOUD) {
  startCloud()
} else {
  startLocal()
}
