import type { JobApplication, JobLead } from '../types'

export interface ParsedJobCandidate {
  tempId: string
  company: string
  role: string
  url: string
  location: string
  salaryRange: string
  description: string
  tags: string[]
  deadline?: string
  isExpired?: boolean
}

export type DuplicateKind = 'existing-job' | 'existing-lead' | 'in-batch'

export interface ReviewedJobCandidate extends ParsedJobCandidate {
  duplicateKind?: DuplicateKind
  duplicateReason?: string
  selected: boolean
}

export function normalizeCompanyOrRole(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u3000\s]+/g, ' ')
    .replace(/株式会社|（株）|\(株\)|有限会社|合同会社/g, '')
    .replace(/\b(inc\.?|llc\.?|ltd\.?|corp\.?|co\.?,?\s*ltd\.?)\b/gi, '')
    .replace(/[「」『』【】()（）\[\]・\-—–_.,/／]/g, '')
    .replace(/\s+/g, '')
    .trim()
}

export function normalizeUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''
  try {
    const parsed = new URL(trimmed)
    const keysToDelete: string[] = []
    parsed.searchParams.forEach((_, key) => {
      if (key.toLowerCase().startsWith('utm_') || key === 'ref' || key === 'source') {
        keysToDelete.push(key)
      }
    })
    keysToDelete.forEach((k) => parsed.searchParams.delete(k))
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
    const path = parsed.pathname.replace(/\/+$/, '')
    const search = parsed.searchParams.toString()
    return `${host}${path}${search ? `?${search}` : ''}`
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '')
  }
}

function extractUrlFromText(text: string): { url: string; rest: string } {
  // Markdown link [label](https://...)
  const mdLink = text.match(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/)
  if (mdLink) {
    return {
      url: mdLink[2],
      rest: text.replace(mdLink[0], mdLink[1]).trim(),
    }
  }
  const plainUrl = text.match(/https?:\/\/[^\s)）\]>」』,、]+/)
  if (plainUrl) {
    return {
      url: plainUrl[0],
      rest: text.replace(plainUrl[0], '').trim(),
    }
  }
  return { url: '', rest: text }
}

