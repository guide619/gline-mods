import { expect, test } from 'claude-code/testing'

test('/detail sets a level and the row highlights it', async ($, on) => {
  on('command.register', () => ({ value: { command: 'detail' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ran = await $.command.run({ command: 'detail', args: 'brief' })
  expect(JSON.stringify(ran)).toContain('brief')

  const ui = await $.ui.mount({
    plugin: 'detail-levels',
    component: 'AbovePrompt',
    surface: 'terminal',
    props: { hasSurvey: false },
  })
  expect(await ui.find({ type: 'Text', text: / brief / })).toBeTruthy()
  await ui.unmount()
})
