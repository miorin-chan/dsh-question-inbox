import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { JSDOM } from 'jsdom'
import { act, createElement as h } from 'react'
import { LABELS } from '../src/client/locale.ts'

const { window } = new JSDOM('<body></body>', { pretendToBeVisual: true })
const { document } = window
Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true })
window.ResizeObserver = class { observe() {} disconnect() {} }
window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
window.HTMLDialogElement.prototype.close = function () { this.open = false }
window.HTMLElement.prototype.getClientRects = () => [{}]
Object.defineProperties(document.documentElement, { clientWidth: { value: 800 }, clientHeight: { value: 600 } })
const { createRoot } = await import('react-dom/client')
const { createPortal } = await import('react-dom')
const Portal = ({ children }) => createPortal(children, document.body)
const require = createRequire(import.meta.url)
// Record handler props on the isolated JSX runtime. jsdom deliberately never emits trusted clicks.
const jsx = require('react/jsx-runtime')
const handlers = new Map()
const runtime = { ...jsx, jsx(type, props, key) {
  if (type === 'button' && props.onClick && typeof props.children === 'string') handlers.set(props.children, props.onClick)
  return jsx.jsx(type, props, key)
} }
const activate = text => act(async () => handlers.get(text)({ isTrusted: true, detail: 1 }))
let plugin
window.__ModuleLoader__ = { load(entry) {
  plugin = entry.factory(id => id === '@deepseek-ai/dsh-client-ui-primitives'
    ? { MarkdownText: ({ text }) => h('p', {}, text) } : id === 'react/jsx-runtime' ? runtime : require(id))
} }
await import('../client.js')

function store(value) {
  const listeners = new Set()
  return { getSnapshot: () => value, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
    set(next) { value = next; for (const fn of listeners) fn() } }
}
const element = selector => document.querySelector(selector)
const click = selector => act(async () => element(selector).click())
function type(value) {
  const field = element('dialog textarea')
  field.focus()
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(field, value)
  field.dispatchEvent(new window.Event('input', { bubbles: true }))
}
function key(key, props = {}) {
  const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...props })
  document.activeElement.dispatchEvent(event)
  return event.defaultPrevented
}

async function mount(t) {
  handlers.clear()
  document.body.innerHTML = '<button id="row"></button><textarea id="message">未发的消息</textarea><div id="root"></div>'
  const actions = [], effects = []
  const p = { ...store({ channel: 'waterfall', closed: false, state: 'open' }), sessionId: 's', key: 'same',
    kind: 'question', questions: [{ id: 'one', question: '选择哪些？', detail: '详情', multiSelect: true,
      options: [{ label: 'A（推荐）' }, { label: 'B', description: '第二项' }] }],
    engage() { actions.push('edit') }, holdFocus() { actions.push('hold') }, releaseFocus() { actions.push('release') },
    answer(batch) { actions.push(batch) }, dismiss() { actions.push('dismiss') } }
  const pending = store(new Map([['s', p]]))
  const root = createRoot(element('#root'))
  let source, Notice
  const effect = install => effects.push(install())
  plugin.apply({ effect, sessions: { list: store({ byId: { s: { displayTitle: '来源' } } }) },
    uiSession: { pendingInteractions: pending }, uiWorkspace: { openSession: id => actions.push(id) },
    locale: { ...store('zh'), bind: ns => key => ns === 'question' ? key : LABELS.zh[key], register: () => () => {} },
    slots: { inject: (_, install) => install(), register(opts, render) {
      if (opts.name === 'conversation.composer') Notice = render
      return () => {}
    } },
    inject: (_, cb) => cb({ effect, get: () => ({ version: 1, registerConditionalSource(feed) {
      source = feed
      return source.items.subscribe(() => {})
    } }) }),
  })
  const context = { rowElement: element('#row'), closePopover: () => actions.push('close'), focusHeading: () => actions.push('heading') }
  function render(matched = p) {
    root.render(h('section', {}, h(Notice, { matched, useDocumentPortal: () => Portal }), source.renderOverlay(context)))
  }
  const message = element('#message')
  message.focus()
  message.setSelectionRange(1, 3)
  await act(async () => render())
  t.after(async () => {
    await act(async () => root.unmount())
    for (const cleanup of effects.reverse()) cleanup()
  })
  const openRow = () => act(async () => source.onActivate(source.items.getSnapshot()[0].id, context))
  return { actions, source, p, message, pending, render, openRow }
}

