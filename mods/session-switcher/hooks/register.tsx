import type { Register } from 'claude-code'

const PANE = 'sessions'
// User labels keyed by tty name (ttys001), so two sessions in one folder can be told apart.
const LABELS = 'labels'

const appleQuote = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
const shellQuote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`

// The app bundle a claude process runs under (Terminal, a JetBrains IDE, ...): the first parent that runs from one.
const hostApp = async (
  $: { process: { run: (argv: string[]) => Promise<{ stdout: string }> } },
  pid: string,
): Promise<string | undefined> => {
  let current = pid
  for (let depth = 0; depth < 16 && current && current !== '1'; depth++) {
    const [ppid = '', ...command] = (await $.process.run(['ps', '-o', 'ppid=,comm=', '-p', current])).stdout
      .trim()
      .split(/\s+/)
    const app = command.join(' ').match(/^(.*?\.app)\//)?.[1]
    if (app) return app
    current = ppid
  }
  return undefined
}

export const register: Register = on => {
  // The tty whose close is waiting for a yes in this pane; session-only, so a plain variable.
  let confirming: string | undefined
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

    // Every running claude process on a Terminal tty, with the folder it runs in.
    const ps = await $.process.run(['ps', '-axo', 'tty=,pid=,comm='])
    const procs = ps.stdout
      .split('\n')
      .map(line => line.trim().split(/\s+/))
      .filter(([tty, , comm]) => tty?.startsWith('ttys') && comm === 'claude')

    const labels: Record<string, string> = (await $.store.get(LABELS)) ?? {}
    // The id of the session showing this pane; its row is highlighted (works in any terminal, not only Terminal).
    const me = await $.session.id()
    const rows = await Promise.all(
      procs.map(async ([tty, pid]) => {
        const lsof = await $.process.run(['lsof', '-a', '-p', pid, '-d', 'cwd', '-Fn'])
        const cwd = lsof.stdout.split('\n').find(l => l.startsWith('n'))?.slice(1) ?? ''
        // Claude writes each process's own state (busy or idle, and its sessionId) to ~/.claude/sessions/<pid>.json.
        const meta = `${home}/.claude/sessions/${pid}.json`
        const state = (await $.fs.exists(meta)) ? JSON.parse(await $.fs.read(meta)) : {}
        return {
          tty: `/dev/${tty}`,
          pid,
          cwd,
          sessionId: state.sessionId as string | undefined,
          isRunning: state.status === 'busy',
          label: labels[tty],
        }
      }),
    )

    return (
      <Box flexDirection="column">
        {rows.length === 0 && <Text dimColor>No Claude sessions in Terminal.</Text>}
        {rows.map(s => (
          <Box
            key={`session-${s.tty}`}
            flexDirection="row"
            gap={1}
            backgroundColor={s.sessionId === me ? '#2b3a55' : undefined}
          >
            <Button
              key={`session-${s.tty}`}
              onPress={async () => {
                // A session in another app (a JetBrains IDE) has no Terminal window: bring its app forward instead.
                const app = await hostApp($, s.pid)
                if (app && !app.endsWith('/Terminal.app')) {
                  await $.process.run(['open', '-a', app])
                  return
                }
                await $.process.run([
                  'osascript',
                  '-e',
                  `tell application "Terminal"\nactivate\nset frontmost of (first window whose tty of selected tab is ${appleQuote(s.tty)}) to true\nend tell`,
                ])
              }}
            >
              <Text color={s.isRunning ? 'green' : 'yellow'}>{s.isRunning ? '● running' : '● idle'}</Text>
              {s.label && <Text color="cyan">{` ${s.label}`}</Text>}
              <Text color="magenta">{` ${s.cwd.split('/').pop()}`}</Text>
            </Button>
            <Input
              key={`label-${s.tty}`}
              label="✎"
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
            {confirming === s.tty ? (
              <Box key={`close-${s.tty}`} flexDirection="row">
                <Button
                  key={`yes-${s.tty}`}
                  plain
                  onPress={async () => {
                    confirming = undefined
                    // Hang up the session first, so Terminal has no running job left to ask about.
                    await $.process.run(['kill', '-HUP', s.pid])
                    await $.process.run(['sleep', '1'])
                    await $.process.run([
                      'osascript',
                      '-e',
                      `tell application "Terminal"\nclose (first window whose tty of selected tab is ${appleQuote(s.tty)})\nend tell`,
                    ])
                    void $.ui.invalidate('ui.render')
                  }}
                >
                  <Text color="red">close?</Text>
                </Button>
                <Button
                  key={`no-${s.tty}`}
                  plain
                  onPress={() => {
                    confirming = undefined
                    void $.ui.invalidate('ui.render')
                  }}
                >
                  <Text>no</Text>
                </Button>
              </Box>
            ) : (
              <Button
                key={`close-${s.tty}`}
                plain
                onPress={() => {
                  confirming = s.tty
                  void $.ui.invalidate('ui.render')
                }}
              >
                <Text color="red">✕</Text>
              </Button>
            )}
          </Box>
        ))}
      </Box>
    )
  })
}
