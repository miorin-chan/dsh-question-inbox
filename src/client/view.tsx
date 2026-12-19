import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { ComposerChainProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PendingQuestion, QuestionComposerProps } from '@deepseek-ai/dsh-client-ui-user-questions/client'
import { ComposerNotice, InteractionPanel, InteractionSource, type PanelTrigger } from '@miorin/dsh-interaction-ui'
import { complete, optionText, ordinary, type Drafts } from './draft.js'
import { NS } from './locale.js'
import { styles } from './styles.js'

export interface Overlay { closePopover(): void, focusHeading(): void }
export interface Activation { closePopover(): void, rowElement: HTMLButtonElement, event: MouseEvent }
interface Selection { p: PendingQuestion, anchor: HTMLButtonElement, trigger?: PanelTrigger }
interface Props {
  ctx: Context
  drafts: Drafts
  current(p: PendingQuestion): boolean
}

/** The hub owns sidebar overlays. A composer in another document uses its own body portal. */
export function createPanels(ctx: Context, drafts: Drafts) {
  let active: Selection | undefined
  const listeners = new Set<() => void>()
  function select(next?: Selection) {
    active = next
    for (const fn of listeners) fn()
  }
  const keepMounted = {
    getSnapshot: () => !!active,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
  }
  const snapshot = () => active
  let scope: Props | undefined
  function HubPanel({ overlay }: { overlay: Overlay }) {
    const selected = useSyncExternalStore(keepMounted.subscribe, snapshot)
    if (!scope || !selected) return null
    return <AnswerPanel {...scope} selected={selected} overlay={overlay}
      clear={() => { if (active === selected) select() }} />
  }
  return {
    keepMounted, active: () => active?.p,
    renderOverlay: (overlay: Overlay) => <HubPanel overlay={overlay} />,
    open(p: PendingQuestion, { rowElement, event }: Activation) {
      if (active || !scope?.current(p) || !rowElement) return
      const trigger = event && { detail: event.detail, clientX: event.clientX, clientY: event.clientY }
      select({ p, anchor: rowElement, trigger })
    },
    mount() {
      const owner: Props = { ctx, drafts, current: p => scope === owner && ordinary(p) && !p.getSnapshot().closed
        && ctx.uiSession.pendingInteractions.getSnapshot().get(p.sessionId) === p }
      scope = owner
      const keys = new WeakMap<PendingQuestion, number>()
      let key = 0
      const release = ctx.slots.inject('conversation.composer', () => ctx.slots.register({
        name: 'conversation.composer', priority: -1, locale: NS,
        select: ({ pendingInteraction: p, sessionId }: ComposerChainProps) =>
          p?.kind === 'question' && p.sessionId === sessionId && ordinary(p) && !p.getSnapshot().closed ? p : null,
      }, ({ matched, useDocumentPortal }) => {
        if (!keys.has(matched)) keys.set(matched, ++key)
        return <Notice key={keys.get(matched)} {...owner} p={matched} useDocumentPortal={useDocumentPortal} />
      }))
      return () => { scope = undefined; release(); select() }
    },
  }
}

type Card = ReturnType<PendingQuestion['getSnapshot']>
type Translate = QuestionComposerProps['t']
function waiting(card: Card, text: Translate) {
  if (card.autoReject) return text('wait.rejectCountdown', { seconds: Math.ceil(card.autoReject.remainingMs / 1000) })
  if (card.state === 'continued') return text('wait.continued')
  if (!card.countdown) return ''
  if (card.waitState === 'editing' || card.waitState === 'waiting') return text('wait.held')
  return text(card.countdown.running ? 'wait.countdown' : 'wait.paused', { seconds: Math.ceil(card.countdown.remainingMs / 1000) })
}

