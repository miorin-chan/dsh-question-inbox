import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { PendingQuestion } from '@deepseek-ai/dsh-client-ui-user-questions/client'
import { extractMarkdownPlainText } from '@deepseek-ai/dsh-client-ui-primitives'
import { NS } from './locale.js'
import { ordinary, type Drafts } from './draft.js'
import { createPanels, type Activation, type Overlay } from './view.js'

interface Item {
  id: string
  title: string
  kindLabel: string
  subtitle: string
  timestamp: number
  meta: string
  tooltip: string
  urgency: 'attention'
  tone: 'brand' | 'warn'
  interactive: true
  ariaHasPopup?: 'dialog'
  active?: boolean
  sessionId?: string
}

type Listener = () => void
export interface Source {
  id: string
  order: number
  subscribeWhen: 'always'
  items: { getSnapshot(): readonly Item[], subscribe(fn: Listener): () => void }
  onActivate(id: string, context: Activation): void
  keepMounted: { getSnapshot(): boolean, subscribe(fn: Listener): () => void }
  renderOverlay(overlay: Overlay): React.ReactNode
}

function supported(p: PendingQuestion) {
  return (p.kind === 'question' || p.kind === 'plan-review')
    && p.review === undefined && typeof p.getSnapshot === 'function' && typeof p.subscribe === 'function'
    && Array.isArray(p.questions) && p.questions.length > 0 && p.questions.every(q =>
      typeof q?.question === 'string' && (q.intent === undefined || (q.intent?.kind === 'plan-review' && p.kind === 'plan-review')))
}

function ready(p: PendingQuestion) {
  const state = p.getSnapshot()
  return !state.closed && (state.channel === 'waterfall' || state.channel === 'rpc')
}

function titleOf(p: PendingQuestion) {
  const first = p.questions[0]
  const heading = p.kind === 'plan-review' && typeof first.detail === 'string'
    ? extractMarkdownPlainText(first.detail, { mode: 'first-line' }).trim() : ''
  return heading || first.question.trim() || (typeof first.header === 'string' ? first.header.trim() : '')
}

interface Entry { id: string, title: string, timestamp: number }

