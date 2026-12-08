import { useEffect, useMemo, useState } from 'react'
import {
  ACCOUNTS,
  DEFAULT_EXPENSE_CATS,
  INCOME_CATS,
  type Settings,
  type Tx,
  type TxType,
  type WeekVerdict,
  type Wish,
  baseSavings,
  dateLabel,
  dayInfo,
  ensureMonthlyFixed,
  exportText,
  fmt,
  holidayOn,
  isWeekend,
  loadSettings,
  loadTxs,
  loadVerdicts,
  monthKey,
  monthLabel,
  monthSummary,
  nowTime,
  rangeLabel,
  refreshVerdicts,
  saveTxs,
  todayStr,
  uid,
  weekSpent,
  WITHDRAW_FEE_RATE,
} from '@/lib/ledger'

type Tab = 'add' | 'ledger' | 'awards' | 'wishes'

const TAB_LABEL: Record<Tab, string> = {
  add: '记一笔',
  ledger: '账本',
  awards: '奖状',
  wishes: '心愿',
}

const KEY_LAYOUT = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'] as const

const EXPENSE_COLORS: Record<string, string> = {
  吃饭: '#dbe9f7',
  交通: '#d3ecef',
  其他: '#e8ecf5',
  奶茶零食: '#fdeacc',
  购物: '#f3e3ec',
  娱乐: '#e4dcf2',
  学习: '#d9ead9',
  话费: '#e8ecf5',
}

function catColor(name: string): string {
  return EXPENSE_COLORS[name] ?? '#e8ecf5'
}

