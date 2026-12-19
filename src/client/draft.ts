import type { PendingQuestion, QuestionAnswer } from '@deepseek-ai/dsh-client-ui-user-questions/client'
import type { AskUserQuestionItem } from '@deepseek-ai/dsh-user-questions/types'

export function ordinary(p: PendingQuestion): boolean {
  if (p.kind !== 'question' || p.review !== undefined || !Array.isArray(p.questions) || !p.questions.length
    || typeof p.answer !== 'function' || typeof p.subscribe !== 'function' || typeof p.getSnapshot !== 'function') return false
  const ids = new Set<string>()
  for (const q of p.questions) {
    if (!q || q.intent !== undefined || typeof q.id !== 'string' || !q.id || ids.has(q.id)
      || typeof q.question !== 'string' || !q.question.trim()
      || (q.header !== undefined && typeof q.header !== 'string') || (q.detail !== undefined && typeof q.detail !== 'string')
      || (q.multiSelect !== undefined && typeof q.multiSelect !== 'boolean')) return false
    ids.add(q.id)
    if (q.options === undefined) continue
    if (!Array.isArray(q.options)) return false
    const labels = new Set<string>()
    for (const option of q.options) {
      if (typeof option?.label !== 'string' || !option.label.trim() || labels.has(option.label)
        || (option.description !== undefined && typeof option.description !== 'string')) return false
      labels.add(option.label)
    }
  }
  return true
}

export function optionText(label: string) {
  return label.replace(/\s*(?:\((?:推荐|recommended)\)|（(?:推荐|recommended)）)\s*$/i, '') || label
}

function initial(q: AskUserQuestionItem) {
  const choices = q.options ?? []
  const selected = (q.multiSelect ? choices : choices.slice(0, 1))
    .map(o => o.label).filter(label => optionText(label) !== label)
  return { selected, custom: '', skipped: false }
}

type Answer = ReturnType<typeof initial>
export const complete = (item: Answer) => item.skipped || !!item.selected.length || !!item.custom.trim()

function encode(questions: readonly AskUserQuestionItem[], drafts: readonly Answer[]): QuestionAnswer {
  return { answers: questions.map(({ id, options, multiSelect }, i) => {
    const draft = drafts[i]
    if (draft.skipped) return { id, selected: [] }
    const custom = draft.custom.trim()
    const selected = custom && !multiSelect ? [] : draft.selected.map(label => {
      const value = optionText(label)
      return options?.some(o => o.label === value) ? label : value
    })
    return { id, selected, ...(custom && { custom }) }
  }) }
}

interface Progress {
  index: number
  drafts: Answer[]
  dirty: boolean
  status: 'editing' | 'sending' | 'sent' | 'cancelled'
  error?: 'failed' | 'resubmit' | 'incomplete' | 'unavailable'
}

// A card can leave its seat and return. Its key can also be reused by a different card.
export function createDrafts() {
  const entries = new WeakMap<PendingQuestion, ReturnType<typeof createDraft>>()
  return (p: PendingQuestion) => {
    let draft = entries.get(p)
    if (!draft) {
      draft = createDraft(p)
      entries.set(p, draft)
    }
    return draft
  }
}
export type Drafts = ReturnType<typeof createDrafts>

function createDraft(p: PendingQuestion) {
  const listeners = new Set<() => void>()
  const questions = p.questions
  let state: Progress = { index: 0, drafts: questions.map(initial), dirty: false, status: 'editing' }
  let waterfall = false
  function update(patch: Partial<Progress>) {
    state = { ...state, error: undefined, ...patch }
    for (const fn of listeners) fn()
  }
  function edit(answer: Answer, advance = false) {
    if (state.status !== 'editing') return
    const drafts = state.drafts.map((item, i) => i === state.index ? answer : item)
    const index = advance ? Math.min(questions.length - 1, state.index + 1) : state.index
    if (!state.dirty) p.engage?.()
    update({ drafts, index, dirty: true })
  }
  function reconcile() {
    // The foreground waterfall may lose a race with continuation. Never retry via RPC automatically.
    const card = p.getSnapshot()
    if (waterfall && !card.closed && card.state === 'continued' && card.channel === 'rpc') {
      waterfall = false
      update({ status: 'editing', error: 'resubmit' })
    }
  }
  return {
    getSnapshot: () => state,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } },
    reconcile,
    select(label: string) {
      const q = questions[state.index]
      if (!q.options?.some(o => o.label === label)) return
      const item = state.drafts[state.index]
      const selected = !q.multiSelect ? [label] : item.selected.includes(label)
        ? item.selected.filter(value => value !== label) : [...item.selected, label]
      edit({ selected, custom: q.multiSelect ? item.custom : '', skipped: false })
    },
    write(custom: string) {
      const selected = questions[state.index].multiSelect ? state.drafts[state.index].selected : []
      edit({ selected, custom, skipped: false })
    },
    back() {
      if (state.status === 'editing' && state.index > 0) update({ index: state.index - 1 })
    },
    advance(skip: boolean) {
      if (state.status !== 'editing' || state.index >= questions.length - 1) return
      if (skip) edit({ selected: [], custom: '', skipped: true }, true)
      else if (complete(state.drafts[state.index])) update({ index: state.index + 1 })
    },
    async send(current: () => boolean, action: 'answer' | 'skip' | 'cancel') {
      if (state.status !== 'editing' || !current() || !ordinary(p) || questions !== p.questions) return false
      const cancel = action === 'cancel'
      const card = p.getSnapshot()
      if (card.closed || card.channel === 'none') { update({ error: 'unavailable' }); return false }
      if (cancel && (p.dismissal !== 'cancel' || card.channel !== 'waterfall')) return false
      if (!cancel && state.index !== questions.length - 1) return false
      // Skipping the last item is an explicit submit gesture. Preserve its old value if delivery fails.
      const answers = action === 'skip' ? state.drafts.map((a, i) => i === state.index
        ? { selected: [], custom: '', skipped: true } : a) : state.drafts
      const missing = answers.findIndex(a => !complete(a))
      if (!cancel && missing >= 0) { update({ index: missing, error: 'incomplete' }); return false }
      const batch = encode(questions, answers)
      update({ status: 'sending' })
      try {
        if (!current() || p.getSnapshot().channel !== card.channel || p.getSnapshot().closed || !ordinary(p)) {
          update({ status: 'editing', error: 'unavailable' })
          return false
        }
        if (cancel) await p.dismiss()
        else await p.answer(batch)
      } catch {
        update({ status: 'editing', error: 'failed' })
        return false
      }
      waterfall = !cancel && card.channel === 'waterfall'
      update({ status: cancel ? 'cancelled' : 'sent', drafts: answers })
      reconcile()
      if (card.channel === 'rpc' && current() && p.dismissal === 'hide' && p.getSnapshot().channel === 'rpc') {
        // The answer is already accepted. A failed hide must never re-enable submission.
        try { await p.dismiss() } catch { /* The sent state is still visible. */ }
      }
      return state.status !== 'editing'
    },
  }
}
