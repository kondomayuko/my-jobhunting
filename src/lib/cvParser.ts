import type { UserProfile } from '../types'

const MAX_CV_CHARS = 30000

export async function extractCvTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase()

  if (name.endsWith('.txt') || name.endsWith('.md') || name.endsWith('.markdown')) {
    const text = (await file.text()).trim()
    if (!text) throw new Error('ファイルが空のようです。')
    return text.slice(0, MAX_CV_CHARS)
  }

  if (name.endsWith('.pdf')) {
    const [pdfjsLib, workerUrlMod] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrlMod.default

    const data = new Uint8Array(await file.arrayBuffer())
    const pdf = await pdfjsLib.getDocument({ data }).promise
    const pages: string[] = []

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const content = await page.getTextContent()
      const lineParts: string[] = []
      for (const item of content.items) {
        if ('str' in item) {
          lineParts.push(item.str)
          if ('hasEOL' in item && item.hasEOL) {
            lineParts.push('\n')
          } else {
            lineParts.push(' ')
          }
        }
      }
      pages.push(
        lineParts
          .join('')
          .replace(/[ \t]+\n/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim()
      )
    }

    const fullText = pages.filter(Boolean).join('\n\n').trim()
    if (!fullText) {
      throw new Error(
        'PDFからテキストを抽出できませんでした（画像スキャンPDFの可能性があります）。テキスト選択可能なPDF、Word (.docx)、またはテキスト形式でお試しください。'
      )
    }
    return fullText.slice(0, MAX_CV_CHARS)
  }

  if (name.endsWith('.docx')) {
    const mammoth = await import('mammoth')
    const arrayBuffer = await file.arrayBuffer()
    const result = await mammoth.extractRawText({ arrayBuffer })
    const text = (result.value || '').trim()
    if (!text) {
      throw new Error('Wordファイルからテキストを抽出できませんでした。')
    }
    return text.slice(0, MAX_CV_CHARS)
  }

  throw new Error(
    '対応していないファイル形式です。PDF (.pdf)、Word (.docx)、テキスト (.txt / .md) を添付してください。'
  )
}

export function buildProfileAutofillPrompt(cvText: string): string {
  return [
    '以下のCV（履歴書・職務経歴書）から、就活ダッシュボードのプロフィール項目を整理してください。',
    '以下のJSON形式のみを出力してください（説明文不要）。日本語で簡潔にまとめてください。',
    '```json',
    '{',
    '  "headline": "目指す領域・肩書き（30字以内）",',
    '  "summary": "職務経歴・強みのサマリー（200〜300字）",',
    '  "skills": ["スキル1", "スキル2", "スキル3", "スキル4", "スキル5"],',
    '  "highlights": "主な実績・エピソード（箇条書き3〜5点）"',
    '}',
    '```',
    '',
    '## CV本文',
    cvText.slice(0, 12000),
  ].join('\n')
}

export function parseProfileAutofillJson(
  rawText: string
): Partial<Pick<UserProfile, 'headline' | 'summary' | 'skills' | 'highlights'>> | null {
  const match = rawText.match(/\{[\s\S]*\}/)
  if (!match) return null
  try {
    const obj = JSON.parse(match[0]) as Record<string, unknown>
    return {
      headline: typeof obj.headline === 'string' ? obj.headline.trim() : undefined,
      summary: typeof obj.summary === 'string' ? obj.summary.trim() : undefined,
      skills: Array.isArray(obj.skills)
        ? obj.skills.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 12)
        : undefined,
      highlights: typeof obj.highlights === 'string' ? obj.highlights.trim() : undefined,
    }
  } catch {
    return null
  }
}
