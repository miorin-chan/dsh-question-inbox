import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createDrafts, ordinary } from '../src/client/draft.ts'

const single = { id: 'one', question: 'Choose one', options: [{ label: 'A (Recommended)' }, { label: 'B' }] }
const multiple = { id: 'two', question: 'Choose any', multiSelect: true,
  options: [{ label: 'First（推荐）' }, { label: 'Second' }, { label: 'Third (recommended)' }] }
function fixture(questions = [single, multiple]) {
  const sent = []
  const card = { closed: false, state: 'open', channel: 'waterfall' }
  const request = {
    sessionId: 's', key: 'reused', kind: 'question', questions, dismissal: 'hide',
    getSnapshot: () => card, subscribe: () => () => {},
    answer: async batch => { sent.push(batch) }, dismiss: async () => { sent.push('dismiss') },
  }
  const store = createDrafts()
  return { request, card, store, sent, draft: store(request) }
}
const live = () => true

test('both entry points resume only the same object, including index and untouched raw text', () => {
  const { store, request, draft } = fixture()
  draft.write('  first\n')
  draft.advance(false)
  draft.select('Second')
  draft.write('more')
  assert.equal(store(request).getSnapshot().index, 1)
  assert.equal(store(request).getSnapshot().drafts[0].custom, '  first\n')
  assert.equal(store({ ...request }).getSnapshot().dirty, false)
  assert.equal(store({ ...request, sessionId: 'other' }).getSnapshot().index, 0)
  draft.back()
  draft.select('B')
  assert.deepEqual(draft.getSnapshot().drafts[0], { selected: ['B'], custom: '', skipped: false })
})

test('one batch preserves IDs, custom text, multiple selections and unambiguous recommendation labels', async () => {
  const { draft, sent } = fixture()
  assert.deepEqual(draft.getSnapshot().drafts[0].selected, ['A (Recommended)'])
  assert.equal(await draft.send(live, 'answer'), false)
  draft.advance(false)
  draft.select('First（推荐）')
  draft.select('Second')
  draft.write('  text\nline  ')
  assert.equal(await draft.send(live, 'answer'), true)
  assert.deepEqual(sent, [{ answers: [{ id: 'one', selected: ['A'] },
    { id: 'two', selected: ['Third', 'Second'], custom: 'text\nline' }] }])
  const collision = fixture([{ ...single, options: [{ label: 'A (Recommended)' }, { label: 'A' }] }])
  await collision.draft.send(live, 'answer')
  assert.deepEqual(collision.sent[0].answers[0].selected, ['A (Recommended)'])
})

test('whitespace, explicit skips and single-choice custom text have different meanings', async () => {
  const { draft, sent } = fixture([single, { id: 'free', question: 'Why?' }])
  draft.write('  ')
  draft.advance(false)
  assert.equal(draft.getSnapshot().index, 0)
  draft.advance(true)
  assert.equal(await draft.send(live, 'answer'), false)
  assert.deepEqual(sent, [])
  draft.back()
  draft.write('other')
  draft.advance(false)
  await draft.send(live, 'skip')
  assert.deepEqual(sent, [{ answers: [{ id: 'one', selected: [], custom: 'other' }, { id: 'free', selected: [] }] }])
})

test('a pending submission locks every entry point, failure preserves edits and permits explicit retry', async () => {
  const { request, draft, sent, store } = fixture([single])
  const send = request.answer
  const deferred = Promise.withResolvers<void>()
  request.answer = () => deferred.promise
  draft.write('pending')
  const first = draft.send(live, 'skip')
  draft.write('ignored')
  assert.equal(await store(request).send(live, 'answer'), false)
  deferred.reject(new Error('unavailable'))
  assert.equal(await first, false)
  assert.equal(draft.getSnapshot().drafts[0].custom, 'pending')
  request.answer = send
  await draft.send(live, 'answer')
  assert.equal(await draft.send(live, 'answer'), false)
  assert.deepEqual(sent, [{ answers: [{ id: 'one', selected: [], custom: 'pending' }] }])
})

test('continued questions keep a clean skip and require explicit RPC resubmission', async () => {
  const { draft, sent, card } = fixture([multiple])
  draft.write('not submitted')
  await draft.send(live, 'skip')
  Object.assign(card, { state: 'continued', channel: 'rpc' })
  draft.reconcile()
  assert.equal(draft.getSnapshot().error, 'resubmit')
  assert.deepEqual(draft.getSnapshot().drafts[0], { custom: '', skipped: true, selected: [] })
  assert.equal(sent.length, 1)
  draft.write('retry')
  await draft.send(live, 'answer')
  assert.deepEqual(sent[1], { answers: [{ id: 'two', selected: [], custom: 'retry' }] })
  assert.equal(sent[2], 'dismiss')
  assert.equal(await draft.send(live, 'answer'), false)
})

test('read-only, malformed, permission, plan and unknown requests stay native', () => {
  const { request } = fixture()
  assert.equal(ordinary(request), true)
  for (const invalid of [{ kind: 'plan-review' }, { review: [] }, { questions: [single, single] },
    { questions: [{ ...single, options: [{ label: '' }] }] }, { questions: [{ ...single, id: undefined }] },
    ...['approval', 'plan-review', 'future'].map(kind => ({ questions: [single, { ...multiple, intent: { kind } }] }))]) {
    assert.equal(ordinary({ ...request, ...invalid }), false)
  }
})

test('stale requests, a missing channel or replacement while locking cannot answer', async () => {
  const { draft, card, sent } = fixture([single])
  assert.equal(await draft.send(() => false, 'answer'), false)
  card.channel = 'none'
  assert.equal(await draft.send(live, 'answer'), false)
  card.channel = 'waterfall'
  let current = true
  draft.subscribe(() => { current = false })
  assert.equal(await draft.send(() => current, 'answer'), false)
  card.closed = true
  assert.equal(await draft.send(live, 'answer'), false)
  assert.deepEqual(sent, [])
})

test('cancellation is distinct from sending and only supported on cancellable live cards', async () => {
  const { request, draft, sent } = fixture()
  assert.equal(await draft.send(live, 'cancel'), false)
  request.dismissal = 'cancel'
  assert.equal(await draft.send(live, 'cancel'), true)
  assert.deepEqual(sent, ['dismiss'])
})
