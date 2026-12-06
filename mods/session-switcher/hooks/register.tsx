import type { Register } from 'claude-code'

const PANE = 'sessions'
// A session whose transcript was written this recently counts as running.
const RUNNING_MS = 20_000

const appleQuote = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`

// Claude Code keeps each session's transcript under its cwd, with non-alphanumerics as "-".
const transcriptDir = (home: string, cwd: string) =>
  `${home}/.claude/projects/${cwd.replace(/[^a-zA-Z0-9]/g, '-')}`

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'session-new',
      description: 'Open a new Claude session in a new Terminal window',
    })
    await $.ui.open({ id: PANE, title: 'Sessions' })
    // Redraw every two seconds so the list and the status dots follow the sessions.
    $.clock.every(2000, () => void $.ui.invalidate('ui.render'))

    return next(e)
  })

  on('command.run', { command: 'session-new' }, async ($, e) => {
    const cwd = e.args.trim() || (await $.session.cwd())
    const script = [
      'tell application "Terminal"',
      // A new tab in the front window, not a new window.
      `set t to do script ${appleQuote(`cd ${shellQuote(cwd)} && claude`)} in front window`,
      'return tty of t',
      'end tell',
    ].join('\n')
    const ran = await $.process.run(['osascript', '-e', script])
    if (ran.exitCode !== 0) {
      return { text: `Could not open a Terminal window: ${ran.stderr.trim()}` }
    }

    return { text: `Opened a Claude session in ${cwd}.` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const home = (await $.env.get('HOME')) ?? ''
    const now = Date.now()

    // Every running claude process on a Terminal tty, with the folder it runs in.
    const ps = await $.process.run(['ps', '-axo', 'tty=,pid=,comm='])
    const procs = ps.stdout
      .split('\n')
      .map(line => line.trim().split(/\s+/))
      .filter(([tty, , comm]) => tty?.startsWith('ttys') && comm === 'claude')

    const rows = await Promise.all(
      procs.map(async ([tty, pid]) => {
        const lsof = await $.process.run(['lsof', '-a', '-p', pid, '-d', 'cwd', '-Fn'])
        const cwd = lsof.stdout.split('\n').find(l => l.startsWith('n'))?.slice(1) ?? ''
        const dir = transcriptDir(home, cwd)
        const files = (await $.fs.exists(dir)) ? await $.fs.list(dir) : []
        const last = Math.max(0, ...files.map(f => f.mtimeMs ?? 0))
        return { tty: `/dev/${tty}`, cwd, isRunning: now - last < RUNNING_MS }
      }),
    )

    return (
      <Box flexDirection="column">
        {rows.length === 0 && <Text dimColor>No Claude sessions in Terminal.</Text>}
        {rows.map(s => (
          <Button
            key={`session-${s.tty}`}
            onPress={() =>
              void $.process.run([
                'osascript',
                '-e',
                `tell application "Terminal"\nactivate\nset frontmost of (first window whose tty of selected tab is ${appleQuote(s.tty)}) to true\nend tell`,
              ])
            }
          >
            <Text color={s.isRunning ? 'green' : 'yellow'}>{s.isRunning ? '● running' : '● idle'}</Text>
            <Text>{` ${s.cwd}`}</Text>
          </Button>
        ))}
      </Box>
    )
  })
}
