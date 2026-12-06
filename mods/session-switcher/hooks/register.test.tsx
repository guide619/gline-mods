import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'session-switcher',
  component: 'Pane',
  requestId: 'sessions',
  props: {
    title: 'Sessions',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('a pane shows the session it opened', async ($, on) => {
  on('command.register', () => ({ value: { command: 'session-new' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '/dev/ttys001\n', stderr: '' } }))
  on('env.get', () => ({ value: '/Users/x' }))
  on('fs.exists', () => ({ value: false }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.cwd', () => ({ value: '/work/demo' }))
  on('clock.every', () => ({ value: undefined }))

  await $.session.start({ cwd: '/work/demo', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'session-new', args: '' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /demo/ }))?.text).toContain('demo')
  await ui.unmount()
})