function Notice({ p, useDocumentPortal, ...props }: Props & { p: PendingQuestion } & Pick<QuestionComposerProps, 'useDocumentPortal'>) {
  const Portal = useDocumentPortal()
  const [selected, setSelected] = useState<Selection>()
  const draft = props.drafts(p)
  const progress = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const card = useSyncExternalStore(p.subscribe, p.getSnapshot)
  const t = props.ctx.locale.bind(NS)
  const done = progress.status === 'sent' || progress.status === 'cancelled'
  if ((card.closed || done) && !selected) {
    return <ComposerNotice label={t(progress.status === 'sent' ? 'saved' : 'expired')} summary="" expanded={false} />
  }
  const summary = [waiting(card, props.ctx.locale.bind('question')), progress.status === 'sending' ? t('sending') : progress.dirty && t('draft'),
    p.questions[progress.index].question].filter(Boolean).join(' · ')
  return <>
    <ComposerNotice tone="brand" label={t('questionTag')} expanded={!!selected} summary={summary}
      onToggle={(open, anchor) => { if (open && props.current(p)) setSelected({ p, anchor }) }} />
    {selected && <Portal><AnswerPanel {...props} selected={selected} clear={() => setSelected(undefined)} /></Portal>}
  </>
}

function AnswerPanel({ ctx, selected, drafts, current, overlay, clear }: Props & {
  selected: Selection, overlay?: Overlay, clear(): void
}) {
  const { p, anchor, trigger } = selected
  const draft = drafts(p)
  const progress = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const { index, status, error } = progress
  const card = useSyncExternalStore(p.subscribe, p.getSnapshot)
  const pending = ctx.uiSession.pendingInteractions
  const live = useSyncExternalStore(fn => pending.subscribe(fn), () => current(p))
  const sessions = ctx.sessions.list
  const name = useSyncExternalStore(fn => sessions.subscribe(fn), () => sessions.getSnapshot().byId[p.sessionId]?.displayTitle || p.sessionId)
  useSyncExternalStore(fn => ctx.locale.subscribe(fn), () => ctx.locale.getSnapshot())
  const t = ctx.locale.bind(NS)
  const text = ctx.locale.bind('question')
  const [exit, setExit] = useState<'close' | 'navigate' | 'sent'>()
  const [confirm, setConfirm] = useState(false)
  const [expired, setExpired] = useState(false)
  const stale = expired || !live || card.closed || !ordinary(p)
  const sending = status === 'sending'
  const busy = !!exit || sending
  const body = useRef<HTMLDivElement>(null)
  const group = useId()
  const q = p.questions[index]
  const answer = progress.drafts[index]
  const last = index === p.questions.length - 1
  const canSend = !busy && !stale && card.channel !== 'none'
  const previousIndex = useRef(index)
  useLayoutEffect(() => {
    if (stale) setExpired(true)
    if (status === 'sent' || status === 'cancelled') setExit('sent')
  }, [stale, status])
  useLayoutEffect(() => {
    if (previousIndex.current === index) return
    previousIndex.current = index
    setConfirm(false)
    if (body.current) body.current.scrollTop = 0
    body.current?.focus({ preventScroll: true })
  }, [index])
  useLayoutEffect(() => {
    if (stale || exit) return
    const doc = anchor.ownerDocument
    const win = doc.defaultView!
    const hold = () => { if (!doc.hidden && current(p)) p.holdFocus?.() }
    const release = () => p.releaseFocus?.()
    const visibility = () => doc.hidden ? release() : hold()
    hold()
    p.getSnapshot().autoReject?.hold()
    win.addEventListener('blur', release)
    win.addEventListener('focus', hold)
    doc.addEventListener('visibilitychange', visibility)
    return () => {
      win.removeEventListener('blur', release)
      win.removeEventListener('focus', hold)
      doc.removeEventListener('visibilitychange', visibility)
      release()
    }
  }, [anchor, p, current, stale, exit])

  function act(event: React.MouseEvent, action: 'answer' | 'skip' | 'cancel') {
    if (!event.isTrusted || event.detail > 1 || stale || busy || !current(p)) return
    if (action === 'cancel' && !confirm) { setConfirm(true); return }
    setConfirm(false)
    if (!last && action !== 'cancel') draft.advance(action === 'skip')
    else void draft.send(() => current(p), action)
  }
  const feedback = error === 'resubmit' ? text('error.resubmit') : error === 'incomplete' ? text('error.incomplete')
    : error ? t(error) : card.channel === 'none' && !busy ? t('unavailable') : null
  const wait = waiting(card, text)
  const timed = card.countdown && (card.waitState === 'counting' || card.waitState === 'focused')
  return <InteractionPanel anchor={anchor} trigger={trigger} bodyRef={body} allowCloseWhileSubmitting
    phase={exit ? 'closing' : stale ? 'expired' : sending ? 'submitting' : 'ready'}
    title={stale && !busy ? t('expired') : `${t('answer')}  ${index + 1} / ${p.questions.length}`}
    closeLabel={t('close')} bodyLabel={q.question}
    onRequestClose={() => setExit('close')}
    onAfterClose={() => {
      clear()
      if (exit === 'navigate' && current(p)) { overlay?.closePopover(); ctx.uiWorkspace.openSession(p.sessionId) }
    }}
    restoreFocus={() => {
      if (exit === 'navigate') return true
      if (exit !== 'sent' && current(p) && anchor.isConnected && anchor.getClientRects().length) return false
      overlay?.focusHeading()
      return true
    }}
    source={<InteractionSource name={name} label={t('openSession')} disabled={busy || stale} onOpen={() => setExit('navigate')} />}
    feedback={stale ? null : feedback}
    footer={!stale && !!wait && <><span>{wait}</span>{timed && <button type="button" disabled={busy}
      onClick={() => { if (current(p)) p.takeTime() }}>{text('wait.takeTime')}</button>}</>}
    actions={stale ? null : <>
      {index > 0 && <button type="button" disabled={busy} onClick={() => draft.back()}>{text('nav.prev')}</button>}
      <button type="button" disabled={busy || (last && !canSend)} onClick={event => act(event, 'skip')}>
        {last ? t('skipEnd') : text('action.skip')}</button>
      <button type="button" data-primary="" disabled={busy || !complete(answer) || (last && !canSend)}
        onClick={event => act(event, 'answer')}>{sending ? t('sending') : last ? t('submit') : text('action.next')}</button>
    </>}>
    <style>{styles}</style>
    <div className="dqi-question" key={index} inert={busy || stale} onPointerDown={card.autoReject?.hold} onKeyDown={card.autoReject?.hold}>
      <div className="dqi-caption">{[q.header, q.options?.length && (q.multiSelect ? t('multiple') : t('single')),
        answer.skipped && text('reply.skipped')].filter(Boolean).join(' · ')}</div>
      <h3 dir="auto" id={group}>{q.question}</h3>
      {q.detail && <MarkdownText text={q.detail} labels={{
        code: { copyLabel: text('copy'), copiedLabel: text('copied'), toolbarLabels: {
          codeLabel: text('codeBlock.title'), wrapLabel: text('codeBlock.wrap'), unwrapLabel: text('codeBlock.unwrap') } },
        footnotes: text('markdown.footnotes'),
      }} />}
      {!!q.options?.length && <div role={q.multiSelect ? 'group' : 'radiogroup'} aria-labelledby={group}>
        {q.options?.map(({ label, description }) => <label key={label} onClick={event => {
          // A label's forwarded pointer click has no matching press on its input.
          // Forward only after the panel has accepted the original click.
          const control = event.currentTarget.control
          if (!control || event.target === control) return
          event.preventDefault()
          control.focus({ preventScroll: true })
          control.click()
        }}>
          <input type={q.multiSelect ? 'checkbox' : 'radio'} name={group} checked={answer.selected.includes(label)}
            onChange={() => { setConfirm(false); draft.select(label) }} />
          <span><bdi>{optionText(label)}</bdi>{label !== optionText(label) && <em>{text('option.recommended')}</em>}
            {description && <small dir="auto">{description}</small>}</span>
        </label>)}
      </div>}
      <textarea aria-label={text('custom.placeholder')} aria-describedby={group} rows={q.options?.length ? 1 : 3} dir="auto"
        placeholder={text('custom.placeholder')} value={answer.custom} disabled={busy || stale}
        onChange={event => { setConfirm(false); draft.write(event.currentTarget.value) }} />
      {!stale && p.dismissal === 'cancel' && card.channel === 'waterfall' &&
        <button type="button" className="dqi-cancel" disabled={busy} onClick={event => act(event, 'cancel')}>
          {t(confirm ? 'confirmCancel' : 'cancel')}</button>}
    </div>
  </InteractionPanel>
}
