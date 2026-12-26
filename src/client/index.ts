import { createElement } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import { StateDot } from '@deepseek-ai/dsh-client-ui-primitives'
import { KnobRow, KnobsPanel } from '@miorin/dsh-plugin-knobs-ui'
import { connectActivityHub, supportsConditionalSources } from '@miorin/dsh-activity-bus'
import { LABELS, NS } from './locale.js'
import { createSource } from './source.js'
import { createDrafts } from './draft.js'

export const inject = ['locale', 'slots', 'sessions', 'uiSession', 'uiWorkspace']
const CONFIG = 'plugins.bundle.config'
const PACKAGE = `@miorin/${NS}`

export function apply(ctx: Context) {
  ctx.effect(() => ctx.locale.register(NS, LABELS), `${NS}: locale`)
  const drafts = createDrafts()

  // Keep the detail row absent in normal operation, including when embedded in an Atlas bundle.
  let stopNotice: (() => void) | undefined
  let disposed = false
  function notice(issue?: 'enable' | 'upgrade') {
    stopNotice?.()
    stopNotice = undefined
    if (!issue || disposed) return
    stopNotice = ctx.slots.inject(CONFIG, () => ctx.slots.register({ name: CONFIG, key: PACKAGE, locale: NS },
      ({ view, t }) => view === 'page' ? createElement(KnobsPanel, { scope: PACKAGE, heading: t('inbox') },
        createElement(KnobRow, {
          title: t(issue), description: t('native'), indicator: createElement(StateDot, { state: 'warning', size: 10 }), control: null,
        })) : null))
  }
  ctx.effect(() => {
    notice('enable')
    return () => { disposed = true; notice() }
  }, `${NS}: detail notice`)

  connectActivityHub(ctx, {
    guard: supportsConditionalSources,
    label: `${NS}: conditional activity source`,
    onIncompatible: () => {
      notice('upgrade')
      return () => notice('enable')
    },
    onConnected: hub => {
      const feed = createSource(ctx, drafts)
      let unregister: () => void
      try {
        unregister = hub.registerConditionalSource(feed.source, ['dsh-approval-inbox'])
      } catch (error) {
        feed.dispose()
        throw error
      }
      notice()
      return () => {
        feed.dispose()
        unregister()
        notice('enable')
      }
    },
  })
}