function cleanCell(val: string): string {
  return val
    .replace(/\*\*/g, '')
    .replace(/^["']|["']$/g, '')
    .trim()
}

function tryParseJson(rawText: string): ParsedJobCandidate[] | null {
  const match = rawText.match(/\[[\s\S]*\]/)
  if (!match) return null
  try {
    const arr = JSON.parse(match[0]) as Array<Record<string, unknown>>
    if (!Array.isArray(arr) || arr.length === 0) return null
    const items: ParsedJobCandidate[] = []
    arr.forEach((obj, idx) => {
      if (!obj || typeof obj !== 'object') return
      const company = String(
        obj.company ?? obj.company_name ?? obj['企業名'] ?? obj['会社名'] ?? ''
      ).trim()
      const role = String(
        obj.role ?? obj.title ?? obj.position ?? obj['職種'] ?? obj['ポジション'] ?? ''
      ).trim()
      if (!company && !role) return
      items.push({
        tempId: `cand-json-${idx}`,
        company: company || '企業名未設定',
        role: role || 'ポジション未定',
        url: String(obj.url ?? obj.link ?? obj['URL'] ?? '').trim(),
        location: String(obj.location ?? obj['勤務地'] ?? obj['場所'] ?? '').trim(),
        salaryRange: String(obj.salaryRange ?? obj.salary ?? obj['年収'] ?? '').trim(),
        description: String(
          obj.description ?? obj.memo ?? obj.notes ?? obj.why ?? obj['メモ'] ?? obj['概要'] ?? ''
        ).trim(),
        tags: Array.isArray(obj.tags) ? obj.tags.map(String).slice(0, 5) : [],
      })
    })
    return items.length > 0 ? items : null
  } catch {
    return null
  }
}

type ColumnRole = 'company' | 'role' | 'url' | 'location' | 'salary' | 'description' | 'tags'

function detectColumnRoles(headers: string[]): Record<number, ColumnRole> {
  const map: Record<number, ColumnRole> = {}
  headers.forEach((raw, idx) => {
    const h = raw.toLowerCase().trim()
    if (/企業|会社|company|org/.test(h)) map[idx] = 'company'
    else if (/職種|ポジション|role|title|position|求人/.test(h)) map[idx] = 'role'
    else if (/url|link|リンク/.test(h)) map[idx] = 'url'
    else if (/勤務|場所|location|remote|リモート|働き方/.test(h)) map[idx] = 'location'
    else if (/年収|給与|salary|報酬/.test(h)) map[idx] = 'salary'
    else if (/タグ|tag/.test(h)) map[idx] = 'tags'
    else if (/メモ|概要|理由|特徴|note|desc|summary|マッチ/.test(h)) map[idx] = 'description'
  })
  return map
}

function tryParseMarkdownTable(rawText: string): ParsedJobCandidate[] | null {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.includes('|'))

  if (lines.length < 2) return null

  const splitRow = (line: string) =>
    line
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim())

  const sepIdx = lines.findIndex((l) => /^\|?[\s:-]+\|[\s|:-]+$/.test(l))
  if (sepIdx <= 0) return null

  const headerCells = splitRow(lines[sepIdx - 1])
  const colMap = detectColumnRoles(headerCells)
  const hasCompanyOrRole = Object.values(colMap).some((v) => v === 'company' || v === 'role')

  const dataRows = lines.slice(sepIdx + 1)
  const items: ParsedJobCandidate[] = []

  dataRows.forEach((line, idx) => {
    const cells = splitRow(line)
    if (cells.every((c) => !c)) return

    let company = ''
    let role = ''
    let url = ''
    let location = ''
    let salaryRange = ''
    let description = ''
    let tags: string[] = []

    if (hasCompanyOrRole) {
      cells.forEach((cell, cIdx) => {
        const extracted = extractUrlFromText(cell)
        if (extracted.url && !url) url = extracted.url
        const cleaned = cleanCell(extracted.rest || cell)
        const roleType = colMap[cIdx]
        if (roleType === 'company') company = cleaned
        else if (roleType === 'role') role = cleaned
        else if (roleType === 'url') url = extracted.url || cleaned
        else if (roleType === 'location') location = cleaned
        else if (roleType === 'salary') salaryRange = cleaned
        else if (roleType === 'tags') {
          tags = cleaned
            .split(/[,、\s#]+/)
            .map((t) => t.trim())
            .filter(Boolean)
        } else if (roleType === 'description') {
          description = description ? `${description} / ${cleaned}` : cleaned
        }
      })
    } else {
      // Fallback positional: col 0 = company, col 1 = role, rest = url/desc
      company = cleanCell(cells[0] ?? '')
      role = cleanCell(cells[1] ?? '')
      cells.slice(2).forEach((cell) => {
        const extracted = extractUrlFromText(cell)
        if (extracted.url && !url) url = extracted.url
        const cleaned = cleanCell(extracted.rest)
        if (cleaned) description = description ? `${description} / ${cleaned}` : cleaned
      })
    }

    if (!company && !role) return
    items.push({
      tempId: `cand-md-${idx}`,
      company: company || '企業名未設定',
      role: role || 'ポジション未定',
      url,
      location,
      salaryRange,
      description,
      tags,
    })
  })

  return items.length > 0 ? items : null
}

function tryParseDelimited(rawText: string): ParsedJobCandidate[] | null {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return null

  const delimiter = lines[0].includes('\t') ? '\t' : lines[0].includes(',') ? ',' : null
  if (!delimiter) return null

  const headers = lines[0].split(delimiter).map(cleanCell)
  const colMap = detectColumnRoles(headers)
  if (!Object.values(colMap).some((v) => v === 'company' || v === 'role')) {
    return null
  }

  const items: ParsedJobCandidate[] = []
  lines.slice(1).forEach((line, idx) => {
    const cells = line.split(delimiter).map(cleanCell)
    let company = ''
    let role = ''
    let url = ''
    let location = ''
    let salaryRange = ''
    let description = ''
    let tags: string[] = []

    cells.forEach((cell, cIdx) => {
      const extracted = extractUrlFromText(cell)
      if (extracted.url && !url) url = extracted.url
      const val = extracted.rest || cell
      const r = colMap[cIdx]
      if (r === 'company') company = val
      else if (r === 'role') role = val
      else if (r === 'url') url = extracted.url || val
      else if (r === 'location') location = val
      else if (r === 'salary') salaryRange = val
      else if (r === 'description') description = val
      else if (r === 'tags') {
        tags = val
          .split(/[;、\s#]+/)
          .map((t) => t.trim())
          .filter(Boolean)
      }
    })

    if (!company && !role) return
    items.push({
      tempId: `cand-csv-${idx}`,
      company: company || '企業名未設定',
      role: role || 'ポジション未定',
      url,
      location,
      salaryRange,
      description,
      tags,
    })
  })

  return items.length > 0 ? items : null
}

function parseBulletOrFreeformList(rawText: string): ParsedJobCandidate[] {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const items: ParsedJobCandidate[] = []
  let current: ParsedJobCandidate | null = null

  const pushCurrent = () => {
    if (current && (current.company || current.role)) {
      items.push(current)
    }
    current = null
  }

  lines.forEach((rawLine, idx) => {
    // Skip heading lines like "## おすすめ求人"
    if (/^#{1,6}\s+/.test(rawLine) && !rawLine.includes('http')) {
      return
    }

    const isTopItem = /^([-*•・]|\d+[.)．、])\s+/.test(rawLine)
    const isSubDetail =
      /^(URL|リンク|勤務|場所|年収|給与|メモ|理由|概要|特徴|職種|ポジション)\s*[:：]/i.test(
        rawLine.replace(/^[-*•・]\s+/, '')
      )

    if (isSubDetail && current) {
      const cleaned = rawLine.replace(/^[-*•・]\s+/, '')
      const { url, rest } = extractUrlFromText(cleaned)
      if (url && !current.url) current.url = url
      const [label, ...valueParts] = rest.split(/[:：]/)
      const value = cleanCell(valueParts.join(':'))
      if (/職種|ポジション/i.test(label) && value) current.role = value
      else if (/勤務|場所/i.test(label) && value) current.location = value
      else if (/年収|給与/i.test(label) && value) current.salaryRange = value
      else if (/URL|リンク/i.test(label) && url) current.url = url
      else if (value) {
        current.description = current.description
          ? `${current.description} / ${value}`
          : value
      }
      return
    }

    if (isTopItem || !current) {
      pushCurrent()
      const withoutMarker = rawLine.replace(/^([-*•・]|\d+[.)．、])\s+/, '')
      const { url, rest } = extractUrlFromText(withoutMarker)
      const cleaned = cleanCell(rest).replace(/[()（）]\s*$/, '').trim()

      // Split into company and role using common separators: " / ", " - ", " — ", " | ", "：", ":"
      const sepMatch = cleaned.match(/^(.+?)(?:\s*[\/／|—–]\s*|\s+-\s+|[:：]\s*)(.+)$/)
      let company = cleaned
      let role = 'ポジション未定'
      let description = ''

      if (sepMatch) {
        company = cleanCell(sepMatch[1])
        const right = cleanCell(sepMatch[2])
        const secondSep = right.match(/^(.+?)(?:\s*[\/／|—–]\s*|\s+-\s+)(.+)$/)
        if (secondSep) {
          role = cleanCell(secondSep[1])
          description = cleanCell(secondSep[2])
        } else {
          role = right
        }
      }

      if (!company) return

      current = {
        tempId: `cand-list-${idx}`,
        company,
        role,
        url,
        location: '',
        salaryRange: '',
        description,
        tags: [],
      }
    } else if (current) {
      const { url, rest } = extractUrlFromText(rawLine)
      if (url && !current.url) current.url = url
      const cleaned = cleanCell(rest)
      if (cleaned) {
        current.description = current.description
          ? `${current.description} / ${cleaned}`
          : cleaned
      }
    }
  })

  pushCurrent()
  return items
}

const CARD_CHROME_LINE_RE =
  /^(おすすめ|求人を開く\s*↗?|応募先に入れる|詳細を見る|応募する|気になる|保存する|スキップ|\d{1,2}\/\d{1,2}\s*発見)$/

const GLUED_CATEGORY_TAGS = [
  '国際機関',
  'クリプト',
  'フィンテック',
  'スタートアップ',
  'ヘルスケア',
  'コンサル',
  'Web3',
  'SaaS',
  '教育',
  '外資',
]

function splitGluedCompanyAndTag(rawHeader: string): { company: string; tag?: string } {
  const trimmed = rawHeader.trim()

  // Handle "OpenAIAI" -> "OpenAI" + "AI"
  if (trimmed.endsWith('AIAI')) {
    return { company: trimmed.slice(0, -2).trim(), tag: 'AI' }
  }

  for (const tag of GLUED_CATEGORY_TAGS) {
    if (trimmed.endsWith(tag) && trimmed.length > tag.length) {
      return {
        company: trimmed.slice(0, -tag.length).trim(),
        tag,
      }
    }
  }

  // Handle glued "AI" suffix like "AnthropicAI", "NotionAI", "CursorAI"
  // Avoid stripping standalone "OpenAI" or "xAI"
  if (
    trimmed.endsWith('AI') &&
    trimmed.length > 3 &&
    !/^(OpenAI|xAI)$/i.test(trimmed) &&
    !/\sAI$/i.test(trimmed)
  ) {
    return {
      company: trimmed.slice(0, -2).trim(),
      tag: 'AI',
    }
  }

  return { company: trimmed }
}

function extractInlineMetadata(text: string): { salaryRange: string; location: string } {
  const salaryMatch =
    text.match(/年収\s*[0-9,]+(?:万)?[〜~\-−][0-9,]+万円?/) ??
    text.match(/[0-9,]+万[〜~\-−][0-9,]+万円/)
  const salaryRange = salaryMatch ? salaryMatch[0].trim() : ''

  const locationPatterns = [
    /(?:東京|渋谷|新宿|六本木|丸の内|品川|大阪|京都|福岡)[・／/](?:週\d+日出社|ハイブリッド|在宅あり|フルリモート|リモート可)/,
    /フルリモート(?:（[^）]+）)?/,
    /出社\d+%以上/,
    /週\d+日出社/,
    /ハイブリッド/,
    /在宅あり/,
  ]
  let location = ''
  for (const re of locationPatterns) {
    const m = text.match(re)
    if (m) {
      location = m[0].trim()
      break
    }
  }
  return { salaryRange, location }
}

function tryParseWebCardBlocks(rawText: string): ParsedJobCandidate[] | null {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const chromeCount = lines.filter((l) => CARD_CHROME_LINE_RE.test(l)).length
  if (chromeCount < 2) return null

  // Group non-chrome lines separated by runs of chrome lines
  const blocks: string[][] = []
  let currentBlock: string[] = []
  let inChromeRun = false

  for (const line of lines) {
    if (CARD_CHROME_LINE_RE.test(line)) {
      if (!inChromeRun && currentBlock.length > 0) {
        blocks.push(currentBlock)
        currentBlock = []
      }
      inChromeRun = true
    } else {
      inChromeRun = false
      currentBlock.push(line)
    }
  }
  if (currentBlock.length > 0) {
    blocks.push(currentBlock)
  }

  const items: ParsedJobCandidate[] = []
  blocks.forEach((block, idx) => {
    if (block.length < 2) return

    let deadline = ''
    let isExpired = false
    let url = ''
    const contentLines: string[] = []

    for (const line of block) {
      const extracted = extractUrlFromText(line)
      if (extracted.url && !url) url = extracted.url
      const cleanLine = extracted.rest || line

      if (/^締め?切り/.test(cleanLine)) {
        deadline = cleanLine.replace(/^締め?切り\s*[:：]?\s*/, '').trim()
        if (/過ぎた|終了|締切済/.test(cleanLine)) {
          isExpired = true
        }
        continue
      }
      contentLines.push(cleanLine)
    }

    if (contentLines.length < 2) return

    const { company, tag } = splitGluedCompanyAndTag(contentLines[0])
    const role = cleanCell(contentLines[1])
    const description = contentLines.slice(2).join('\n').trim()
    const { salaryRange, location } = extractInlineMetadata(description)
    const tags: string[] = []
    if (tag) tags.push(tag)
    if (isExpired) tags.push('締切過ぎ')

    items.push({
      tempId: `cand-card-${idx}`,
      company: company || contentLines[0],
      role: role || 'ポジション未定',
      url,
      location,
      salaryRange,
      description,
      tags,
      deadline: deadline || undefined,
      isExpired,
    })
  })

  return items.length > 0 ? items : null
}

export function parseBulkJobText(rawText: string): ParsedJobCandidate[] {
  const trimmed = rawText.trim()
  if (!trimmed) return []

  return (
    tryParseJson(trimmed) ??
    tryParseMarkdownTable(trimmed) ??
    tryParseDelimited(trimmed) ??
    tryParseWebCardBlocks(trimmed) ??
    parseBulletOrFreeformList(trimmed)
  )
}

export function reviewCandidatesWithDedupe(
  candidates: ParsedJobCandidate[],
  existingJobs: JobApplication[],
  existingLeads: JobLead[]
): ReviewedJobCandidate[] {
  const jobUrlMap = new Map<string, string>()
  const jobPairMap = new Map<string, string>()

  for (const job of existingJobs) {
    const u = normalizeUrl(job.url)
    if (u) jobUrlMap.set(u, job.company)
    const key = `${normalizeCompanyOrRole(job.company)}::${normalizeCompanyOrRole(job.role)}`
    if (normalizeCompanyOrRole(job.company)) {
      jobPairMap.set(key, `${job.company} (${job.role})`)
    }
  }

  const leadUrlMap = new Map<string, string>()
  const leadPairMap = new Map<string, string>()
  for (const lead of existingLeads) {
    const u = normalizeUrl(lead.url)
    if (u) leadUrlMap.set(u, lead.company)
    const key = `${normalizeCompanyOrRole(lead.company)}::${normalizeCompanyOrRole(lead.role)}`
    if (normalizeCompanyOrRole(lead.company)) {
      leadPairMap.set(key, `${lead.company} (${lead.role})`)
    }
  }

  const seenUrls = new Set<string>()
  const seenPairs = new Set<string>()

  return candidates.map((cand) => {
    const normUrl = normalizeUrl(cand.url)
    const normCompany = normalizeCompanyOrRole(cand.company)
    const normRole = normalizeCompanyOrRole(cand.role)
    const pairKey = `${normCompany}::${normRole}`

    // 1. Check against existing jobs (応募管理)
    if (normUrl && jobUrlMap.has(normUrl)) {
      return {
        ...cand,
        duplicateKind: 'existing-job',
        duplicateReason: `応募管理に同じURLが登録済み（${jobUrlMap.get(normUrl)}）`,
        selected: false,
      }
    }
    if (normCompany && jobPairMap.has(pairKey)) {
      return {
        ...cand,
        duplicateKind: 'existing-job',
        duplicateReason: `応募管理に登録済み（${jobPairMap.get(pairKey)}）`,
        selected: false,
      }
    }

    // 2. Check against existing leads (求人さがし選別ボックス)
    if (normUrl && leadUrlMap.has(normUrl)) {
      return {
        ...cand,
        duplicateKind: 'existing-lead',
        duplicateReason: `選別ボックスに同じURLあり（${leadUrlMap.get(normUrl)}）`,
        selected: false,
      }
    }
    if (normCompany && leadPairMap.has(pairKey)) {
      return {
        ...cand,
        duplicateKind: 'existing-lead',
        duplicateReason: `選別ボックスに重複あり（${leadPairMap.get(pairKey)}）`,
        selected: false,
      }
    }

    // 3. Check within the pasted list itself
    if ((normUrl && seenUrls.has(normUrl)) || (normCompany && seenPairs.has(pairKey))) {
      return {
        ...cand,
        duplicateKind: 'in-batch',
        duplicateReason: '貼り付けたリスト内で重複',
        selected: false,
      }
    }

    if (normUrl) seenUrls.add(normUrl)
    if (normCompany) seenPairs.add(pairKey)

    return {
      ...cand,
      // Auto-uncheck expired jobs by default (user can still re-check manually)
      selected: !cand.isExpired,
    }
  })
}

export const BULK_IMPORT_PROMPT_HELPER = `すでに調べた求人候補があればそのリストを使い、なければ私の経歴と興味に合う求人候補を調べてください。
求人リストを就活管理アプリに取り込めるよう、以下のMarkdown表形式で出力してください。

| 企業名 | 職種 | URL | 勤務形態 | 年収目安 | おすすめ理由 |
| --- | --- | --- | --- | --- | --- |`

export const SAMPLE_PASTE_TEXT = `| 企業名 | 職種 | URL | 勤務形態 | おすすめ理由 |
| --- | --- | --- | --- | --- |
| 株式会社ひだまりテック | プロダクトマネージャー（AIワークフロー） | https://example.com/jobs/hidamari-pm | フルリモート | すでに登録済みの重複テスト用 |
| 株式会社そよ風AI | プロダクト企画・リサーチャー | https://example.com/jobs/soyokaze-pm | フルリモート | 生成AI×業務改善の自社SaaSで軸と一致 |
| Harbor Creative Tech | Senior UX Researcher | https://example.com/jobs/harbor-uxr | リモート可 | 英語と定性リサーチの両方を活かせる |
| 株式会社そよ風AI | プロダクト企画・リサーチャー | https://example.com/jobs/soyokaze-pm?utm_source=sample | フルリモート | リスト内重複テスト用（utm違いでも自動除外） |`
