export type TxType = 'expense' | 'income'

export interface Tx {
  id: string
  date: string // YYYY-MM-DD
  time: string // HH:MM
  type: TxType
  amount: number
  category: string
  account: string
  note: string
  holidayBudget?: number // 节日收入中划出的预算部分
  createdAt: number
}

export const ACCOUNTS = [
  { key: 'wechat', name: '微信' },
  { key: 'bank', name: '银行卡' },
  { key: 'mealcard', name: '饭卡' },
] as const

export interface Wish {
  id: string
  name: string
  target: number
  allocated: number
  done: boolean
  doneAt?: string
}

export interface Reconciliation {
  month: string
  amount: number
  at: number
}

export interface Settings {
  weekLimit: number
  mode: 'normal' | 'vacation'
  /** 手动切过假期模式的周（weekStart），这些周不评奖状 */
  vacationWeeks: string[]
  balances: Record<string, number>
  customExpenseCats: string[]
  customIncomeCats: string[]
  wishes: Wish[]
  reconciliations: Reconciliation[]
}

export const DEFAULT_SETTINGS: Settings = {
  weekLimit: 308,
  mode: 'normal',
  vacationWeeks: [],
  balances: { wechat: 0, bank: 0, mealcard: 0 },
  customExpenseCats: [],
  customIncomeCats: [],
  wishes: [],
  reconciliations: [],
}

/** 默认支出标签（仅参考配比，不做硬限额） */
export const DEFAULT_EXPENSE_CATS = [
  { name: '吃饭', refPerDay: 30 },
  { name: '交通', refPerDay: 6 },
  { name: '其他', refPerDay: 8 },
  { name: '奶茶零食', refPerDay: 0 },
  { name: '购物', refPerDay: 0 },
  { name: '娱乐', refPerDay: 0 },
  { name: '学习', refPerDay: 0 },
  { name: '话费', refPerDay: 0, fixed: true },
]

export const INCOME_CATS = ['生活费（妈妈）', '亲戚红包', '节日进账', '其他收入']

export const WEEK_LIMIT = 308
export const WITHDRAW_FEE_RATE = 0.001 // 微信提现 0.1%

/* ———— 校历：学期周连续编号，寒暑假不占周次 ———— */

export interface Period {
  label: string // 如「26年第一学期」或「寒假」
  kind: 'term' | 'vacation'
  start: string
  end: string // 含当天
}

export const CALENDAR: Period[] = [
  { label: '26年第一学期', kind: 'term', start: '2026-08-31', end: '2027-01-17' },
  { label: '寒假', kind: 'vacation', start: '2027-01-18', end: '2027-02-21' },
  { label: '26年第二学期', kind: 'term', start: '2027-02-22', end: '2027-07-11' },
  { label: '暑假', kind: 'vacation', start: '2027-07-12', end: '2027-08-29' },
]

