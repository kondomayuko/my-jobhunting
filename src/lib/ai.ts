import { formatCriteriaForCopy } from './evaluation'
import type {
  AiSettings,
  AiTemplateId,
  DraftLanguage,
  JobApplication,
  UserProfile,
} from '../types'

export interface AiTemplateMeta {
  id: AiTemplateId
  label: string
  shortDesc: string
  defaultTitle: string
}

export const AI_TEMPLATES: AiTemplateMeta[] = [
  {
    id: 'motivation',
    label: '志望動機ドラフト',
    shortDesc: '自分の軸と求人の接点から自然な志望動機を作成',
    defaultTitle: '志望動機ドラフト',
  },
  {
    id: 'cover_letter',
    label: 'カバーレター',
    shortDesc: '応募メッセージ・英文カバーレターを簡潔に作成',
    defaultTitle: 'カバーレター',
  },
  {
    id: 'interview_qa',
    label: '想定面接Q&A',
    shortDesc: '聞かれそうな質問5選と回答の方向性を整理',
    defaultTitle: '想定面接Q&A',
  },
  {
    id: 'reverse_questions',
    label: '逆質問リスト',
    shortDesc: '自分の軸を確かめるための良い逆質問を提案',
    defaultTitle: '逆質問リスト',
  },
  {
    id: 'fit_analysis',
    label: 'マッチ度・強み整理',
    shortDesc: 'アピールすべき点と確認しておきたいギャップを整理',
    defaultTitle: 'マッチ度・強み整理',
  },
]

export function buildPrompt(params: {
  template: AiTemplateId
  language: DraftLanguage
  profile: UserProfile
  job: JobApplication
  extraInstruction: string
}): string {
  const { template, language, profile, job, extraInstruction } = params
  const langInstruction =
    language === 'en'
      ? 'Output in natural, concise, professional English.'
      : '自然で誠実な日本語で出力してください。過度にかしこまりすぎず、自分の言葉として使いやすいトーンにしてください。'

  const taskMap: Record<AiTemplateId, string> = {
    motivation:
      language === 'en'
        ? 'Write a compelling "Why this company & role" statement (around 200-250 words) connecting my background and values with the job.'
        : '以下のプロフィールと求人情報をもとに、300〜400字程度の志望動機ドラフトを作成してください。経歴の具体的な接点と、惹かれたポイントを自然につなげてください。',
    cover_letter:
      language === 'en'
        ? 'Write a focused cover letter under 280 words. Avoid clichés and highlight concrete impact relevant to the role.'
        : '応募フォームやメールにそのまま使いやすいカバーレター（400〜500字程度）を作成してください。冒頭の挨拶、活かせる強み、この企業に応募する理由、結びを簡潔にまとめてください。',
    interview_qa:
      language === 'en'
        ? 'List 5 likely interview questions for this specific role and suggest concise talking points based on my background.'
        : 'このポジションの面接で聞かれそうな質問を5つ挙げ、それぞれの意図と、私の経歴を活かした回答の骨子（箇条書き）を提案してください。',
    reverse_questions:
      language === 'en'
        ? 'Suggest 5 thoughtful questions I can ask the interviewer to verify alignment with my values and stand out positively.'
        : '面接やカジュアル面談で使える逆質問を5つ提案してください。「自分が大事にしたい軸」を確認でき、かつ相手にも好印象を与える質問にしてください。',
    fit_analysis:
      language === 'en'
        ? 'Analyze the fit between my profile and this role: (1) Top 3 strengths to emphasize, (2) Potential gaps or questions to clarify, (3) One encouraging tip for preparing.'
        : '私のプロフィールとこの求人のマッチ度を整理してください。①一番アピールすべき強み3点、②事前に確認・補強しておくと安心な点、③楽しく準備を進めるためのワンポイントアドバイス、の3部構成でお願いします。',
  }

  const profileBlock = [
    profile.headline ? `肩書き・目指す領域: ${profile.headline}` : '',
    profile.summary ? `経歴・強み:\n${profile.summary}` : '',
    profile.skills.length > 0 ? `スキル: ${profile.skills.join(', ')}` : '',
    profile.highlights ? `主な実績・エピソード:\n${profile.highlights}` : '',
    profile.values ? `大事にしたい就活の軸:\n${profile.values}` : '',
    profile.evaluationCriteria?.length
      ? formatCriteriaForCopy(profile.evaluationCriteria)
      : '',
    profile.cvText?.trim()
      ? `添付CV（${profile.cvFileName || 'CV'}）:\n${profile.cvText.trim().slice(0, 6000)}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  const jobBlock = [
    `企業名: ${job.company}`,
    `職種: ${job.role}`,
    job.location ? `勤務形態・場所: ${job.location}` : '',
    job.jobDescription ? `求人内容:\n${job.jobDescription}` : '',
    job.whyInterested ? `自分が惹かれたポイント:\n${job.whyInterested}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  return [
    'あなたは温かく的確なキャリアコーチ兼ライターです。',
    langInstruction,
    '',
    '## お願いしたいこと',
    taskMap[template],
    extraInstruction.trim() ? `\n追加リクエスト:\n${extraInstruction.trim()}` : '',
    '',
    '## 応募先情報',
    jobBlock || '（未入力）',
    '',
    '## 私のプロフィール',
    profileBlock || '（未入力）',
  ]
    .filter((line) => line !== undefined)
    .join('\n')
}

export async function generateWithUserAi(
  settings: AiSettings,
  prompt: string
): Promise<string> {
  const apiKey = settings.apiKey.trim()
  if (!apiKey) {
    throw new Error('APIキーが設定されていません。設定画面から自分のAPIキーを入力するか、「プロンプトをコピー」をお使いください。')
  }

  if (settings.provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: settings.model,
        max_tokens: 1400,
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    if (!res.ok) {
      const errBody = await res.text().catch(() => '')
      throw new Error(`Anthropic APIエラー (${res.status}): ${errBody.slice(0, 200)}`)
    }
    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>
    }
    const text = json.content
      ?.filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('\n')
    if (!text) throw new Error('AIから空の応答が返りました。')
    return text.trim()
  }

  if (settings.provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    if (!res.ok) {
      const errBody = await res.text().catch(() => '')
      throw new Error(`OpenAI APIエラー (${res.status}): ${errBody.slice(0, 200)}`)
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const text = json.choices?.[0]?.message?.content
    if (!text) throw new Error('AIから空の応答が返りました。')
    return text.trim()
  }

  // Gemini
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    settings.model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  })
  if (!res.ok) {
    const errBody = await res.text().catch(() => '')
    throw new Error(`Gemini APIエラー (${res.status}): ${errBody.slice(0, 200)}`)
  }
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  const text = json.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('\n')
  if (!text) throw new Error('AIから空の応答が返りました。')
  return text.trim()
}
