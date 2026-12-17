import { ApplicationStatus, Decision, Job, JobDraft, StatusEvent } from './types';

export const statusLabels: Record<ApplicationStatus, string> = {
  not_applied: 'まだ応募していない',
  preparing: '応募準備中',
  applied: '応募済み',
  document_passed: '書類通過',
  interviewing: '面接中',
  final_interview: '最終面接',
  offer: '内定',
  rejected: '不合格',
  withdrawn: '辞退',
};

export const decisionLabels: Record<Decision, string> = {
  undecided: '検討中',
  apply: '応募する',
  skip: '見送り',
};

export const statusOrder: ApplicationStatus[] = [
  'not_applied',
  'preparing',
  'applied',
  'document_passed',
  'interviewing',
  'final_interview',
  'offer',
];

export const industries = [
  'IT・SaaS',
  'メーカー',
  '金融',
  'コンサル',
  '広告・クリエイティブ',
  '医療・福祉',
  '教育',
  '公共・NPO',
  '流通・小売',
  'その他',
];

export const warmMessages = [
  '就活は誰かに勝つためではなく、自分が心から過ごしたい毎日に近づくための旅です。',
  '今日の小さな一歩も、未来の自分を守る大切な選択です。',
  '合否ではなく、自分と相性のよい仲間や環境に出会う確率を上げていく時間です。',
  '迷っていいのです。迷うことは、自分の大切にしたいものに向き合っている証拠です。',
  '人と比べなくて大丈夫。あなたの歩幅で、あなたの物語を進めていきましょう。',
  '応募も見送りも、どちらも自分を大切にする立派な決断です。',
  '就活は自分自身を知る冒険。今日見つけた小さな発見を、そっと育てていきましょう。',
  '疲れた日は休むことも前進です。明日の自分にやさしい風を残しておきましょう。',
];

export const collectionPrompt = `あなたは就活生の求人リサーチを助けるアシスタントです。
私の希望条件に合う求人を調べ、結果を必ず次のJSON配列だけで返してください。説明文やMarkdownは付けないでください。

[
  {
    "company": "会社名",
    "title": "職種・ポジション名",
    "industry": "業界（IT・SaaS / メーカー / 金融 / コンサル / 広告・クリエイティブ / 医療・福祉 / 教育 / 公共・NPO / 流通・小売 / その他）",
    "location": "勤務地",
    "url": "求人URL",
    "salary": "想定年収や給与レンジ",
    "deadline": "応募締切（YYYY-MM-DD。不明なら空文字）",
    "description": "仕事内容の要約",
    "notes": "私に合いそうな点、懸念点",
    "source": "情報源"
  }
]

私の希望条件:
- 興味のある業界:
- 希望職種:
- 希望勤務地:
- 重視したいこと:
- 避けたいこと:
- その他の条件:`;

const daysAgo = (days: number) => new Date(Date.now() - days * 86400000).toISOString();
const inDays = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const event = (status: ApplicationStatus, days: number, note?: string): StatusEvent => ({
  id: `${status}-${days}-${Math.random().toString(36).slice(2, 7)}`,
  date: daysAgo(days),
  status,
  note,
});

export const sampleJobs: Job[] = [
  {
    id: 'sample-aurora',
    company: 'ひかりデザイン株式会社',
    title: 'プロダクトデザイナー',
    industry: '広告・クリエイティブ',
    location: '東京 / リモート可',
    url: 'https://example.com/aurora',
    salary: '420〜580万円',
    deadline: inDays(12),
    description: '人の生活に寄り添うプロダクトのUI/UX設計。少人数チームで企画から関われる。',
    notes: 'デザインの思想が温かい。ポートフォリオを見直したい。',
    source: 'AIリサーチ',
    decision: 'apply',
    status: 'interviewing',
    createdAt: daysAgo(21),
    updatedAt: daysAgo(2),
    history: [
      event('preparing', 20, '募集要項を読み込み、作品を整理'),
      event('applied', 15, 'ポートフォリオを提出'),
      event('document_passed', 8, '書類通過。面接の準備を始める'),
      event('interviewing', 2, '一次面接終了。価値観の話が盛り上がった'),
    ],
  },
  {
    id: 'sample-mori',
    company: 'もりのクラウド',
    title: 'カスタマーサクセス',
    industry: 'IT・SaaS',
    location: '大阪 / フルリモート',
    url: 'https://example.com/mori',
    salary: '400〜520万円',
    deadline: inDays(20),
    description: '導入企業の伴走支援。利用状況の分析と改善提案を行う。',
    notes: '人と話す力を活かせそう。SaaS業界の理解を深めたい。',
    source: 'AIリサーチ',
    decision: 'apply',
    status: 'applied',
    createdAt: daysAgo(10),
    updatedAt: daysAgo(4),
    history: [event('preparing', 9), event('applied', 4, 'Webエントリー完了')],
  },
  {
    id: 'sample-haretu',
    company: 'ハレツ不動産',
    title: '営業職',
    industry: '流通・小売',
    location: '名古屋',
    url: 'https://example.com/haretsu',
    salary: '350〜480万円',
    deadline: inDays(5),
    description: '住まい探しの提案営業。休日が少なめとの口コミあり。',
    notes: '勤務時間が自分の生活に合うか確認したい。',
    source: '知人紹介',
    decision: 'undecided',
    status: 'not_applied',
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
    history: [event('not_applied', 5, '求人を保存')],
  },
  {
    id: 'sample-sora',
    company: 'そら編集社',
    title: '編集アシスタント',
    industry: '教育',
    location: '京都',
    url: 'https://example.com/sora',
    salary: '320〜400万円',
    deadline: inDays(30),
    description: '教材・書籍の編集補助。文章を扱う仕事。',
    notes: '静かな環境で働けそう。通勤時間が少し長い。',
    source: 'AIリサーチ',
    decision: 'skip',
    status: 'not_applied',
    createdAt: daysAgo(14),
    updatedAt: daysAgo(6),
    history: [event('not_applied', 14, '求人を保存')],
  },
  {
    id: 'sample-hoshi',
    company: 'ほしぞらメディカル',
    title: 'データアナリスト',
    industry: '医療・福祉',
    location: '東京 / ハイブリッド',
    url: 'https://example.com/hoshi',
    salary: '480〜650万円',
    deadline: inDays(8),
    description: '医療データの分析とレポート作成。社会意義が大きい。',
    notes: '統計の基礎を復習すると面接で話しやすい。',
    source: 'AIリサーチ',
    decision: 'apply',
    status: 'document_passed',
    createdAt: daysAgo(18),
    updatedAt: daysAgo(3),
    history: [
      event('preparing', 17),
      event('applied', 12, '職務経歴書を提出'),
      event('document_passed', 3, '書類通過。面接日を調整中'),
    ],
  },
];

export const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export function createJob(draft: JobDraft): Job {
  const timestamp = new Date().toISOString();
  return {
    ...draft,
    id: createId(),
    decision: 'undecided',
    status: 'not_applied',
    createdAt: timestamp,
    updatedAt: timestamp,
    history: [
      {
        id: createId(),
        date: timestamp,
        status: 'not_applied',
        note: '求人リストに追加',
      },
    ],
  };
}
