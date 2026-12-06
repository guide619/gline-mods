import type { Register } from 'claude-code'

const PANE = 'sessions'
// A session that wrote its transcript this recently counts as running.
const RUNNING_MS = 20_000

type Session = { id: number; cwd: string; windowId: number }

// Session-only: a reload starts the list over, the Terminal windows stay open.
let sessions: Session[] = []

// AppleScript and shell quoting for the one command each window runs.
const appleQuote = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`

// Claude Code stores a session's transcript under its cwd with non-alphanumerics as "-".
const transcriptDir = (home: string, cwd: string) =>
  `${home}/.claude/projects/${cwd.replace(/[^a-zA-Z0-9]/g, '-')}`

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'session-new',
      description: 'Open a new Claude session in a new Terminal window',
    })
    // Redraw every two seconds so the status dots follow the transcripts.
    $.clock.every(2000, () => void $.ui.invalidate('ui.render'))

    return next(e)
  })

  on('command.run', { command: 'session-new' }, async ($, e) => {
    const cwd = e.args.trim() || (await $.session.cwd())
    const script = [
      'tell application "Terminal"',
      `do script ${appleQuote(`cd ${shellQuote(cwd)} && claude`)}`,
      'return id of front window',
      'end tell',
    ].join('\n')
    const ran = await $.process.run(['osascript', '-e', script])
    const windowId = Number(ran.stdout.trim())
    if (ran.exitCode !== 0 || !Number.isInteger(windowId)) {
      return { text: `Could not open a Terminal window: ${ran.stderr.trim()}` }
    }

    sessions = [...sessions, { id: sessions.length + 1, cwd, windowId }]
    await $.ui.open({ id: PANE, title: 'Sessions' })

    return { text: `Opened a Claude session in ${cwd}.` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const home = (await $.env.get('HOME')) ?? ''
    const now = Date.now()

    const rows = await Promise.all(
      sessions.map(async s => {
        const dir = transcriptDir(home, s.cwd)
        const files = (await $.fs.exists(dir)) ? await $.fs.list(dir) : []
        const last = Math.max(0, ...files.map(f => f.mtimeMs ?? 0))
        return { ...s, isRunning: now - last < RUNNING_MS }
      }),
    )

    return (
      <Box flexDirection="column">
        {rows.length === 0 && <Text dimColor>No sessions yet. Run /session-new.</Text>}
        {rows.map(s => (
          <Button
            key={s.id}
            onPress={() =>
              void $.process.run([
                'osascript',
                '-e',
                `tell application "Terminal" to activate\ntell application "Terminal" to set frontmost of (first window whose id is ${s.windowId}) to true`,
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