export default function Home() {
  const [tab, setTab] = useState<Tab>('add')
  const [txs, setTxsState] = useState<Tx[]>(() => loadTxs())
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings())
  const [toast, setToast] = useState('')
  const [verdicts, setVerdicts] = useState<WeekVerdict[]>(() => loadVerdicts())

  const today = todayStr()
  const mk = monthKey(today)
  const info = dayInfo(today)

  useEffect(() => {
    setTxsState((prev) => {
      const next = ensureMonthlyFixed(prev, mk)
      if (next !== prev) saveTxs(next)
      return next
    })
    const initSettings = loadSettings()
    setVerdicts(refreshVerdicts(loadTxs(), initSettings.weekLimit, initSettings.vacationWeeks))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const showToast = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2000)
  }

  const setTxs = (next: Tx[]) => {
    setTxsState(next)
    saveTxs(next)
    setVerdicts(refreshVerdicts(next, settings.weekLimit, settings.vacationWeeks))
  }

  const setSettings = (next: Settings) => {
    setSettingsState(next)
    localStorage.setItem('yunzhen-ledger-settings-v2', JSON.stringify(next))
  }

  return (
    <>
      <div className="app-bg" aria-hidden />
      <div className="app-frost" aria-hidden />
      <div className="min-h-100dvh flex justify-center">
        <div className="w-full max-w-md min-h-100dvh flex flex-col">
          <header className="px-5 pt-6 pb-3">
            <h1 className="font-display text-[1.45rem] leading-tight text-[var(--navy)]">小账本</h1>
            <p className="text-[13px] text-[var(--ink-soft)] mt-0.5">
              {info.label} · 每周限额 {fmt(settings.weekLimit)} 元
            </p>
          </header>

          <main className="flex-1 px-5 pb-28">
            {tab === 'add' && (
              <AddPanel
                settings={settings}
                setSettings={setSettings}
                onSave={(tx) => {
                  setTxs([tx, ...txs])
                  const b = { ...settings.balances }
                  const delta = tx.type === 'expense' ? -tx.amount : tx.amount
                  b[tx.account] = (b[tx.account] ?? 0) + delta
                  setSettings({ ...settings, balances: b })
                  showToast('记好啦 ✓')
                }}
              />
            )}
            {tab === 'ledger' && (
              <LedgerPanel
                txs={txs}
                settings={settings}
                setSettings={setSettings}
                showToast={showToast}
                onDelete={(id) => {
                  setTxs(txs.filter((t) => t.id !== id))
                  showToast('已删除')
                }}
              />
            )}
            {tab === 'awards' && <AwardsPanel verdicts={verdicts} weekLimit={settings.weekLimit} />}
            {tab === 'wishes' && (
              <WishesPanel
                settings={settings}
                setSettings={setSettings}
                onComplete={(wish) => {
                  const b = { ...settings.balances }
                  b.bank = Math.round(((b.bank ?? 0) - wish.target) * 100) / 100
                  setSettings({
                    ...settings,
                    balances: b,
                    wishes: settings.wishes.map((w) =>
                      w.id === wish.id ? { ...w, done: true, doneAt: todayStr() } : w,
                    ),
                  })
                  showToast(`已买下「${wish.name}」，钱从银行卡扣啦`)
                }}
              />
            )}
          </main>

          <nav className="fixed bottom-0 left-0 right-0 flex justify-center z-10">
            <div className="w-full max-w-md px-4 pb-4">
              <div className="card flex justify-around py-2 px-1">
                {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`press rounded-full px-4 py-2 text-sm transition-colors duration-150 ${
                      tab === t ? 'bg-[var(--navy)] text-white' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {TAB_LABEL[t]}
                  </button>
                ))}
              </div>
            </div>
          </nav>

          {toast && (
            <div className="fixed left-0 right-0 bottom-24 flex justify-center z-20 pointer-events-none">
              <div className="bg-[var(--navy)] text-white text-sm rounded-full px-5 py-2.5 shadow-lg">{toast}</div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/* ———————— 记一笔 ———————— */

function AddPanel({ settings, setSettings, onSave }: { settings: Settings; setSettings: (s: Settings) => void; onSave: (tx: Tx) => void }) {
  const [type, setType] = useState<TxType>('expense')
  const [amountStr, setAmountStr] = useState('')
  const expenseCats = [...DEFAULT_EXPENSE_CATS.map((c) => c.name), ...settings.customExpenseCats]
  const incomeCats = [...INCOME_CATS, ...settings.customIncomeCats]
  const [category, setCategory] = useState('吃饭')
  const [account, setAccount] = useState<string>('wechat')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayStr())
  const [time, setTime] = useState(nowTime())
  const [newCat, setNewCat] = useState('')
  const [holidayBudgetStr, setHolidayBudgetStr] = useState('')

  const cats = type === 'expense' ? expenseCats : incomeCats
  const holiday = holidayOn(date)
  const info = dayInfo(date)

  const pressKey = (k: string) => {
    setAmountStr((prev) => {
      if (k === '⌫') return prev.slice(0, -1)
      if (k === '.') {
        if (prev.includes('.')) return prev
        return prev === '' ? '0.' : prev + '.'
      }
      if (prev.includes('.') && prev.split('.')[1].length >= 2) return prev
      if (prev === '0') return k
      if (prev.length >= 8) return prev
      return prev + k
    })
  }

  const amount = parseFloat(amountStr)
  const valid = !Number.isNaN(amount) && amount > 0
  const holidayBudget = holiday ? parseFloat(holidayBudgetStr) || 0 : 0
  const saveValid = valid && (!holiday || type === 'expense' || holidayBudget < amount)

  const save = () => {
    if (!saveValid) return
    const tx: Tx = {
      id: uid(),
      date,
      time,
      type,
      amount: Math.round(amount * 100) / 100,
      category,
      account,
      note: note.trim(),
      holidayBudget: holiday && type === 'income' ? Math.round(holidayBudget * 100) / 100 : undefined,
      createdAt: Date.now(),
    }
    if (holiday && type === 'income') {
      tx.account = 'bank' // 节日进账全部进银行，划出部分是预算，剩下是存钱
      tx.note = tx.note || `${holiday.name}进账`
    }
    onSave(tx)
    setAmountStr('')
    setNote('')
    setHolidayBudgetStr('')
    setTime(nowTime())
  }

  const addCustomCat = () => {
    const name = newCat.trim()
    if (!name) return
    if (type === 'expense' && !expenseCats.includes(name)) {
      setSettings({ ...settings, customExpenseCats: [...settings.customExpenseCats, name] })
    } else if (type === 'income' && !incomeCats.includes(name)) {
      setSettings({ ...settings, customIncomeCats: [...settings.customIncomeCats, name] })
    }
    setCategory(name)
    setNewCat('')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 flex-wrap items-center">
        {(['expense', 'income'] as TxType[]).map((t) => (
          <button
            key={t}
            onClick={() => {
              setType(t)
              setCategory(t === 'expense' ? '吃饭' : '生活费（妈妈）')
            }}
            className={`pill pill-btn press ${type === t ? 'bg-[var(--navy)] text-white' : 'bg-white/70 text-[var(--ink-soft)]'}`}
          >
            {t === 'expense' ? '支出' : '收入'}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <input type="date" value={date} max={todayStr()} onChange={(e) => e.target.value && setDate(e.target.value)} className="input !rounded-full !py-1.5 !px-3 !text-[13px] w-[8.6rem]" />
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="input !rounded-full !py-1.5 !px-3 !text-[13px] w-[6.2rem]" />
        </div>
      </div>

      {holiday && (
        <div className="card px-4 py-3 text-[13px] text-[var(--navy)]">
          {holiday.name}期间 ✦ 节日进账先记收入，划出预算，剩下的会自动算进存钱
        </div>
      )}
      <p className="text-xs text-[var(--ink-mute)] -mb-2">这一天是：{info.label}</p>

      <div className="card px-6 py-5">
        <p className="text-sm text-[var(--ink-mute)]">{type === 'expense' ? '花了' : '收到'}</p>
        <div className="font-display text-[3rem] leading-tight num mt-1 text-[var(--navy)]">
          <span className="text-[1.6rem] text-[var(--ink-mute)] mr-1">¥</span>
          {amountStr || <span className="text-[var(--ink-mute)]">0</span>}
        </div>
      </div>

      <div>
        <p className="text-xs text-[var(--ink-mute)] mb-2">分类</p>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`pill pill-btn press ${category === c ? 'pill-selected' : ''}`}
              style={
                type === 'expense'
                  ? { background: catColor(c), color: 'var(--ink)' }
                  : { background: '#d9ead9', color: '#2f5d3a' }
              }
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex gap-2 mt-2">
          <input
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addCustomCat()}
            placeholder="自己加标签，回车确定"
            maxLength={8}
            className="input flex-1 !py-2 !text-[13px]"
          />
          <button onClick={addCustomCat} className="press pill pill-btn bg-white/70 text-[var(--navy)]">
            ＋添加
          </button>
        </div>
      </div>

      <div>
        <p className="text-xs text-[var(--ink-mute)] mb-2">账户</p>
        <div className="flex flex-wrap gap-2">
          {ACCOUNTS.map((a) => (
            <button
              key={a.key}
              onClick={() => setAccount(a.key)}
              className={`pill pill-btn press ${
                account === a.key ? 'pill-selected bg-[var(--navy)] text-white' : 'bg-white/70 text-[var(--ink-soft)]'
              }`}
            >
              {a.name}
            </button>
          ))}
        </div>
      </div>

      {holiday && type === 'income' && (
        <div className="card px-4 py-3">
          <p className="text-[13px] text-[var(--ink-soft)] mb-1.5">
            {holiday.name}进账 ¥{fmt(amount)}，划出多少作为节日预算？
          </p>
          <input
            value={holidayBudgetStr}
            onChange={(e) => setHolidayBudgetStr(e.target.value.replace(/[^0-9.]/g, ''))}
            placeholder={`0 – ${fmt(amount)}`}
            inputMode="decimal"
            className="input w-full num"
          />
          <p className="text-xs text-[var(--ink-mute)] mt-1.5">
            剩下的 ¥{fmt(Math.max(0, amount - holidayBudget))} 会自动记为「存进银行」
          </p>
        </div>
      )}

      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="备注（可留空），比如：午饭、奶茶"
        maxLength={30}
        className="input w-full"
      />

      <div className="grid grid-cols-4 gap-2">
        {KEY_LAYOUT.map((k) => (
          <button
            key={k}
            onClick={() => pressKey(k)}
            className="press card py-3.5 text-lg num hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--navy)]"
          >
            {k}
          </button>
        ))}
      </div>

      <button
        onClick={save}
        disabled={!saveValid}
        className="press rounded-full bg-[var(--navy)] text-white py-3.5 text-[15px] font-medium disabled:opacity-30 disabled:cursor-not-allowed"
      >
        存进账本
      </button>
    </div>
  )
}

/* ———————— 账本（明细 + 统计） ———————— */

function LedgerPanel({
  txs,
  settings,
  setSettings,
  showToast,
  onDelete,
}: {
  txs: Tx[]
  settings: Settings
  setSettings: (s: Settings) => void
  showToast: (m: string) => void
  onDelete: (id: string) => void
}) {
  const [view, setView] = useState<'week' | 'month'>('week')
  const [monthOffset, setMonthOffset] = useState(0)
  const today = todayStr()
  const info = dayInfo(today)
  const mk = monthKey(today)
  const shownMonth = shiftMonth(mk, monthOffset)

  const weekTxs = useMemo(
    () =>
      [...txs]
        .filter((t) => t.date >= info.weekStart && t.date <= info.weekEnd)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.time < b.time ? 1 : -1)),
    [txs, info.weekStart, info.weekEnd],
  )
  const monthTxs = useMemo(
    () =>
      [...txs]
        .filter((t) => monthKey(t.date) === shownMonth)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt)),
    [txs, shownMonth],
  )
  const list = view === 'week' ? weekTxs : monthTxs

  const wSpent = weekSpent(txs, info.weekStart, info.weekEnd)
  const wPct = Math.min(100, (wSpent / settings.weekLimit) * 100)
  const weekendSpent = weekTxs
    .filter((t) => t.type === 'expense' && t.category !== '话费' && isWeekend(t.date))
    .reduce((s, t) => s + t.amount, 0)
  const weekdaySpent = wSpent - weekendSpent

  const ms = monthSummary(txs, shownMonth)
  const isCurrentMonth = shownMonth === mk
  const reconciled = settings.reconciliations.some((r) => r.month === shownMonth)

  const byCat = useMemo(() => {
    const m: Record<string, number> = {}
    for (const t of (view === 'week' ? weekTxs : monthTxs).filter((x) => x.type === 'expense')) {
      m[t.category] = (m[t.category] ?? 0) + t.amount
    }
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [view, weekTxs, monthTxs])

  return (
    <div className="flex flex-col gap-4">
      <BalancesCard settings={settings} setSettings={setSettings} />

      <div className="card p-1 flex">
        {(['week', 'month'] as const).map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`press flex-1 rounded-full py-2 text-sm transition-colors duration-150 ${
              view === v ? 'bg-[var(--navy)] text-white' : 'text-[var(--ink-soft)]'
            }`}
          >
            {v === 'week' ? '本周' : '本月'}
          </button>
        ))}
      </div>

      {view === 'week' ? (
        <>
          <div className="card px-5 py-4">
            <div className="flex justify-between items-baseline">
              <h2 className="font-display text-[16px] text-[var(--navy)]">{info.label}</h2>
              <span className="text-xs text-[var(--ink-mute)]">{rangeLabel(info.weekStart, info.weekEnd)}</span>
            </div>
            <button
              onClick={() => {
                if (settings.mode === 'vacation') {
                  setSettings({ ...settings, mode: 'normal' })
                  showToast('已切回日常模式，308 限额重新生效')
                } else {
                  setSettings({
                    ...settings,
                    mode: 'vacation',
                    vacationWeeks: settings.vacationWeeks.includes(info.weekStart)
                      ? settings.vacationWeeks
                      : [...settings.vacationWeeks, info.weekStart],
                  })
                  showToast('已切换：假期模式，本周不评奖状')
                }
              }}
              className={`pill pill-btn press mt-2 ${
                settings.mode === 'vacation' ? 'bg-[var(--sand)] text-[#7a5c14]' : 'bg-white/70 text-[var(--ink-soft)]'
              }`}
            >
              {settings.mode === 'vacation' ? '☀ 假期模式进行中 · 点我切回日常' : '切换假期模式（回家/外出时用）'}
            </button>
            {settings.mode === 'vacation' && (
              <p className="text-[13px] text-[#7a5c14] mt-2">假期模式：本周不考核 308，只记录不提醒，好好玩 ✦</p>
            )}
            <p className="font-display text-[2.4rem] num mt-2 text-[var(--navy)]">
              ¥ {fmt(wSpent)}
              {settings.mode !== 'vacation' && (
                <span className="text-[15px] text-[var(--ink-mute)] font-sans"> / {fmt(settings.weekLimit)}</span>
              )}
            </p>
            {settings.mode === 'vacation' ? (
              <p className="text-[13px] mt-2 text-[#7a5c14]]">假期模式 · 只记录不考核，开开心心花</p>
            ) : (
              <>
                <div className="h-2.5 rounded-full bg-white/70 mt-2 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${wPct}%`,
                      background: wPct >= 100 ? '#c05f4e' : wPct >= 80 ? '#e8a25f' : 'var(--teal)',
                    }}
                  />
                </div>
                <p className={`text-[13px] mt-2 num ${wSpent > settings.weekLimit ? 'text-[#a05252]' : 'text-[var(--ink-soft)]'}`}>
                  {wSpent > settings.weekLimit
                    ? `超了 ¥ ${fmt(wSpent - settings.weekLimit)}，周末悠着点`
                    : `本周还能花 ¥ ${fmt(settings.weekLimit - wSpent)}`}
                </p>
              </>
            )}
          </div>
          <div className="card px-5 py-4">
            <h3 className="font-display text-[15px] mb-2.5">周末 vs 周中</h3>
            <div className="flex justify-between text-[14px] mb-1.5">
              <span className="text-[var(--ink-soft)]">周末（出去玩）</span>
              <span className="num font-medium">¥ {fmt(weekendSpent)}</span>
            </div>
            <div className="flex justify-between text-[14px]">
              <span className="text-[var(--ink-soft)]">周中（上课日）</span>
              <span className="num">¥ {fmt(weekdaySpent)}</span>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <button onClick={() => setMonthOffset((o) => o - 1)} className="press pill pill-btn bg-white/70 text-[var(--ink-soft)]" aria-label="上个月">
              ←
            </button>
            <h2 className="font-display text-[16px]">{monthLabel(shownMonth)}</h2>
            <button
              onClick={() => setMonthOffset((o) => Math.min(0, o + 1))}
              disabled={monthOffset >= 0}
              className="press pill pill-btn bg-white/70 text-[var(--ink-soft)] disabled:opacity-30"
              aria-label="下个月"
            >
              →
            </button>
          </div>
          <div className="card px-5 py-4">
            <div className="flex justify-between text-[14px] mb-1.5">
              <span className="text-[var(--ink-soft)]">收入</span>
              <span className="num text-[#2f5d3a]">+ ¥ {fmt(ms.incomeTotal)}</span>
            </div>
            <div className="flex justify-between text-[14px]">
              <span className="text-[var(--ink-soft)]">支出</span>
              <span className="num">− ¥ {fmt(ms.expenseTotal)}</span>
            </div>
            <div className="border-t border-[var(--line)] mt-2.5 pt-2.5 flex justify-between items-baseline">
              <span className="text-[15px]">本月结余</span>
              <span className="font-display text-[1.5rem] num text-[var(--navy)]">¥ {fmt(ms.incomeTotal - ms.expenseTotal)}</span>
            </div>
            {isCurrentMonth &&
              (reconciled ? (
                <p className="text-xs text-[#2f5d3a] mt-2">✓ 本月已和银行卡对过账</p>
              ) : (
                <ReconcileCard
                  expected={ms.incomeTotal - ms.expenseTotal}
                  onConfirm={(v) => {
                    const b = { ...settings.balances }
                    b.bank = Math.round(((b.bank ?? 0) + v) * 100) / 100
                    setSettings({
                      ...settings,
                      balances: b,
                      reconciliations: [...settings.reconciliations, { month: shownMonth, amount: v, at: Date.now() }],
                    })
                    showToast('对账完成，结余已进银行卡')
                  }}
                />
              ))}
          </div>
          {byCat.length > 0 && (
            <div className="card px-5 py-4">
              <h3 className="font-display text-[15px] mb-2.5">分类去向</h3>
              {byCat.map(([c, v]) => (
                <div key={c} className="flex justify-between items-center text-[14px] py-1">
                  <span className="pill" style={{ background: catColor(c), color: 'var(--ink)' }}>
                    {c}
                  </span>
                  <span className="num">¥ {fmt(v)}</span>
                </div>
              ))}
            </div>
          )}
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(exportText(txs, shownMonth))
                showToast('已复制，可以发给小K')
              } catch {
                showToast('复制失败，请重试')
              }
            }}
            className="press rounded-full border-[1.5px] border-[var(--navy)] text-[var(--navy)] py-3 text-[15px] bg-white/40 hover:bg-white/70"
          >
            复制{monthLabel(shownMonth)}小结
          </button>
        </>
      )}

      <div>
        <p className="text-xs text-[var(--ink-mute)] mb-2">
          {view === 'week' ? '本周流水' : '本月流水'} · {list.length} 笔
        </p>
        <TxList txs={list} onDelete={onDelete} />
      </div>
    </div>
  )
}

