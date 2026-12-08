import { useEffect, useRef, useState } from 'react'
import {
  generateQuizRound,
  formatQuizShareText,
  localDateKey,
  readDailyQuizStats,
  recordDailyQuizResult,
  type DailyQuizStats,
  type QuizQuestion,
} from '../lib/dailyQuiz'
import {
  loadSearchIndex,
  type SearchIndex,
  type SearchItem,
} from '../lib/globalSearch'
import { OPEN_DAILY_QUIZ_EVENT } from '../lib/uiEvents'
import { announceEvent, writeEventToUrl } from '../lib/eventLink'
import {
  useEraRange,
  useTimelineYear,
  useYearPush,
} from '../lib/timelineBridge'
import { writeTimelineToUrl } from '../lib/timelineUrl'
import {
  eraSlotsForTopic,
  topicForEra,
  useTopic,
} from '../state/TopicContext'
import { setPendingYear } from '../state/pendingYear'
import { yearLabel } from '../lib/readingPrefs'

/**
 * 每日歷史挑戰視窗（底欄「挑戰」按鈕開啟）。
 *
 * 出題素材來自建置時產出的 search-index.json，全部照實引用，
 * 不合成史實（邏輯在 src/lib/dailyQuiz.ts）。每日題目由日期決定種子，
 * 同一天任何人開都是同一組題；「隨機練習」用時間種子，不限次數。
 * 戰績存 localStorage，連續天數規則見 dailyQuiz.ts。
 */

/** 較高層視窗：它們開著時，Esc 不得關挑戰視窗（讓 Esc 先還給它們）。 */
const HIGHER_MODAL_SELECTORS = [
  '.event-detail',
  '[data-top-modal="dossier"]',
  '.gsearch',
  '.sameyear',
  '.portrait-gallery',
  '.story-tours-modal',
  '.atlas-export',
].join(',')

type Phase =
  | { name: 'loading' }
  | { name: 'failed' }
  | { name: 'playing'; questions: QuizQuestion[]; answers: (boolean | null)[] }
  | { name: 'done'; questions: QuizQuestion[]; results: boolean[] }
  | { name: 'summary' }