export interface DayInfo {
  label: string // 完整描述
  short: string
  kind: 'term' | 'vacation' | 'unknown'
  week: number // 学期内第几周，假期为 0
  weekStart: string
  weekEnd: string
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00`)
  d.setDate(d.getDate() + n)
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

function diffDays(a: string, b: string): number {
  return Math.round((new Date(`${a}T00:00:00`).getTime() - new Date(`${b}T00:00:00`).getTime()) / 86400000)
}

export function dayInfo(date: string): DayInfo {
  for (const p of CALENDAR) {
    if (date >= p.start && date <= p.end) {
      if (p.kind === 'vacation') {
        return { label: p.label, short: p.label, kind: 'vacation', week: 0, weekStart: p.start, weekEnd: p.end }
      }
      const week = Math.floor(diffDays(date, p.start) / 7) + 1
      const weekStart = addDays(p.start, (week - 1) * 7)
      const weekEnd = addDays(weekStart, 6)
      return {
        label: `${p.label} 第${week}周`,
        short: `第${week}周`,
        kind: 'term',
        week,
        weekStart,
        weekEnd,
      }
    }
  }
  return { label: '假期', short: '假期', kind: 'unknown', week: 0, weekStart: date, weekEnd: date }
}

/* ———— 法定节假日（节日进账单独划出预算，不计周限额） ———— */

export interface Holiday {
  name: string
  start: string
  end: string
}

export const HOLIDAYS: Holiday[] = [
  { name: '中秋节', start: '2026-09-25', end: '2026-09-27' },
  { name: '国庆节', start: '2026-10-01', end: '2026-10-07' },
  { name: '元旦', start: '2027-01-01', end: '2027-01-01' },
  { name: '春节', start: '2027-02-06', end: '2027-02-12' },
  { name: '清明节', start: '2027-04-04', end: '2027-04-06' },
  { name: '劳动节', start: '2027-05-01', end: '2027-05-05' },
  { name: '端午节', start: '2027-06-16', end: '2027-06-18' },
]

export function holidayOn(date: string): Holiday | null {
  return HOLIDAYS.find((h) => date >= h.start && date <= h.end) ?? null
}

/* ———— 奖状 / 句子页 ———— */

export const AWARD_TITLES = [
  '持家小星辰',
  '金库守门员',
  '钱包驯兽师',
  '理性浪漫主义家',
  '三百零八分之一',
  '风平浪静的周六',
  '欲望缓刑执行官',
  '慢慢变富见习生',
  '本周一分钱有名字',
  '克制美学代表人物',
  '账户星空观测员',
  '清醒消费bot',
  '小额支出策展人',
  '稳稳的幸福财务科',
  '计划内生活艺术家',
  '抗促销干扰一等奖',
]

export const WEEK_SENTENCES = [
  '花超了也没事，下周又是新的 308。',
  '钱不是不见了，是换了种方式陪你。',
  '这周的超支，是下周故事的开头。',
  '允许自己破例，不允许自己破防。',
  '超出的部分，就当给快乐交了学费。',
  '记账不是为了责备，是为了看见。',
  '这一页翻过去，下一页 blank 归你。',
  '欲望没有错，只是它排错队了。',
  '周末的欢愉是溢价商品，你买过了。',
  '没关系，数字记得，你也记得，就够了。',
  '不是失控，是本周的主题叫「尽兴」。',
  '308 是数字，不是审判。',
]

function seededPick<T>(arr: T[], seed: string): T {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0
  return arr[h % arr.length]
}

export interface WeekVerdict {
  weekStart: string
  label: string
  spent: number
  ok: boolean
  title: string
  savedAt: number
}

/** 统计某个学期周的花销（不含话费，话费不占周限额） */
export function weekSpent(txs: Tx[], weekStart: string, weekEnd: string): number {
  return txs
    .filter((t) => t.type === 'expense' && t.category !== '话费' && t.date >= weekStart && t.date <= weekEnd)
    .reduce((s, t) => s + t.amount, 0)
}

export function isWeekend(date: string): boolean {
  const d = new Date(`${date}T00:00:00`).getDay()
  return d === 0 || d === 6
}

/* ———— 存储 ———— */

const TX_KEY = 'yunzhen-ledger-txs-v2'
const SET_KEY = 'yunzhen-ledger-settings-v2'
const VERDICT_KEY = 'yunzhen-ledger-verdicts-v1'

export function loadTxs(): Tx[] {
  try {
    const raw = localStorage.getItem(TX_KEY) ?? localStorage.getItem('yunzhen-ledger-txs-v1')
    return raw ? (JSON.parse(raw) as Tx[]) : []
  } catch {
    return []
  }
}

export function saveTxs(txs: Tx[]) {
  localStorage.setItem(TX_KEY, JSON.stringify(txs))
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SET_KEY)
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Settings) }
  } catch {
    /* ignore */
  }
  return DEFAULT_SETTINGS
}

export function saveSettings(s: Settings) {
  localStorage.setItem(SET_KEY, JSON.stringify(s))
}

export function loadVerdicts(): WeekVerdict[] {
  try {
    const raw = localStorage.getItem(VERDICT_KEY)
    return raw ? (JSON.parse(raw) as WeekVerdict[]) : []
  } catch {
    return []
  }
}

export function saveVerdicts(v: WeekVerdict[]) {
  localStorage.setItem(VERDICT_KEY, JSON.stringify(v))
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function todayStr(): string {
  const d = new Date()
  const m = `${d.getMonth() + 1}`.padStart(2, '0')
  const day = `${d.getDate()}`.padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export function nowTime(): string {
  const d = new Date()
  return `${`${d.getHours()}`.padStart(2, '0')}:${`${d.getMinutes()}`.padStart(2, '0')}`
}

export function monthKey(date: string): string {
  return date.slice(0, 7)
}

export function fmt(n: number): string {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function dateLabel(date: string): string {
  const d = new Date(`${date}T00:00:00`)
  const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekNames[d.getDay()]}`
}