function BalancesCard({ settings, setSettings }: { settings: Settings; setSettings: (s: Settings) => void }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [val, setVal] = useState('')
  const commit = (key: string) => {
    const v = parseFloat(val)
    if (!Number.isNaN(v) && v >= 0) {
      setSettings({
        ...settings,
        balances: { ...settings.balances, [key]: Math.round(v * 100) / 100 },
      })
    }
    setEditing(null)
  }
  return (
    <div className="card px-5 py-4">
      <h3 className="font-display text-[15px] mb-2.5">账户余额</h3>
      {ACCOUNTS.map((a) => (
        <div key={a.key} className="flex justify-between items-center py-1">
          <span className="text-[14px] text-[var(--ink-soft)]">{a.name}</span>
          {editing === a.key ? (
            <span className="flex items-center gap-2">
              <input
                autoFocus
                type="number"
                min="0"
                step="0.01"
                value={val}
                onChange={(e) => setVal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && commit(a.key)}
                className="input w-28 num !py-1 !text-[13px]"
              />
              <button onClick={() => commit(a.key)} className="press pill pill-btn bg-[var(--navy)] text-white !py-1">
                确定
              </button>
            </span>
          ) : (
            <span className="flex items-center gap-2.5">
              <span className="num text-[15px]">¥ {fmt(settings.balances[a.key] ?? 0)}</span>
              <button
                onClick={() => {
                  setEditing(a.key)
                  setVal(`${settings.balances[a.key] ?? 0}`)
                }}
                className="press text-xs text-[var(--ink-mute)] underline underline-offset-2 hover:text-[var(--navy)]"
              >
                调整
              </button>
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

function ReconcileCard({ expected, onConfirm }: { expected: number; onConfirm: (v: number) => void }) {
  const [val, setVal] = useState('')
  const v = parseFloat(val)
  return (
    <div className="mt-2.5 rounded-xl bg-white/60 px-3.5 py-3">
      <p className="text-[13px] text-[var(--ink-soft)]">把结余存进银行卡了吗？填实际存入金额对账：</p>
      <div className="flex gap-2 mt-2">
        <input
          value={val}
          onChange={(e) => setVal(e.target.value.replace(/[^0-9.]/g, ''))}
          placeholder={`账本结余 ${fmt(expected)}`}
          inputMode="decimal"
          className="input flex-1 num !py-2"
        />
        <button
          onClick={() => !Number.isNaN(v) && v >= 0 && onConfirm(Math.round(v * 100) / 100)}
          disabled={Number.isNaN(v)}
          className="press pill pill-btn bg-[var(--navy)] text-white disabled:opacity-30"
        >
          对账
        </button>
      </div>
      {v >= 0 && Math.abs(v - expected) > 0.01 && (
        <p className="text-xs text-[#a05252] mt-1.5 num">
          和账本差 ¥ {fmt(Math.abs(v - expected))}，想想差在哪（提现手续费？漏记了一笔？）
        </p>
      )}
    </div>
  )
}

function TxList({ txs, onDelete }: { txs: Tx[]; onDelete: (id: string) => void }) {
  if (txs.length === 0) {
    return (
      <div className="card px-6 py-10 text-center text-sm text-[var(--ink-mute)]">
        这里还空着
        <br />
        去「记一笔」写下第一笔吧
      </div>
    )
  }
  const groups = new Map<string, Tx[]>()
  for (const t of txs) {
    const arr = groups.get(t.date) ?? []
    arr.push(t)
    groups.set(t.date, arr)
  }
  const acctName = (key: string) => ACCOUNTS.find((a) => a.key === key)?.name ?? key
  return (
    <div className="flex flex-col gap-4">
      {[...groups.entries()].map(([date, items]) => (
        <section key={date}>
          <div className="flex justify-between items-baseline mb-1.5">
            <h3 className="font-display text-[14px] text-[var(--ink-soft)]">
              {dateLabel(date)} <span className="text-xs text-[var(--ink-mute)]">{dayInfo(date).short}</span>
            </h3>
          </div>
          <ul className="card divide-y divide-[var(--line)]">
            {items.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="pill" style={{ background: t.type === 'expense' ? catColor(t.category) : '#d9ead9', color: 'var(--ink)' }}>
                  {t.category}
                </span>
                <div className="flex-1 min-w-0">
                  {t.note && <p className="text-[13.5px] truncate">{t.note}</p>}
                  <p className="text-xs text-[var(--ink-mute)]">
                    {t.time} · {acctName(t.account)}
                  </p>
                </div>
                <span className={`num text-[15px] ${t.type === 'expense' ? '' : 'text-[#2f5d3a]'}`}>
                  {t.type === 'expense' ? '-' : '+'}
                  {fmt(t.amount)}
                </span>
                <button
                  onClick={() => onDelete(t.id)}
                  aria-label="删除这笔"
                  className="press text-[var(--ink-mute)] hover:text-[#a05252] text-lg leading-none px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--navy)] rounded"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function shiftMonth(mk: string, delta: number): string {
  const [y, m] = mk.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}`
}

/* ———————— 奖状 ———————— */

function AwardsPanel({ verdicts, weekLimit }: { verdicts: WeekVerdict[]; weekLimit: number }) {
  const sorted = [...verdicts].sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1))
  const okCount = verdicts.filter((v) => v.ok).length

  if (sorted.length === 0) {
    return (
      <div className="card px-6 py-14 text-center text-sm text-[var(--ink-mute)] leading-relaxed">
        还没有奖状
        <br />
        这一周花完，周末来收你的第一张
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-[var(--ink-soft)] text-center">
        已收藏 {sorted.length} 张 · 守住限额 {okCount} 次 · 每周限额 ¥ {fmt(weekLimit)}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {sorted.map((v) => (
          <div
            key={v.weekStart}
            className={`press card px-4 py-5 flex flex-col items-center text-center gap-1.5 ${
              v.ok ? 'border-[var(--sand)]' : 'opacity-90'
            }`}
          >
            {v.ok ? (
              <>
                <span className="text-[11px] tracking-widest text-[#a0742a]">✦ HONOR ✦</span>
                <p className="font-display text-[1.05rem] leading-snug text-[var(--navy)]">{v.title}</p>
              </>
            ) : (
              <p className="font-display text-[0.95rem] leading-snug text-[var(--ink-soft)] px-1">“{v.title}”</p>
            )}
            <p className="text-[11px] text-[var(--ink-mute)] mt-1">{v.label}</p>
            <p className="text-[11px] num text-[var(--ink-soft)]">
              本周花了 ¥ {fmt(v.spent)} · {v.ok ? '守住限额' : '超出限额'}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ———————— 心愿 ———————— */

function WishesPanel({
  settings,
  setSettings,
  onComplete,
}: {
  settings: Settings
  setSettings: (s: Settings) => void
  onComplete: (w: Wish) => void
}) {
  const bank = settings.balances.bank ?? 0
  const active = settings.wishes.filter((w) => !w.done)
  const done = settings.wishes.filter((w) => w.done)
  const base = baseSavings(settings.wishes, bank)
  const [newName, setNewName] = useState('')
  const [newTarget, setNewTarget] = useState('')
  const [allocId, setAllocId] = useState<string | null>(null)
  const [allocVal, setAllocVal] = useState('')

  const addWish = () => {
    const target = parseFloat(newTarget)
    if (!newName.trim() || Number.isNaN(target) || target <= 0) return
    setSettings({
      ...settings,
      wishes: [...settings.wishes, { id: uid(), name: newName.trim(), target: Math.round(target * 100) / 100, allocated: 0, done: false }],
    })
    setNewName('')
    setNewTarget('')
  }

  const commitAlloc = (wishId: string) => {
    const v = parseFloat(allocVal)
    if (Number.isNaN(v) || v < 0) {
      setAllocId(null)
      return
    }
    const w = settings.wishes.find((x) => x.id === wishId)
    if (!w) return
    const after = Math.min(v, base + w.allocated)
    setSettings({
      ...settings,
      wishes: settings.wishes.map((x) => (x.id === wishId ? { ...x, allocated: Math.round(after * 100) / 100 } : x)),
    })
    setAllocId(null)
    setAllocVal('')
  }

  // 微信转银行（含 0.1% 手续费）小工具
  const [transferVal, setTransferVal] = useState('')
  const tAmount = parseFloat(transferVal)
  const tFee = !Number.isNaN(tAmount) ? Math.round(tAmount * WITHDRAW_FEE_RATE * 100) / 100 : 0

  return (
    <div className="flex flex-col gap-4">
      <div className="card px-5 py-4 flex justify-between items-baseline">
        <span className="text-sm text-[var(--ink-soft)]">银行卡余额</span>
        <span className="font-display text-[1.9rem] num text-[var(--navy)]">¥ {fmt(bank)}</span>
      </div>

      <div className="card px-5 py-4">
        <div className="flex justify-between items-baseline">
          <span className="text-[15px]">基础存款</span>
          <span className="font-display text-[1.3rem] num">¥ {fmt(base)}</span>
        </div>
        <p className="text-xs text-[var(--ink-mute)] mt-1">不分配给心愿的钱都留在这里，和心愿的划分加起来 = 银行卡余额</p>
      </div>

      <div>
        <p className="text-xs text-[var(--ink-mute)] mb-2">心愿清单</p>
        {active.length === 0 && (
          <p className="card px-4 py-4 text-[13px] text-[var(--ink-mute)]">还没有心愿，加一个吧——比如寒假去镇江找张燕清</p>
        )}
        <div className="flex flex-col gap-3">
          {active.map((w) => (
            <div key={w.id} className="card px-4 py-3.5">
              <div className="flex justify-between items-baseline">
                <p className="text-[15px]">{w.name}</p>
                <p className="num text-[15px]">
                  <span className={w.allocated >= w.target ? 'text-[#2f5d3a] font-medium' : ''}>¥ {fmt(w.allocated)}</span>
                  <span className="text-[var(--ink-mute)]"> / {fmt(w.target)}</span>
                </p>
              </div>
              <div className="h-1.5 rounded-full bg-white/80 mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{ width: `${Math.min(100, (w.allocated / w.target) * 100)}%`, background: 'var(--teal)' }}
                />
              </div>
              <div className="flex gap-2 mt-2.5">
                {allocId === w.id ? (
                  <>
                    <input
                      autoFocus
                      value={allocVal}
                      onChange={(e) => setAllocVal(e.target.value.replace(/[^0-9.]/g, ''))}
                      onKeyDown={(e) => e.key === 'Enter' && commitAlloc(w.id)}
                      placeholder={`从基础存款划（现有 ¥${fmt(base + w.allocated)}）`}
                      inputMode="decimal"
                      className="input flex-1 num !py-1.5 !text-[13px]"
                    />
                    <button onClick={() => commitAlloc(w.id)} className="press pill pill-btn bg-[var(--navy)] text-white">
                      确定
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => { setAllocId(w.id); setAllocVal(`${w.allocated}`) }} className="press pill pill-btn bg-white/70 text-[var(--navy)]">
                      调整划分
                    </button>
                    {w.allocated >= w.target && (
                      <button onClick={() => onComplete(w)} className="press pill pill-btn bg-[var(--teal)] text-white">
                        ✓ 达成，买下它
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2 mt-3">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="心愿名称" maxLength={16} className="input flex-1 !py-2 !text-[13px]" />
          <input value={newTarget} onChange={(e) => setNewTarget(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="金额" inputMode="decimal" className="input w-24 num !py-2 !text-[13px]" />
          <button onClick={addWish} className="press pill pill-btn bg-[var(--navy)] text-white">
            ＋
          </button>
        </div>
      </div>

      {done.length > 0 && (
        <div>
          <p className="text-xs text-[var(--ink-mute)] mb-2">已达成</p>
          <div className="flex flex-col gap-2">
            {done.map((w) => (
              <div key={w.id} className="card px-4 py-3 flex justify-between items-baseline opacity-75">
                <p className="text-[14px] line-through">{w.name}</p>
                <p className="text-xs text-[var(--ink-mute)] num">
                  ¥ {fmt(w.target)} · {w.doneAt ?? ''} 已买下
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card px-4 py-3.5">
        <p className="text-[14px] mb-1.5">微信 → 银行转账</p>
        <p className="text-xs text-[var(--ink-mute)] mb-2">提现手续费 0.1%，自动记一笔「其他」支出，方便对账</p>
        <div className="flex gap-2">
          <input value={transferVal} onChange={(e) => setTransferVal(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="转多少" inputMode="decimal" className="input flex-1 num !py-2 !text-[13px]" />
          <button
            onClick={() => {
              if (Number.isNaN(tAmount) || tAmount <= 0) return
              const b = { ...settings.balances }
              b.wechat = Math.round(((b.wechat ?? 0) - tAmount - tFee) * 100) / 100
              b.bank = Math.round(((b.bank ?? 0) + tAmount) * 100) / 100
              setSettings({ ...settings, balances: b })
              setTransferVal('')
            }}
            className="press pill pill-btn bg-[var(--navy)] text-white"
          >
            转
          </button>
        </div>
        {!Number.isNaN(tAmount) && tAmount > 0 && (
          <p className="text-xs text-[var(--ink-mute)] mt-1.5 num">
            微信扣 ¥ {fmt(tAmount + tFee)}（含手续费 ¥ {fmt(tFee)}），银行到账 ¥ {fmt(tAmount)}
          </p>
        )}
      </div>

    </div>
  )
}
