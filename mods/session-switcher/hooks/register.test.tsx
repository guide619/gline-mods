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
  on('store.get', () => ({ value: { ttys001: 'Backend' } }))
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

test('a row shows running only when its own session is busy', async ($, on) => {
  on('command.register', () => ({ value: { command: 'session-new' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('session.cwd', () => ({ value: '/work/demo' }))
  on('env.get', () => ({ value: '/Users/x' }))
  on('fs.exists', () => ({ value: true }))
  on('fs.read', () => ({ value: '{"status":"busy"}' }))
  on('store.get', () => ({ value: {} }))
  on('process.run', (_, e) => {
    if (e.argv[0] === 'ps') {
      return { value: { exitCode: 0, stdout: 'ttys001 123 claude\n', stderr: '' } }
    }
    if (e.argv[0] === 'lsof') {
      return { value: { exitCode: 0, stdout: 'p123\nfcwd\nn/work/demo\n', stderr: '' } }
    }
    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/work/demo', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /running/ }))?.text).toContain('running')
  await ui.unmount()
})

test('the row of the session showing the pane is highlighted', async ($, on) => {
  on('command.register', () => ({ value: { command: 'session-new' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('clock.every', () => ({ value: undefined }))
  on('session.cwd', () => ({ value: '/work/demo' }))
  on('env.get', () => ({ value: '/Users/x' }))
  on('fs.exists', () => ({ value: false }))
  on('store.get', () => ({ value: {} }))
  on('process.run', (_, e) => {
    if (e.argv[0] === 'ps') {
      return { value: { exitCode: 0, stdout: 'ttys001 123 claude\nttys002 456 claude\n', stderr: '' } }
    }
    if (e.argv[0] === 'lsof') {
      const cwd = e.argv.includes('456') ? '/work/other' : '/work/demo'
      return { value: { exitCode: 0, stdout: `p${e.argv[4]}\nfcwd\nn${cwd}\n`, stderr: '' } }
    }
    return { value: { exitCode: 0, stdout: '', stderr: '' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/work/demo', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const rows = (await ui.findAll({ type: 'Box' })).filter(r => r.props?.backgroundColor === '#2b3a55')
  expect(rows.length).toBe(1)
  await ui.unmount()
})

test('/session-label saves a label per tty and clears it when empty', async ($, on) => {
  let saved: Record<string, string> = { ttys002: 'Old' }
  on('store.get', () => ({ value: saved }))
  on('store.set', (_, e) => {
    saved = e.value as Record<string, string>
    return { value: undefined }
  })

  const set = await $.command.run({ command: 'session-label', args: '/dev/ttys001 Billing fix' })
  expect(saved).toEqual({ ttys002: 'Old', ttys001: 'Billing fix' })
  expect(set.text).toContain('Billing fix')

  await $.command.run({ command: 'session-label', args: 'ttys002' })
  expect(saved).toEqual({ ttys001: 'Billing fix' })
})
