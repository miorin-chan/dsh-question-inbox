import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  assertEightLocaleParity,
  createObservableSource,
  createTestContext,
  loadClientBundle,
} from '@miorin/dsh-plugin-test-kit'

const ns = 'dsh-question-inbox'
const bundle = loadClientBundle(new URL('../client.js', import.meta.url), {
  expectedId: `@miorin/${ns}`,
  primitiveOverrides: {
    StateDot: () => null,
    extractMarkdownPlainText(detail: string, options: unknown) {
      assert.deepEqual(options, { mode: 'first-line' })
      return detail.split('\n')[0].replace(/^# /, '')
    },
  },
})
const { plugin } = bundle
for (const mod of bundle.requiredModules) {
  assert.ok(['react', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives'].includes(mod), `unexpected runtime dependency ${mod}`)
}

function trackSubscribe(target: { subscribe(fn: () => void): () => void }) {
  const listeners = new Set<() => void>()
  const baseSubscribe = target.subscribe.bind(target)
  target.subscribe = (fn: () => void) => {
    listeners.add(fn)
    const stop = baseSubscribe(fn)
    return () => {
      listeners.delete(fn)
      stop()
    }
  }
  return listeners
}

function store<T>(initial: T) {
  const source = createObservableSource(initial)
  const listeners = trackSubscribe(source)
  return {
    getSnapshot: source.getSnapshot,
    subscribe: source.subscribe,
    set: source.set,
    publish: source.publish,
    get listenerCount() { return source.listenerCount },
    listeners,
  }
}

function card(sessionId, kind = 'question', channel = 'waterfall') {
  return {
    ...store({ closed: false, channel }), kind, sessionId, key: 'repeat',
    questions: kind === 'plan-review'
      ? [{ id: 'p', question: 'Review?', detail: '# Example plan\n\nDetails', intent: { kind: 'plan-review' } }]
      : [{ id: 'choice', question: 'Which one?' }, { id: 'why', question: 'Why?' }],
    answer: () => assert.fail('native interaction only'), dismiss: () => assert.fail('native interaction only'),
  }
}

function fixture(t) {
  const pending = store(new Map()), sessions = store({ byId: { a: { displayTitle: 'Alpha' } } })
  const actions: string[] = []
  let source
  const ctx = createTestContext({
    activeLocale: 'zh',
    services: {
      uiSession: { pendingInteractions: pending },
      sessions: { list: sessions },
      uiWorkspace: { openSession(id: string) { actions.push(id) } },
    },
  })
  const localeListeners = trackSubscribe(ctx.locale)
  const locale = {
    getSnapshot: ctx.locale.getSnapshot,
    subscribe: ctx.locale.subscribe,
    set: (next: string) => ctx.locale.setLocale(next),
    listeners: localeListeners,
  }
  plugin.apply(ctx)
  assertEightLocaleParity(ctx.locale.getNamespace(ns))
  const noticeEntry = ctx.slots.require('plugins.bundle.config')
  assert.equal(noticeEntry.options.name, 'plugins.bundle.config')
  assert.equal(noticeEntry.options.key, `@miorin/${ns}`)
  const notice = () => {
    const entry = ctx.slots.get('plugins.bundle.config')
    if (!entry) return
    assert.equal(entry.component({ view: 'summary' }), null)
    return entry.component({ view: 'page', t: (key: string) => key }).props.children.props.title
  }
  const hub = {
    version: 1,
    surface: createObservableSource({ wide: true, popoverOpen: false, dialogOpen: false, listVisible: true }),
    registerSource() { assert.fail('legacy registration could duplicate requests') },
    registerConditionalSource(src, blockers) {
      assert.deepEqual(blockers, ['dsh-approval-inbox'])
      assert.equal(src.id, ns)
      assert.equal(src.order, 10)
      assert.equal(src.subscribeWhen, 'always')
      source = src
      return () => { source = undefined }
    },
  }
  const slots = {
    has: (name: string) => ctx.slots.has(name),
    get: (name: string) => {
      const entry = ctx.slots.get(name)
      if (!entry) return undefined
      if (name === 'conversation.composer') {
        assert.ok((entry.options.priority ?? 0) < 0)
        return entry.options.select
      }
      return entry.component
    },
  }
  function connect(service: unknown = hub) {
    ctx.setService('sidebarActivityHub', service)
    return source
  }
  function disconnect() {
    ctx.removeService('sidebarActivityHub')
    assert.equal(source, undefined)
    assert.equal(pending.listenerCount + sessions.listenerCount + ctx.locale.listenerCount, 0)
  }
  t.after(() => {
    disconnect()
    ctx.disposeSync()
    ctx.assertClean([pending, sessions])
  })
  const publish = (...items) => pending.set(new Map(items.map(item => [item.sessionId, item])))
  const activate = id => source.onActivate(id, { rowElement: {}, closePopover() { actions.push('close') } })
  return { connect, disconnect, pending, sessions, locale, notice, actions, activate, publish, hub, slots }
}

test('unavailable and incompatible hubs show setup guidance without subscribing or touching the composer', t => {
  const f = fixture(t)
  assert.equal(f.notice(), 'enable')
  for (const service of [{ ...f.hub, registerConditionalSource: undefined }, { ...f.hub, version: 2 }, null]) {
    assert.equal(f.connect(service), undefined)
    assert.equal(f.notice(), 'upgrade')
    f.disconnect()
    assert.equal(f.notice(), 'enable')
  }
  f.connect()
  assert.equal(f.notice(), undefined)
})

test('only ordinary batches open an anchored panel, plans navigate to their original session', t => {
  const f = fixture(t)
  const q = card('a'), plan = card('b', 'plan-review', 'rpc')
  f.publish(q, plan)
  const { items, keepMounted } = f.connect()
  assert.equal(q.listeners.size, 0)
  assert.equal(f.slots.has('conversation.composer'), false)
  items.subscribe(() => {})
  const select = f.slots.get('conversation.composer')
  assert.equal(select({ sessionId: 'a', pendingInteraction: q }), q)
  for (const p of [plan, { ...q, review: [] }, { ...q, questions: [{ id: 'x', question: '?', intent: { kind: 'approval' } }] },
    { ...q, questions: [...q.questions, { id: 'x', question: '?', intent: { kind: 'future' } }] },
    { ...q, questions: [{ id: 'x', question: '?', intent: { kind: 'plan-review' } }] }]) {
    assert.equal(select({ sessionId: p.sessionId, pendingInteraction: p }), null)
  }
  assert.equal(select({ sessionId: 'b', pendingInteraction: q }), null)
  const rows = items.getSnapshot()
  assert.deepEqual(rows.map(r => [r.title, r.kindLabel, r.subtitle, r.meta]), [
    ['Which one?', '待回答', 'Alpha', '刚刚'], ['Example plan', '计划审阅', 'b', '刚刚'],
  ])
  assert.deepEqual(rows.map(row => row.tone), ['brand', 'warn'])
  for (const row of rows) {
    assert.equal(row.urgency, 'attention')
    assert.equal(row.interactive, true)
    f.activate(row.id)
  }
  assert.equal(rows[0].ariaHasPopup, 'dialog')
  assert.equal(rows[1].ariaHasPopup, undefined)
  assert.equal(keepMounted.getSnapshot(), true)
  assert.equal(items.getSnapshot()[0].active, true)
  assert.deepEqual(f.actions, ['close', 'b'])
  f.sessions.set({ byId: { b: { displayTitle: 'Beta' } } })
  f.locale.set('en')
  assert.equal(items.getSnapshot()[1].tooltip, 'Example plan\nOpen original session · Beta')
  assert.equal(items.getSnapshot()[1].kindLabel, 'Plan review')
  f.disconnect()
  assert.equal(keepMounted.getSnapshot(), false)
  assert.equal(f.slots.has('conversation.composer'), false)
  assert.equal(q.listeners.size + plan.listeners.size, 0)
})

test('no permission intents, unknown intents, tool approvals, invalid records, history or cross-session cards', t => {
  const f = fixture(t)
  const { items } = f.connect()
  items.subscribe(() => {})
  const list = [
    { ...card('a'), review: [] }, { ...card('b'), questions: [] }, { ...card('c'), getSnapshot: undefined },
    { ...card('d'), subscribe: null }, card('e', 'approval'), { ...card('f'), questions: [null] },
    { ...card('g'), questions: [{ question: 'Valid?' }, { question: 'Allow?', intent: { kind: 'approval' } }] },
    { ...card('h'), questions: [{ question: 'Unknown?', intent: { kind: 'future' } }] },
    { ...card('i', 'plan-review'), questions: [{ question: 'Allow?', intent: { kind: 'approval' } }] },
  ]
  f.publish(...list)
  assert.deepEqual(items.getSnapshot(), [])
  for (const p of list) assert.equal(p.listeners.size, 0)
  f.pending.set(new Map([['mismatch', card('other')]]))
  assert.deepEqual(items.getSnapshot(), [])
})

test('only first and last subscribers start and stop the feed, stale callbacks cannot revive it', t => {
  const f = fixture(t)
  const q = card('a'), replacement = card('a', 'plan-review')
  f.publish(q)
  const { items } = f.connect()
  const notify = () => {}
  const off = items.subscribe(notify), second = items.subscribe(notify)
  const [first] = items.getSnapshot()
  const late = [...q.listeners, ...f.pending.listeners, ...f.locale.listeners]
  assert.equal(q.listeners.size, 1)
  off(); off()
  assert.equal(q.listeners.size, 1)
  second()
  assert.equal(f.slots.has('conversation.composer'), false)
  assert.equal(q.listeners.size + f.sessions.listeners.size + f.pending.listeners.size + f.locale.listeners.size, 0)
  assert.deepEqual(items.getSnapshot(), [])
  f.publish(replacement)
  for (const fn of late) fn()
  f.activate(first.id)
  assert.deepEqual(items.getSnapshot(), [])
  assert.equal(replacement.listeners.size, 0)
  items.subscribe(notify)
  const [next] = items.getSnapshot()
  assert.notEqual(first.id, next.id)
  f.activate(first.id)
  f.activate(next.id)
  assert.deepEqual(f.actions, ['close', 'a'])
  f.disconnect()
  assert.equal(replacement.listeners.size, 0)
  items.subscribe(notify)
  assert.equal(f.pending.listeners.size, 0)
})

test('answer channel changes, quiet countdowns, replacements, closed cards and stale activations', t => {
  const f = fixture(t)
  const q = card('a', 'question', 'none')
  f.publish(q)
  const { items } = f.connect()
  items.subscribe(() => {})
  assert.equal(q.listeners.size, 1)
  assert.deepEqual(items.getSnapshot(), [])
  q.set({ channel: 'waterfall', closed: false })
  const rows = items.getSnapshot()
  q.set({ channel: 'waterfall', closed: false, remaining: 80 })
  assert.equal(items.getSnapshot(), rows)
  q.set({ channel: 'none', closed: false })
  f.activate(rows[0].id)
  assert.deepEqual(items.getSnapshot(), [])
  q.set({ channel: 'rpc', closed: false })
  assert.deepEqual(items.getSnapshot(), rows)
  const other = card('a')
  f.publish(other)
  assert.equal(q.listeners.size, 0)
  f.activate(rows[0].id)
  const [newRow] = items.getSnapshot()
  other.set({ channel: 'rpc', closed: true })
  assert.equal(other.listeners.size, 0)
  assert.deepEqual(items.getSnapshot(), [])
  f.activate(newRow.id)
  assert.deepEqual(f.actions, [])
})

test('activations recheck the current request even before the host sends a change event', t => {
  const f = fixture(t)
  const q = card('a')
  f.publish(q)
  const { items } = f.connect()
  items.subscribe(() => {})
  const [row] = items.getSnapshot()
  f.pending.getSnapshot().set('a', card('a'))
  f.activate(row.id)
  f.pending.getSnapshot().set('a', q)
  q.getSnapshot().closed = true
  f.activate(row.id)
  q.getSnapshot().closed = false
  q.questions[1].intent = { kind: 'approval' }
  f.activate(row.id)
  assert.deepEqual(f.actions, [])
})

test('failed registration cannot strand a subscription created by the hub', t => {
  const f = fixture(t)
  const q = card('a')
  f.publish(q)
  assert.throws(() => f.connect({
    version: 1,
    surface: createObservableSource({ wide: true, popoverOpen: false, dialogOpen: false, listVisible: true }),
    registerSource() { assert.fail('legacy registration could duplicate requests') },
    registerConditionalSource(source) {
      source.items.subscribe(() => {})
      throw new Error('duplicate source')
    },
  }), /duplicate source/)
  assert.equal(q.listeners.size + f.pending.listeners.size + f.sessions.listeners.size + f.locale.listeners.size, 0)
})

test('first-visible timestamps survive reordering and resubscription, age timers stop while idle', t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: 100000 })
  const f = fixture(t)
  const cards = Array.from({ length: 12 }, (_, i) => card(String(i)))
  f.publish(...cards)
  const { items } = f.connect()
  let updates = 0
  const stop = items.subscribe(() => updates++)
  const rows = items.getSnapshot()
  assert.deepEqual(rows.map(r => r.id), rows.map(r => r.id).sort())
  f.publish(...cards.reverse())
  assert.deepEqual(items.getSnapshot(), rows)
  t.mock.timers.tick(60000)
  assert.equal(items.getSnapshot()[0].meta, '1 分钟前')
  stop()
  const before = updates
  t.mock.timers.tick(3600000)
  assert.equal(updates, before)
  items.subscribe(() => updates++)
  const row = items.getSnapshot().find(r => r.id === rows[0].id)
  assert.equal(row.timestamp, rows[0].timestamp)
  assert.equal(row.meta, '1 小时前')
  f.publish()
  const idle = updates
  t.mock.timers.tick(15000)
  assert.equal(updates, idle)
})
