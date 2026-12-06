import type { Register } from 'claude-code'

const PANE = 'sessions'
// A session whose transcript was written this recently counts as running.
const RUNNING_MS = 20_000
// User labels keyed by tty name (ttys001), so two sessions in one folder can be told apart.
const LABELS = 'labels'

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
    await $.command.register({
      name: 'session-label',
      description: 'Label a session in the list: /session-label ttys001 <label> (no label clears it)',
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
      `set t to do script ${appleQuote(`cd ${shellQuote(cwd)} && claude`)}`,
      'return tty of t',
      'end tell',
    ].join('\n')
    const ran = await $.process.run(['osascript', '-e', script])
    if (ran.exitCode !== 0) {
      return { text: `Could not open a Terminal window: ${ran.stderr.trim()}` }
    }

    return { text: `Opened a Claude session in ${cwd}.` }
  })

  on('command.run', { command: 'session-label' }, async ($, e) => {
    const [id = '', ...words] = e.args.trim().split(/\s+/)
    const tty = id.replace('/dev/', '')
    if (!tty.startsWith('ttys')) return { text: 'Usage: /session-label ttys001 <label>' }
    const label = words.join(' ')
    // Empty text from the input clears the label.
    const labels: Record<string, string> = (await $.store.get(LABELS)) ?? {}
    if (label) labels[tty] = label
    else delete labels[tty]
    await $.store.set(LABELS, labels)
    return { text: label ? `Labelled ${tty} "${label}".` : `Cleared the label on ${tty}.` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const home = (await $.env.get('HOME')) ?? ''
    const now = Date.now()

    // Every running claude process on a Terminal tty, with the folder it runs in.
    const ps = await $.process.run(['ps', '-axo', 'tty=,pid=,comm='])
    const procs = ps.stdout
      .split('\n')
      .map(line => line.trim().split(/\s+/))
      .filter(([tty, , comm]) => tty?.startsWith('ttys') && comm === 'claude')

    const labels: Record<string, string> = (await $.store.get(LABELS)) ?? {}
    const rows = await Promise.all(
      procs.map(async ([tty, pid]) => {
        const lsof = await $.process.run(['lsof', '-a', '-p', pid, '-d', 'cwd', '-Fn'])
        const cwd = lsof.stdout.split('\n').find(l => l.startsWith('n'))?.slice(1) ?? ''
        const dir = transcriptDir(home, cwd)
        const files = (await $.fs.exists(dir)) ? await $.fs.list(dir) : []
        const last = Math.max(0, ...files.map(f => f.mtimeMs ?? 0))
        return { tty: `/dev/${tty}`, cwd, isRunning: now - last < RUNNING_MS, label: labels[tty] }
      }),
    )

    return (
      <Box flexDirection="column">
        {rows.length === 0 && <Text dimColor>No Claude sessions in Terminal.</Text>}
        {rows.map(s => (
          <Box key={`session-${s.tty}`} flexDirection="row">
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
              {s.label && <Text color="cyan">{` ${s.label}`}</Text>}
              <Text color="magenta">{` ${s.cwd.split('/').pop()}`}</Text>
            </Button>
            <Input
              key={`label-${s.tty}`}
              label="✎"
              placeholder={s.label ? s.label : 'label'}
              submitLabel="save"
              onSubmit={async text => {
                // Saves here, not through $.command.run: a plugin's own run call is refused without origin and presentation.
                const tty = s.tty.slice(5)
                const labels: Record<string, string> = (await $.store.get(LABELS)) ?? {}
                const label = text.trim()
                if (label) labels[tty] = label
                else delete labels[tty]
                await $.store.set(LABELS, labels)
                void $.ui.invalidate('ui.render')
              }}
            />
          </Box>
        ))}
      </Box>
    )
  })
}