export function monthLabel(mk: string): string {
  const [y, m] = mk.split('-')
  return `${y} 年 ${Number(m)} 月`
}

export function rangeLabel(a: string, b: string): string {
  const f = (s: string) => {
    const d = new Date(`${s}T00:00:00`)
    return `${d.getMonth() + 1}/${d.getDate()}`
  }
  return `${f(a)} – ${f(b)}`
}

/** 每月自动记一笔固定话费（不占周限额） */
export function ensureMonthlyFixed(txs: Tx[], mk: string): Tx[] {
  const has = txs.some((t) => t.category === '话费' && t.date.startsWith(mk))
  if (has) return txs
  const isCurrentMonth = mk === monthKey(todayStr())
  const day = isCurrentMonth ? Math.min(new Date().getDate(), 3) : 1
  const fixed: Tx = {
    id: uid(),
    date: `${mk}-${`${day}`.padStart(2, '0')}`,
    time: '08:00',
    type: 'expense',
    amount: 150,
    category: '话费',
    account: 'wechat',
    note: '固定话费（自动）',
    createdAt: Date.now(),
  }
  return [fixed, ...txs]
}

export function monthSummary(txs: Tx[], mk: string) {
  const inMonth = txs.filter((t) => monthKey(t.date) === mk)
  const expense = inMonth.filter((t) => t.type === 'expense')
  const income = inMonth.filter((t) => t.type === 'income')
  const byCategory: Record<string, number> = {}
  for (const t of expense) byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount
  return {
    expenseTotal: expense.reduce((s, t) => s + t.amount, 0),
    incomeTotal: income.reduce((s, t) => s + t.amount, 0),
    byCategory,
  }
}

/* ———— 周评语生成（自动收录已结束的周） ———— */

export function refreshVerdicts(txs: Tx[], weekLimit: number, skipWeeks: string[] = []): WeekVerdict[] {
  const verdicts = loadVerdicts()
  const known = new Set(verdicts.map((v) => v.weekStart))
  const skip = new Set(skipWeeks)
  const today = todayStr()
  // 遍历校历里所有已结束的学期周
  for (const p of CALENDAR) {
    if (p.kind !== 'term') continue
    let ws = p.start
    while (ws <= p.end) {
      const we = addDays(ws, 6)
      const ended = we < today
      const started = ws <= today
      if (ended && started && !known.has(ws) && !skip.has(ws)) {
        const spent = weekSpent(txs, ws, we)
        const hasActivity = txs.some((t) => t.date >= ws && t.date <= we && t.type === 'expense')
        if (hasActivity) {
          const info = dayInfo(ws)
          const ok = spent <= weekLimit
          verdicts.push({
            weekStart: ws,
            label: info.label,
            spent: Math.round(spent * 100) / 100,
            ok,
            title: ok ? seededPick(AWARD_TITLES, ws) : seededPick(WEEK_SENTENCES, ws),
            savedAt: Date.now(),
          })
        }
      }
      ws = addDays(ws, 7)
    }
  }
  if (verdicts.length) saveVerdicts(verdicts)
  return verdicts
}

/* ———— 心愿清单：基础存款 = 银行余额 − 未达成心愿的已划金额 ———— */

export function activeAllocated(wishes: Wish[]): number {
  return wishes.filter((w) => !w.done).reduce((s, w) => s + w.allocated, 0)
}

export function baseSavings(wishes: Wish[], bankBalance: number): number {
  return Math.round((bankBalance - activeAllocated(wishes)) * 100) / 100
}

export function exportText(txs: Tx[], mk: string): string {
  const s = monthSummary(txs, mk)
  const lines = [
    `【${monthLabel(mk)} 账本小结】`,
    `总支出：${fmt(s.expenseTotal)}`,
    `总收入：${fmt(s.incomeTotal)}`,
    `本月结余：${fmt(s.incomeTotal - s.expenseTotal)}`,
    '',
    '分类明细：',
    ...Object.entries(s.byCategory).map(([k, v]) => `· ${k}：${fmt(v)}`),
  ]
  return lines.join('\n')
}
