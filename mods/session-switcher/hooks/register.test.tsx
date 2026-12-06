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

test('the pane lists every claude session on a Terminal tty', async ($, on) => {
  on('command.register', () => ({ value: { command: 'session-new' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('session.cwd', () => ({ value: '/work/demo' }))
  on('env.get', () => ({ value: '/Users/x' }))
  on('fs.exists', () => ({ value: false }))
  on('process.run', (_, e) => {
    if (e.argv[0] === 'ps') {
      return { value: { exitCode: 0, stdout: 'ttys001 123 claude\nttys002 9 zsh\n', stderr: '' } }
    }
    if (e.argv[0] === 'lsof') {
      return { value: { exitCode: 0, stdout: 'p123\nfcwd\nn/work/demo\n', stderr: '' } }
    }
    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/work/demo', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /demo/ }))?.text).toContain('demo')
  await ui.unmount()
})