/** One registration may be suppressed and resumed repeatedly. No live feed during suppression. */
export function createSource(ctx: Context, drafts: Drafts) {
  let nextId = 0
  let disposed = false
  let snapshot: Item[] = []
  const listeners = new Set<Listener>()
  const known = new WeakMap<PendingQuestion, Entry>()
  const visible = new Map<string, PendingQuestion>()
  let stop: (() => void) | undefined
  const panels = createPanels(ctx, drafts)

  function start() {
    const pending = ctx.uiSession.pendingInteractions
    const watches = new Map<PendingQuestion, () => void>()
    let timer: ReturnType<typeof setInterval> | undefined
    let live = true

    function publish() {
      if (!live) return
      const t = ctx.locale.bind(NS)
      const names = ctx.sessions.list.getSnapshot().byId
      const now = Date.now()
      snapshot = Array.from(visible, ([id, p]): Item => {
        const entry = known.get(p)!
        const kindLabel = t(p.kind === 'plan-review' ? 'planTag' : 'questionTag')
        const title = entry.title || kindLabel
        const subtitle = names[p.sessionId]?.displayTitle || p.sessionId
        const minutes = Math.floor((now - entry.timestamp) / 60000)
        const meta = minutes < 1 ? t('justNow') : minutes < 60 ? t('minutes', { count: minutes })
          : t('hours', { count: Math.floor(minutes / 60) })
        const popup = ordinary(p)
        const progress = popup ? drafts(p).getSnapshot() : undefined
        const hint = progress?.status === 'sending' ? t('sending') : progress?.dirty ? t('draft') : ''
        return { id, title, subtitle, kindLabel, timestamp: entry.timestamp, meta: hint ? `${hint} · ${meta}` : meta,
          ...(popup && { ariaHasPopup: 'dialog', active: panels.active() === p }),
          urgency: 'attention', tone: popup ? 'brand' : 'warn', interactive: true, sessionId: p.sessionId,
          tooltip: `${title}\n${t(popup ? 'answer' : 'openSession')} · ${subtitle}` }
      })
      if (visible.size && timer === undefined) timer = setInterval(publish, 15000)
      if (!visible.size && timer !== undefined) { clearInterval(timer); timer = undefined }
      for (const listener of listeners) listener()
    }

    function refresh() {
      if (!live) return
      const current = pending.getSnapshot()
      for (const [p, unsubscribe] of watches) {
        if (current.get(p.sessionId) === p && supported(p) && !p.getSnapshot().closed) continue
        watches.delete(p)
        unsubscribe()
        const entry = known.get(p)
        if (entry) visible.delete(entry.id)
      }
      for (const [sessionId, p] of current) {
        if (!p || (p.kind !== 'question' && p.kind !== 'plan-review') || p.sessionId !== sessionId
          || !supported(p) || p.getSnapshot().closed) continue
        if (!watches.has(p)) {
          // Cards can be published before their answer channel attaches. Ignore pure countdown updates.
          const draft = ordinary(p) ? drafts(p) : undefined
          draft?.reconcile()
          let previous = draft?.getSnapshot()
          const unwatchDraft = draft?.subscribe(() => {
            const next = draft.getSnapshot()
            const changed = previous?.dirty !== next.dirty || previous?.status !== next.status
            previous = next
            if (changed) refresh()
          })
          const unsubscribe = p.subscribe(() => {
            if (!live || !watches.has(p)) return
            draft?.reconcile()
            const entry = known.get(p)
            const status = draft?.getSnapshot().status
            const show = ready(p) && status !== 'sent' && status !== 'cancelled'
            if (p.getSnapshot().closed || !supported(p) || show !== (!!entry && visible.has(entry.id))) refresh()
          })
          watches.set(p, () => { unwatchDraft?.(); unsubscribe() })
        }
        let entry = known.get(p)
        const status = ordinary(p) ? drafts(p).getSnapshot().status : undefined
        if (!ready(p) || status === 'sent' || status === 'cancelled') {
          if (entry) visible.delete(entry.id)
          continue
        }
        if (!entry) {
          entry = { id: String(++nextId).padStart(16, '0'), timestamp: Date.now(), title: titleOf(p) }
          known.set(p, entry)
        }
        visible.set(entry.id, p)
      }
      publish()
    }

    const stops = [pending.subscribe(refresh), ctx.sessions.list.subscribe(publish), ctx.locale.subscribe(publish),
      panels.keepMounted.subscribe(publish), panels.mount()]
    refresh()
    return () => {
      live = false
      if (timer !== undefined) clearInterval(timer)
      for (const unsubscribe of stops) unsubscribe()
      for (const unsubscribe of watches.values()) unsubscribe()
      watches.clear()
      visible.clear()
      snapshot = []
    }
  }

  const source: Source = {
    id: NS, order: 10, subscribeWhen: 'always',
    keepMounted: panels.keepMounted,
    renderOverlay: panels.renderOverlay,
    items: {
      getSnapshot: () => snapshot,
      subscribe(fn) {
        if (disposed) return () => {}
        if (!listeners.size) stop = start()
        const notify = () => fn()
        listeners.add(notify)
        return () => {
          if (!listeners.delete(notify) || listeners.size) return
          stop?.()
          stop = undefined
        }
      },
    },
    onActivate(id, context) {
      const p = visible.get(id)
      if (!p || ctx.uiSession.pendingInteractions.getSnapshot().get(p.sessionId) !== p || !supported(p) || !ready(p)) return
      if (ordinary(p)) return panels.open(p, context)
      context.closePopover()
      ctx.uiWorkspace.openSession(p.sessionId)
    },
  }
  return { source, dispose() { disposed = true; listeners.clear(); stop?.(); stop = undefined } }
}