test('arrival preserves chat selection, labels work, Escape and outside clicks retain the same draft across entry points', async t => {
  const f = await mount(t)
  assert.equal(document.activeElement, f.message)
  assert.equal(element('.diu-notice button').style.color, 'var(--dsw-alias-brand-primary)')
  assert.equal(element('.diu-notice .diu-tag').textContent, '待回答')
  assert.equal(f.source.items.getSnapshot()[0].kindLabel, element('.diu-notice .diu-tag').textContent)
  assert.deepEqual(f.actions, [])
  await f.openRow()
  assert.equal(document.activeElement.tagName, 'H2')
  assert.equal(element('dialog').hasAttribute('data-drawer'), false)
  assert.equal(element('dialog p').textContent, '详情')
  assert.equal(element('input').checked, true)
  await click('label small')
  assert.equal(element('label:last-child input').checked, true)
  await act(async () => type('自填\n内容'))
  assert.equal(key('Enter'), false)
  assert.equal(key('Escape', { isComposing: true }), false)
  assert.ok(element('dialog'))
  await act(async () => { element('dialog').dispatchEvent(new window.CompositionEvent('compositionend', { bubbles: true })) })
  assert.equal(key('Escape'), true)
  assert.ok(element('dialog'))
  await new Promise(resolve => setTimeout(resolve, 90))
  await act(async () => { assert.equal(key('Escape'), true) })
  assert.equal(element('dialog'), null)
  assert.match(f.source.items.getSnapshot()[0].meta, /有草稿/)
  assert.equal(document.activeElement.id, 'row')
  await click('.diu-notice button')
  assert.equal(element('dialog').parentElement, document.body)
  assert.equal(element('dialog').dataset.drawer, 'brand')
  assert.equal(element('dialog textarea').value, '自填\n内容')
  assert.equal(element('label:last-child input').checked, true)
  await click('[data-primary]') // synthetic clicks never submit
  await click('dialog')
  assert.equal(element('dialog'), null)
  assert.deepEqual(f.actions, ['hold', 'edit', 'release', 'hold', 'release'])
  assert.deepEqual([f.message.value, f.message.selectionStart, f.message.selectionEnd], ['未发的消息', 1, 3])
})

test('source navigation closes without sending, replacement expires the open dialog and starts fresh', async t => {
  const f = await mount(t)
  await f.openRow()
  await act(async () => type('旧草稿'))
  await click('.diu-source button')
  assert.equal(element('dialog'), null)
  assert.deepEqual(f.actions, ['hold', 'edit', 'release', 'close', 's'])
  await f.openRow()
  assert.equal(element('dialog textarea').value, '旧草稿')
  const next = { ...f.p, ...store(f.p.getSnapshot()) }
  await act(async () => { f.pending.set(new Map([['s', next]])); f.render(next) })
  assert.equal(element('dialog').dataset.phase, 'expired')
  assert.equal(element('[data-primary]'), null)
  await click('header button')
  await f.openRow()
  assert.equal(element('dialog textarea').value, '')
  assert.ok(!f.actions.includes('dismiss'))
})

test('submission survives collapse without blocking the app, locking the batch until the carrier responds', async t => {
  const f = await mount(t)
  const sent = []
  const response = Promise.withResolvers<void>()
  f.p.answer = batch => { sent.push(batch); return response.promise }
  await f.openRow()
  await activate('提交回答')
  assert.equal(element('dialog').dataset.phase, 'submitting')
  assert.equal(element('[data-primary]').disabled, true)
  await click('header button')
  assert.equal(element('dialog'), null)
  await click('.diu-notice button')
  assert.equal(element('dialog').dataset.phase, 'submitting')
  assert.equal(element('[data-primary]').disabled, true)
  await act(async () => response.resolve())
  assert.equal(element('dialog'), null)
  assert.equal(element('.diu-notice [role=status]').textContent, '已发送')
  assert.equal(f.source.items.getSnapshot().length, 0)
  assert.deepEqual(sent, [{ answers: [{ id: 'one', selected: ['A'] }] }])
  await act(async () => f.p.set({ channel: 'rpc', state: 'continued', closed: false }))
  await f.openRow()
  assert.equal(element('[role=alert]').textContent, 'error.resubmit')
  assert.equal(sent.length, 1)
})

test('navigation is local, last skip sends the complete batch and a failed attempt keeps the answers editable', async t => {
  const f = await mount(t)
  const sent = []
  const next = { ...f.p, questions: [...f.p.questions, { id: 'free', question: '补充说明' }],
    answer(batch) { sent.push(batch); if (sent.length === 1) throw new Error('transport') } }
  await act(async () => { f.pending.set(new Map([['s', next]])); f.render(next) })
  await f.openRow()
  await activate('action.next')
  assert.equal(element('h3').textContent, '补充说明')
  assert.equal(document.activeElement.className, 'diu-body')
  assert.equal(element('[role=radiogroup]'), null)
  await act(async () => type('保留'))
  await click('.diu-actions button')
  assert.equal(element('h3').textContent, '选择哪些？')
  await activate('action.skip')
  assert.equal(element('dialog textarea').value, '保留')
  assert.deepEqual(sent, [])
  await activate('跳过并提交')
  assert.equal(element('[role=alert]').textContent, LABELS.zh.failed)
  assert.equal(element('dialog textarea').value, '保留')
  await activate('提交回答')
  assert.equal(element('dialog'), null)
  assert.deepEqual(sent, [{ answers: [{ id: 'one', selected: [] }, { id: 'free', selected: [] }] },
    { answers: [{ id: 'one', selected: [] }, { id: 'free', selected: [], custom: '保留' }] }])
})

test('a cancellable request requires fresh confirmation after reopening, timer controls do not answer', async t => {
  const f = await mount(t)
  f.p.dismissal = 'cancel'
  f.p.takeTime = () => f.actions.push('wait')
  await act(async () => f.p.set({ ...f.p.getSnapshot(), waitState: 'counting', countdown: { running: true, remainingMs: 2000 } }))
  await f.openRow()
  await click('footer button')
  await activate('放弃整组问题')
  assert.equal(element('.dqi-cancel').textContent, '确认放弃')
  await click('header button')
  await f.openRow()
  assert.equal(element('.dqi-cancel').textContent, '放弃整组问题')
  assert.deepEqual(f.actions, ['hold', 'wait', 'release', 'hold'])
  await activate('放弃整组问题')
  await activate('确认放弃')
  assert.equal(f.actions.filter(a => a === 'dismiss').length, 1)
  assert.equal(element('dialog'), null)
})
