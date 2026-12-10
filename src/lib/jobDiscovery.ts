import { formatCriteriaForCopy } from './evaluation'
import type { JobLead, UserProfile } from '../types'

interface RemotiveJob {
  id: number
  url: string
  title: string
  company_name: string
  category?: string
  tags?: string[]
  candidate_required_location?: string
  salary?: string
  description?: string
  publication_date?: string
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractKeywordsFromProfile(profile: UserProfile): string[] {
  const raw: string[] = []
  for (const skill of profile.skills) {
    if (skill.trim()) raw.push(skill.trim())
  }
  if (profile.headline.trim()) {
    const parts = profile.headline
      .split(/[\/／・,、\s]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2)
    raw.push(...parts)
  }
  return Array.from(new Set(raw)).slice(0, 8)
}

export function buildSearchQuery(profile: UserProfile, customQuery?: string): string {
  if (customQuery && customQuery.trim()) return customQuery.trim()
  const keywords = extractKeywordsFromProfile(profile)
  // Prefer English/ASCII tokens for global job feeds, fallback to first 2 keywords
  const asciiTokens = keywords.filter((k) => /[a-zA-Z]{2,}/.test(k))
  if (asciiTokens.length > 0) return asciiTokens.slice(0, 2).join(' ')
  if (profile.summary.includes('プロダクト') || profile.headline.includes('プロダクト')) {
    return 'product'
  }
  if (profile.summary.includes('エンジニア') || profile.headline.includes('エンジニア')) {
    return 'engineer'
  }
  if (profile.summary.includes('デザイン') || profile.headline.includes('デザイン')) {
    return 'design'
  }
  return 'AI product'
}

function scoreLeadAgainstProfile(
  title: string,
  description: string,
  tags: string[],
  location: string,
  profile: UserProfile
): { score: number; reasons: string[] } {
  const haystack = `${title} ${description} ${tags.join(' ')} ${location}`.toLowerCase()
  const reasons: string[] = []
  let score = 62

  const matchedSkills: string[] = []
  for (const skill of profile.skills) {
    const tokens = skill
      .toLowerCase()
      .split(/[\/／\s]+/)
      .filter((t) => t.length >= 2)
    if (tokens.some((t) => haystack.includes(t))) {
      matchedSkills.push(skill)
    }
  }

  if (matchedSkills.length > 0) {
    score += Math.min(24, matchedSkills.length * 10)
    reasons.push(`スキル「${matchedSkills.slice(0, 2).join('・')}」と関連`)
  }

  const wantsRemote =
    profile.values.includes('リモート') || profile.values.toLowerCase().includes('remote')
  if (wantsRemote && (location.toLowerCase().includes('remote') || location.toLowerCase().includes('worldwide') || location.includes('リモート'))) {
    score += 8
    reasons.push('希望軸の「リモート勤務」に合致')
  }

  if (haystack.includes('ai') && (profile.summary.includes('AI') || profile.headline.includes('AI'))) {
    score += 6
    reasons.push('AI活用の方向性と一致')
  }

  if (reasons.length === 0) {
    reasons.push('検索キーワード・職種領域からピックアップ')
  }

  return { score: Math.min(98, score), reasons }
}

export async function fetchPublicRemoteJobs(
  profile: UserProfile,
  customQuery?: string
): Promise<JobLead[]> {
  const query = buildSearchQuery(profile, customQuery)
  const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=12`
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`公開求人フィードの取得に失敗しました (${res.status})`)
  }
  const data = (await res.json()) as { jobs?: RemotiveJob[] }
  const list = data.jobs ?? []
  const now = new Date().toISOString()

  return list.slice(0, 10).map((item) => {
    const cleanDesc = stripHtml(item.description ?? '').slice(0, 420)
    const tags = Array.isArray(item.tags) ? item.tags.slice(0, 4) : []
    const location = item.candidate_required_location || 'Remote'
    const { score, reasons } = scoreLeadAgainstProfile(
      item.title,
      cleanDesc,
      tags,
      location,
      profile
    )

    return {
      id: `remotive-${item.id}`,
      company: item.company_name || 'Unknown Company',
      role: item.title || 'Open Role',
      location,
      salaryRange: item.salary || '',
      url: item.url || '',
      source: 'Remotive 公開求人',
      tags: tags.length > 0 ? tags : item.category ? [item.category] : ['Remote'],
      description: cleanDesc,
      matchScore: score,
      matchReasons: reasons,
      decision: 'pending',
      discoveredAt: now,
    }
  })
}

export interface CuratedJobSiteLink {
  name: string
  description: string
  url: string
}

export function buildCuratedJobBoardLinks(
  profile: UserProfile,
  customQuery?: string
): CuratedJobSiteLink[] {
  const keywords = customQuery?.trim()
    ? customQuery.trim()
    : extractKeywordsFromProfile(profile).slice(0, 2).join(' ') || 'プロダクト企画 AI'
  const q = encodeURIComponent(keywords)

  return [
    {
      name: 'Wantedly',
      description: '共感・カルチャー重視でカジュアル面談から探す',
      url: `https://www.wantedly.com/projects?keywords=${q}`,
    },
    {
      name: 'Green',
      description: 'IT・Web系の自社プロダクト企業を探す',
      url: `https://www.green-japan.com/search?key=${q}`,
    },
    {
      name: 'LinkedIn Jobs',
      description: '外資・グローバル・リモート求人を広く探す',
      url: `https://www.linkedin.com/jobs/search/?keywords=${q}`,
    },
    {
      name: 'Indeed 日本',
      description: '幅広い職種・条件の求人を横断検索',
      url: `https://jp.indeed.com/jobs?q=${q}`,
    },
    {
      name: 'YOUTRUST',
      description: '副業・転職・カジュアルなつながりから探す',
      url: `https://youtrust.jp/jobs?q=${q}`,
    },
  ]
}