export function DailyQuizModal() {
  const { topic, activeEra, setEraForTopic, setTopic } = useTopic()
  const pushYear = useYearPush()
  const eraRange = useEraRange()
  const timelineYear = useTimelineYear()
  const currentYear = eraRange?.value ?? timelineYear
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState<SearchIndex | null>(null)
  const [phase, setPhase] = useState<Phase>({ name: 'loading' })
  const [qIndex, setQIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [stats, setStats] = useState<DailyQuizStats | null>(null)
  const [today, setToday] = useState('')
  const [entryDone, setEntryDone] = useState(false)
  const [shareStatus, setShareStatus] = useState<string | null>(null)
  const [isDaily, setIsDaily] = useState(true)
  const shareTimer = useRef<number | undefined>(undefined)

  const say = (message: string) => {
    setShareStatus(message)
    window.clearTimeout(shareTimer.current)
    shareTimer.current = window.setTimeout(() => setShareStatus(null), 6000)
  }

  useEffect(() => () => window.clearTimeout(shareTimer.current), [])

  // 開啟事件（底欄按鈕）：同時讀戰績，決定進「總結」還是直接出題
  useEffect(() => {
    const onOpen = () => {
      const key = localDateKey()
      const loaded = readDailyQuizStats()
      setToday(key)
      setStats(loaded)
      setEntryDone(loaded.lastCompletedDate === key)
      setShareStatus(null)
      setOpen(true)
    }
    window.addEventListener(OPEN_DAILY_QUIZ_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_DAILY_QUIZ_EVENT, onOpen)
  }, [])

  // 開啟時載入索引（失敗顯示提示；下一次開啟會重試）
  useEffect(() => {
    if (!open) return
    if (index !== null) return
    let alive = true
    loadSearchIndex().then((loaded) => {
      if (!alive) return
      if (loaded) setIndex(loaded)
      else setPhase({ name: 'failed' })
    })
    return () => {
      alive = false
    }
  }, [open, index])

  // 開局面：今日已完成 → 總結；否則直接出題。
  // 只在開啟與索引到手時決定，戰績更新（完成一輪）不再重跑，
  // 否則會把「本輪總結」畫面蓋掉。
  useEffect(() => {
    if (!open || index === null) return
    if (entryDone) {
      setIsDaily(true)
      setPhase({ name: 'summary' })
      return
    }
    startRound(`daily-${today}`, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, index, entryDone])

  const startRound = (seed: string, daily: boolean) => {
    if (index === null) return
    const questions = generateQuizRound(index, seed, 5)
    if (questions.length === 0) {
      setPhase({ name: 'failed' })
      return
    }
    setIsDaily(daily)
    setQIndex(0)
    setPicked(null)
    setShareStatus(null)
    setPhase({
      name: 'playing',
      questions,
      answers: questions.map(() => null),
    })
  }

  // 鍵盤：Esc 關閉（較高層視窗開著時不動）；數字鍵 1–4 選答案
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (!open) return
      if (ev.key === 'Escape') {
        if (document.querySelector(HIGHER_MODAL_SELECTORS)) return
        ev.stopPropagation()
        setOpen(false)
        return
      }
      if (phase.name !== 'playing' || picked !== null) return
      const n = Number(ev.key)
      if (!Number.isInteger(n) || n < 1 || n > 4) return
      const target = ev.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      const q = phase.questions[qIndex]
      const choice = q.choices[n - 1]
      if (choice) answer(choice.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })

  const answer = (choiceId: string) => {
    if (phase.name !== 'playing' || picked !== null) return
    setPicked(choiceId)
    const q = phase.questions[qIndex]
    const ok = choiceId === q.answerId
    const nextAnswers = phase.answers.slice()
    nextAnswers[qIndex] = ok
    if (qIndex + 1 < phase.questions.length) {
      setPhase({ ...phase, answers: nextAnswers })
      return
    }
    // 最後一題：僅每日模式寫入戰績，隨機練習不覆寫今日成績與連續天數
    const results = nextAnswers.map((a) => a === true)
    if (isDaily) {
      const next = recordDailyQuizResult(today, results)
      setStats(next)
    }
    setPhase({ name: 'done', questions: phase.questions, results })
  }

  const nextQuestion = () => {
    setPicked(null)
    setQIndex((i) => i + 1)
  }

  const goEvent = (item: SearchItem) => {
    // 索引內容由建置腳本保證有效，但仍實測槽位是否存在。
    const itemTopic = topicForEra(item.e)
    if (!itemTopic || itemTopic !== item.t) {
      say(`「${item.n}」不屬於任何已知時代，無法跳轉。`)
      return
    }
    const slot = eraSlotsForTopic(itemTopic).find((s) => s.id === item.e)
    if (!slot) {
      say(`時代「${item.e}」已不存在，無法跳轉。`)
      return
    }
    const sameEra = topic === itemTopic && activeEra === item.e
    const eventId = item.id ?? null
    setOpen(false)
    setPendingYear(item.y)
    setEraForTopic(itemTopic, item.e)
    setTopic(itemTopic)
    writeTimelineToUrl({ year: item.y, month: null })
    if (sameEra) {
      announceEvent(eventId)
    } else {
      writeEventToUrl(eventId)
    }
    pushYear(item.y, slot, sameEra, say)
    if (sameEra && currentYear === item.y && !eventId) {
      say(`已在 ${slot.label} ${yearLabel(item.y)}。`)
    }
  }

  const shareText = () => {
    if (phase.name === 'done') {
      return formatQuizShareText({
        dateKey: today,
        isDaily,
        results: phase.results,
        streak: stats?.streak ?? 0,
        shareUrl: window.location.origin,
      })
    }
    if (
      phase.name === 'summary' &&
      stats?.lastResults &&
      stats.lastResults.length > 0
    ) {
      return formatQuizShareText({
        dateKey: today,
        isDaily: true,
        results: stats.lastResults,
        streak: stats.streak,
        shareUrl: window.location.origin,
      })
    }
    return ''
  }

  const copyShare = async () => {
    const text = shareText()
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      say('已複製到剪貼簿。')
    } catch {
      say(`複製失敗，請手動選取：\n${text}`)
    }
  }

  if (!open) return null

  const question =
    phase.name === 'playing' ? phase.questions[qIndex] : null

  return (
    <div
      className="daily-quiz"
      role="dialog"
      aria-modal="true"
      aria-label="每日歷史挑戰"
    >
      <button
        type="button"
        className="daily-quiz__backdrop"
        aria-label="關閉每日挑戰"
        onClick={() => setOpen(false)}
      />
      <section className="daily-quiz__panel">
        <header className="daily-quiz__head">
          <h2>
            {isDaily ? `每日挑戰 ${today}` : '隨機練習'}
          </h2>
          <button
            type="button"
            className="daily-quiz__close"
            onClick={() => setOpen(false)}
          >
            關閉
          </button>
        </header>

        {phase.name === 'loading' ? (
          <p className="daily-quiz__hint">載入中…</p>
        ) : null}

        {phase.name === 'failed' ? (
          <div className="daily-quiz__body">
            <p className="daily-quiz__hint">
              題庫載入失敗，請確認搜尋索引存在後重新整理頁面再試。
            </p>
            <button
              type="button"
              className="daily-quiz__primary"
              onClick={() => {
                setPhase({ name: 'loading' })
                loadSearchIndex().then((loaded) => {
                  if (loaded) setIndex(loaded)
                  else setPhase({ name: 'failed' })
                })
              }}
            >
              重試
            </button>
          </div>
        ) : null}

        {phase.name === 'summary' && stats ? (
          <div className="daily-quiz__body">
            <p className="daily-quiz__summary-title">今日挑戰已完成</p>
            <p className="daily-quiz__summary-line">
              上次成績：{stats.lastScore ?? 0}／
              {(stats.lastResults ?? []).length || '—'}
            </p>
            {stats.lastResults && stats.lastResults.length > 0 ? (
              <p
                className="daily-quiz__summary-line"
                aria-label={`作答結果：答對 ${stats.lastResults.filter(Boolean).length} 題，共 ${stats.lastResults.length} 題`}
              >
                {stats.lastResults.map((ok) => (ok ? '🟩' : '🟥')).join('')}
              </p>
            ) : null}
            <p className="daily-quiz__summary-line">
              連續挑戰 {stats.streak} 天（最佳 {stats.bestStreak} 天）
            </p>
            <div className="daily-quiz__actions">
              {stats.lastResults && stats.lastResults.length > 0 ? (
                <button
                  type="button"
                  className="daily-quiz__secondary"
                  onClick={() => void copyShare()}
                >
                  複製成績
                </button>
              ) : null}
              <button
                type="button"
                className="daily-quiz__primary"
                onClick={() => startRound(`practice-${Date.now()}`, false)}
              >
                隨機練習
              </button>
              <button
                type="button"
                className="daily-quiz__secondary"
                onClick={() => startRound(`daily-${today}`, true)}
              >
                重玩今日題目
              </button>
            </div>
            {shareStatus ? (
              <p className="daily-quiz__hint" role="status" aria-live="polite">
                {shareStatus}
              </p>
            ) : null}
          </div>
        ) : null}

        {phase.name === 'done' ? (
          <div className="daily-quiz__body">
            <p className="daily-quiz__summary-title">
              本輪 {phase.results.filter(Boolean).length}／
              {phase.results.length} 題正確
            </p>
            <p
              className="daily-quiz__summary-line"
              aria-label={`作答結果：答對 ${phase.results.filter(Boolean).length} 題，共 ${phase.results.length} 題`}
            >
              {phase.results.map((ok) => (ok ? '🟩' : '🟥')).join('')}
            </p>
            <ul className="daily-quiz__review">
              {phase.questions.map((q, i) => (
                <li key={q.id} className="daily-quiz__review-item">
                  <span
                    className={
                      phase.results[i]
                        ? 'daily-quiz__mark is-ok'
                        : 'daily-quiz__mark is-bad'
                    }
                    aria-hidden="true"
                  >
                    {phase.results[i] ? '✓' : '✗'}
                  </span>
                  <span className="daily-quiz__review-text">
                    {q.prompt}
                    <span className="daily-quiz__review-explain">
                      {q.explanation}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="daily-quiz__link"
                    onClick={() => goEvent(q.sourceEvent)}
                  >
                    前往地圖查看
                  </button>
                </li>
              ))}
            </ul>
            <div className="daily-quiz__actions">
              <button
                type="button"
                className="daily-quiz__primary"
                onClick={() => void copyShare()}
              >
                複製成績
              </button>
              <button
                type="button"
                className="daily-quiz__secondary"
                onClick={() => startRound(`practice-${Date.now()}`, false)}
              >
                隨機練習
              </button>
            </div>
            {shareStatus ? (
              <p className="daily-quiz__hint" role="status" aria-live="polite">
                {shareStatus}
              </p>
            ) : null}
          </div>
        ) : null}

        {phase.name === 'playing' && question ? (
          <div className="daily-quiz__body">
            <p className="daily-quiz__progress" aria-live="polite">
              第 {qIndex + 1} 題，共 {phase.questions.length} 題
            </p>
            <p className="daily-quiz__prompt">{question.prompt}</p>
            {question.clue ? (
              <p className="daily-quiz__clue">線索：{question.clue}</p>
            ) : null}
            <div className="daily-quiz__choices">
              {question.choices.map((choice, i) => {
                const isAnswer = choice.id === question.answerId
                const isPicked = picked === choice.id
                let cls = 'daily-quiz__choice'
                if (picked !== null) {
                  if (isAnswer) cls += ' is-answer'
                  else if (isPicked) cls += ' is-wrong'
                  else cls += ' is-dim'
                }
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className={cls}
                    disabled={picked !== null}
                    onClick={() => answer(choice.id)}
                  >
                    <span className="daily-quiz__choice-num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <span className="daily-quiz__choice-label">
                      {choice.label}
                    </span>
                  </button>
                )
              })}
            </div>
            {picked !== null ? (
              <div className="daily-quiz__explain">
                <p className="daily-quiz__explain-text">{question.explanation}</p>
                {qIndex + 1 < phase.questions.length ? (
                  <button
                    type="button"
                    className="daily-quiz__primary"
                    onClick={nextQuestion}
                  >
                    下一題
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="daily-quiz__hint">
                按數字鍵 1–4 或點選答案；按 Esc 關閉。
              </p>
            )}
          </div>
        ) : null}
      </section>
    </div>
  )
}