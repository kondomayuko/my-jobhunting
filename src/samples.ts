import { type Job, dateStr, moveTo, newJob } from './model';

const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return dateStr(d); };

/** 使い心地を試すための架空の求人。同期も分析の書き出しもしない。 */
export function sampleJobs(): Job[] {
  const j = (company: string, role: string, industry: string, jobType: string, p: Partial<Job> = {}) => newJob({ company, role, industry, jobType, sample: true, source: 'サンプル', location: '東京・週3出社', ...p });
  const path = (x: Job, steps: [Job['stage'], number, number?][], p: Partial<Job> = {}) => ({ ...steps.reduce((a, [s, d, r]) => moveTo(a, s, r ?? 1, ago(d)), x), ...p });
  return [
    j('こもれび文具', 'ブランド企画', 'メーカー', '企画・マーケティング', { fit: 'recommend', deadline: ago(-9), note: '使う人の声から商品を作る仕事。企画の経験が活かせる。', location: '東京・出社' }),
    j('ミナトデータ', 'カスタマーサクセス', 'IT・ソフトウェア', 'カスタマーサクセス', { fit: 'recommend', note: '導入企業に伴走する役割。フルリモート可。', location: 'フルリモート' }),
    j('空色トラベル', '新規事業担当', '飲食・宿泊・観光', '事業開発', { fit: 'stretch', deadline: ago(-20), note: '地方の宿と組む新サービス。旅行業界の経験は求められている。', location: '福岡' }),
    path(j('まるやま食堂', '店舗開発', '飲食・宿泊・観光', '事業開発'), [['passed', 12]]),
    path(j('ひなた教育', '教材プランナー', '教育', '企画・マーケティング', { deadline: ago(-4) }), [['todo', 3]]),
    path(j('くらしの灯', 'コミュニティ担当', '小売・EC', 'カスタマーサクセス'), [['todo', 18], ['applied', 16]]),
    path(j('ハコニワ', 'プロダクト企画', 'IT・ソフトウェア', 'プロダクト・PM'), [['todo', 9], ['applied', 5]]),
    path(j('ノースリーフ', 'マーケティング', 'IT・ソフトウェア', '企画・マーケティング'), [['todo', 24], ['applied', 22], ['interview', 12], ['interview', 4, 2]], { nextDate: ago(-3), nextAction: '想定質問を3つ書き出す' }),
    path(j('あさひ製作所', '広報', 'メーカー', '企画・マーケティング'), [['todo', 30], ['applied', 28], ['rejected', 15]]),
    path(j('つむぎ商会', '営業企画', '商社', '営業'), [['todo', 33], ['applied', 31], ['rejected', 20]]),
    path(j('オトノハ', 'サポート企画', 'IT・ソフトウェア', 'カスタマーサクセス'), [['todo', 40], ['applied', 38], ['interview', 27], ['rejected', 18]]),
    path(j('リトルポート', '事業推進', 'IT・ソフトウェア', '事業開発'), [['todo', 42], ['applied', 40], ['interview', 30], ['interview', 22, 2], ['offer', 6]]),
  ];
}
