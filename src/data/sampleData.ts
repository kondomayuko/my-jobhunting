import { DEFAULT_EVALUATION_CRITERIA, type AppData } from '../types'

function offsetDate(daysFromToday: number): string {
  const d = new Date()
  d.setDate(d.getDate() + daysFromToday)
  return d.toISOString().slice(0, 10)
}

export function createSampleData(): AppData {
  const now = new Date().toISOString()

  return {
    version: 1,
    isSampleData: true,
    profile: {
      name: 'サンプル太郎',
      headline: 'プロダクト企画・UXリサーチ / AI活用推進',
      summary:
        'SaaS企業でプロダクト企画およびユーザーリサーチを4年経験。顧客インタビューから課題を発見し、エンジニア・デザイナーと協働して機能改善を推進してきました。最近は生成AIを活用した業務効率化にも取り組んでいます。',
      values:
        '・ユーザーの日常が少し楽になるプロダクトに関わりたい\n・リモートワークと柔軟な働き方\n・心理的安全性が高く、学び合えるチーム文化',
      skills: [
        'プロダクト企画',
        'ユーザーインタビュー',
        'SQL / データ分析',
        '英語ビジネス読み書き',
        '生成AIワークフロー設計',
      ],
      highlights:
        '・オンボーディング体験を再設計し、初回アクティブ率を18%改善\n・社内向けAI議事録＆顧客要望分類ツールをプロトタイプ作成し、CSチームの調査時間を週5時間削減',
      evaluationCriteria: DEFAULT_EVALUATION_CRITERIA.map((c) => ({ ...c })),
    },
    jobs: [
      {
        id: 'sample-1',
        company: '株式会社ひだまりテック',
        role: 'プロダクトマネージャー（AIワークフロー）',
        status: 'interviewing',
        excitement: 5,
        url: 'https://example.com/jobs/hidamari-pm',
        location: 'フルリモート（東京拠点）',
        salaryRange: '700万〜950万円',
        tags: ['フルリモート', 'AI活用', '自社SaaS'],
        jobDescription:
          '中小企業向けの業務支援SaaSにて、生成AIを活用した新機能の企画からリリースまでを担当。ユーザーヒアリングを重視し、小さな改善を素早く回せる方を歓迎します。',
        whyInterested:
          'noteのエンジニアブログが丁寧で、ユーザー目線の開発文化に強く共感した。AIを「人の仕事を楽しく楽にする」方向で使っている点が自分の軸とぴったり。',
        nextAction: '二次面接（プロダクト責任者）の逆質問を3つ用意する',
        nextActionDate: offsetDate(2),
        actions: [
          {
            id: 'a-1',
            text: 'カジュアル面談のお礼メモ整理',
            dueDate: offsetDate(-3),
            done: true,
            completedAt: now,
          },
          {
            id: 'a-2',
            text: '二次面接の逆質問を3つまとめる',
            dueDate: offsetDate(2),
            done: false,
          },
          {
            id: 'a-3',
            text: '直近のプロダクトアップデート記事を読む',
            dueDate: offsetDate(1),
            done: false,
          },
        ],
        interviews: [
          {
            id: 'iv-1',
            date: offsetDate(-4),
            stage: '一次面接（現場PM）',
            goodPoints:
              'オンボーディング改善の具体例を数字付きで落ち着いて話せた。チーム開発の姿勢に共感してもらえた。',
            nextTips:
              '次は「AI機能で失敗しそうなリスクをどう検証するか」をもう一段具体的に話せるようにする。',
            memo: 'とても話しやすい雰囲気。月1回だけ任意出社でランチ会があるとのこと。',
          },
        ],
        drafts: [],
        evaluations: {
          'crit-fun': { score: 5, note: 'AIワークフロー企画がドンピシャで面白そう' },
          'crit-people': { score: 5, note: '一次面接のPMがとても穏やかで話しやすかった' },
          'crit-culture': { score: 4, note: 'ユーザー目線の開発文化に共感' },
          'crit-family': { score: 5, note: 'フルリモート＆フレックスで両立しやすそう' },
          'crit-remote': { score: 5, note: '原則フルリモート（月1任意出社）' },
          'crit-growth': { score: 4, note: 'AIプロダクトの立ち上げ経験が積める' },
        },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sample-2',
        company: 'Kaze Design Labs',
        role: 'UX Researcher / Product Strategist',
        status: 'preparing',
        excitement: 4,
        url: 'https://example.com/jobs/kaze-uxr',
        location: 'ハイブリッド（渋谷・週1出社）',
        salaryRange: '650万〜850万円',
        tags: ['英語活用', 'デザイン重視', 'フレックス'],
        jobDescription:
          'グローバル展開するクリエイター向けツールのUXリサーチを担当。国内外ユーザーへの定性調査とプロダクトチームへの提案を行います。',
        whyInterested:
          '海外ユーザーとも接点があり、英語とリサーチ経験を両方活かせる。デザインシステムの美しさも魅力。',
        nextAction: '英語のカバーレターをAIで下書きして応募する',
        nextActionDate: offsetDate(0),
        actions: [
          {
            id: 'a-4',
            text: '英語カバーレターの下書き作成',
            dueDate: offsetDate(0),
            done: false,
          },
        ],
        interviews: [],
        drafts: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sample-3',
        company: 'みらいヘルスケア株式会社',
        role: 'サービス企画・事業開発',
        status: 'applied',
        excitement: 4,
        url: 'https://example.com/jobs/mirai-health',
        location: 'フルリモート',
        salaryRange: '600万〜800万円',
        tags: ['社会課題', 'フルリモート', '成長期'],
        jobDescription:
          '日々の健康習慣を楽しく続けるアプリの新規企画。ユーザーコミュニティ運営やパートナー企業との連携も担当。',
        whyInterested:
          '「続けることを楽しくする」というミッションが好き。ユーザーとの距離が近そう。',
        nextAction: '書類選考の結果待ち（1週間後に状況確認）',
        nextActionDate: offsetDate(5),
        actions: [],
        interviews: [],
        drafts: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'sample-4',
        company: 'スタジオ・オリーブ',
        role: 'AIプロダクト企画（週4勤務相談可）',
        status: 'wishlist',
        excitement: 5,
        url: 'https://example.com/jobs/olive-ai',
        location: 'フルリモート',
        salaryRange: '600万〜750万円',
        tags: ['週4相談可', 'フルリモート', '少数精鋭'],
        jobDescription:
          '少人数チームでパーソナルAIツールを開発。企画・プロトタイピング・ユーザー対話を横断的に行います。',
        whyInterested:
          '週4勤務も相談できて、自分のペースを大事にしながらものづくりができそう。まずカジュアル面談に申し込んでみたい。',
        nextAction: 'カジュアル面談の申し込みフォームを送る',
        nextActionDate: offsetDate(3),
        actions: [],
        interviews: [],
        drafts: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    leads: [
      {
        id: 'lead-sample-1',
        company: 'Lumina AI Workspace',
        role: 'Product Manager — Human-Centered AI',
        location: 'フルリモート（グローバル / 日本時間可）',
        salaryRange: '750万〜1,000万円',
        url: 'https://example.com/jobs/lumina-ai-pm',
        source: 'CVマッチ収集',
        tags: ['フルリモート', 'AI活用', '英語活用', 'プロダクト企画'],
        description:
          '個人のナレッジワークを楽しく効率化するAIワークスペースのPM。定性ユーザーリサーチと高速プロトタイピングを重視する少人数チームです。',
        matchScore: 94,
        matchReasons: [
          '「プロダクト企画」「ユーザーインタビュー」の経験と強く一致',
          '希望軸の「フルリモート」「AI活用」に合致',
        ],
        decision: 'pending',
        discoveredAt: now,
      },
      {
        id: 'lead-sample-2',
        company: '株式会社あかりスタジオ',
        role: 'UXリサーチャー / プロダクト改善リード',
        location: 'フルリモート（全国可）',
        salaryRange: '620万〜820万円',
        url: 'https://example.com/jobs/akari-uxr',
        source: 'CVマッチ収集',
        tags: ['フルリモート', 'UXリサーチ', '心理的安全性'],
        description:
          'クリエイター・フリーランス向け業務アプリのUXリサーチとオンボーディング改善を担当。顧客の声をプロダクトに直結させるポジションです。',
        matchScore: 89,
        matchReasons: [
          'オンボーディング体験改善の実績と業務内容が一致',
          '「ユーザーの日常を楽にする」方向性にマッチ',
        ],
        decision: 'pending',
        discoveredAt: now,
      },
      {
        id: 'lead-sample-3',
        company: 'Nordic Calm Tools',
        role: 'AI Workflow Designer (Part-time / Full-time)',
        location: 'Remote (Async-first)',
        salaryRange: '$75k - $95k',
        url: 'https://example.com/jobs/nordic-calm',
        source: 'CVマッチ収集',
        tags: ['非同期リモート', '英語', '生成AIワークフロー'],
        description:
          'Design thoughtful AI workflows and internal tools for a calm, bootstrapped SaaS team. Strong written English and user empathy valued.',
        matchScore: 85,
        matchReasons: [
          '生成AIワークフロー設計スキルに一致',
          '英語ビジネス読み書き・柔軟な働き方に合致',
        ],
        decision: 'pending',
        discoveredAt: now,
      },
    ],
    cheerLogs: [
      {
        id: 'cheer-1',
        date: offsetDate(-4),
        text: '株式会社ひだまりテックの一次面接を終えて振り返りを記録した',
        xp: 30,
      },
      {
        id: 'cheer-2',
        date: offsetDate(-2),
        text: 'みらいヘルスケア株式会社に応募した',
        xp: 25,
      },
    ],
  }
}

export function createEmptyData(): AppData {
  return {
    version: 1,
    isSampleData: false,
    profile: {
      name: '',
      headline: '',
      summary: '',
      values: '',
      skills: [],
      highlights: '',
      evaluationCriteria: DEFAULT_EVALUATION_CRITERIA.map((c) => ({ ...c })),
    },
    jobs: [],
    leads: [],
    cheerLogs: [],
  }
}