export function buildAiDiscoveryPrompt(
  profile: UserProfile,
  directionNote: string
): string {
  return [
    'あなたはキャリアリサーチャーです。私のCV（経歴・強み）と興味・方向性をもとに、応募を検討すべき求人の方向性と具体的な候補企業・ポジション案を提案してください。',
    '',
    '## 私のプロフィール・CV',
    profile.headline ? `肩書き・領域: ${profile.headline}` : '',
    profile.summary ? `経歴・強み:\n${profile.summary}` : '',
    profile.skills.length > 0 ? `スキル: ${profile.skills.join(', ')}` : '',
    profile.highlights ? `主な実績:\n${profile.highlights}` : '',
    profile.values ? `大事にしたい軸・働き方:\n${profile.values}` : '',
    profile.evaluationCriteria?.length
      ? formatCriteriaForCopy(profile.evaluationCriteria)
      : '',
    profile.cvText?.trim()
      ? `添付CV（${profile.cvFileName || 'CV'}）:\n${profile.cvText.trim().slice(0, 5000)}`
      : '',
    directionNote.trim() ? `\n## 今回とくに探したい方向性\n${directionNote.trim()}` : '',
    '',
    '## 出力してほしい形式',
    '以下のJSON配列のみを出力してください（説明文は不要です）。5件提案してください。',
    '```json',
    '[',
    '  {',
    '    "company": "企業名（実在する注目企業や狙い目企業）",',
    '    "role": "おすすめポジション名",',
    '    "location": "フルリモート / 東京など",',
    '    "salaryRange": "想定レンジ（わかる範囲）",',
    '    "url": "採用ページURLまたは検索しやすい公式URL",',
    '    "tags": ["タグ1", "タグ2"],',
    '    "description": "このポジションで何ができそうか（100字程度）",',
    '    "matchScore": 88,',
    '    "matchReasons": ["CVのどの点と合うか", "興味・軸のどの点と合うか"]',
    '  }',
    ']',
    '```',
  ]
    .filter(Boolean)
    .join('\n')
}

export function parseAiLeadsFromText(rawText: string): JobLead[] {
  const jsonMatch = rawText.match(/\[[\s\S]*\]/)
  if (!jsonMatch) return []
  try {
    const parsed = JSON.parse(jsonMatch[0]) as Array<Record<string, unknown>>
    if (!Array.isArray(parsed)) return []
    const now = new Date().toISOString()
    return parsed
      .filter((item) => item && typeof item.company === 'string' && typeof item.role === 'string')
      .map((item, idx) => ({
        id: `ai-lead-${Date.now()}-${idx}`,
        company: String(item.company),
        role: String(item.role),
        location: typeof item.location === 'string' ? item.location : '',
        salaryRange: typeof item.salaryRange === 'string' ? item.salaryRange : '',
        url: typeof item.url === 'string' ? item.url : '',
        source: 'AIおすすめ提案',
        tags: Array.isArray(item.tags) ? item.tags.map(String).slice(0, 5) : [],
        description: typeof item.description === 'string' ? item.description : '',
        matchScore:
          typeof item.matchScore === 'number'
            ? Math.max(50, Math.min(99, Math.round(item.matchScore)))
            : 85,
        matchReasons: Array.isArray(item.matchReasons)
          ? item.matchReasons.map(String)
          : ['AIがCVと軸から提案'],
        decision: 'pending' as const,
        discoveredAt: now,
      }))
  } catch {
    return []
  }
}
