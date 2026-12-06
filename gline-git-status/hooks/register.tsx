import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

const branch = atom({ plugin: 'gline-git-status', key: 'branch' } as const, '')
const stat = atom({ plugin: 'gline-git-status', key: 'stat' } as const, '')
const sync = atom({ plugin: 'gline-git-status', key: 'sync' } as const, '')
const ctx = atom({ plugin: 'gline-git-status', key: 'ctx' } as const, '')

const SHORTSTAT = /(\d+) files? changed(?:, (\d+) insertions?\(\+\))?(?:, (\d+) deletions?\(-\))?/

function summary(shortstat: string): string {
  const m = SHORTSTAT.exec(shortstat)
  return m ? `${m[1]} ${m[2] ?? 0} ${m[3] ?? 0}` : 'none'
}

// "ahead behind dirty", or "noup dirty" when the branch has no upstream
function syncSummary(counts: string, hasUpstream: boolean, status: string): string {
  const dirty = status.split('\n').filter(Boolean).length
  if (!hasUpstream) return `noup ${dirty}`
  const [behind = '0', ahead = '0'] = counts.trim().split(/\s+/)
  return `${ahead} ${behind} ${dirty}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    $.ui.status(undefined)
    try {
      const b = await $.process.run(['git', 'branch', '--show-current'])
      const d = await $.process.run(['git', 'diff', '--shortstat', 'master...HEAD'])
      const c = await $.process.run(['git', 'rev-list', '--left-right', '--count', '@{u}...HEAD'])
      const s = await $.process.run(['git', 'status', '--porcelain'])
      await update($, branch, () => (b.exitCode === 0 ? b.stdout.trim() : ''))
      await update($, stat, () => (d.exitCode === 0 ? summary(d.stdout) : ''))
      await update($, sync, () => syncSummary(c.stdout, c.exitCode === 0, s.stdout))
      const us = await $.session.usage()
      const u = us.context
      await update($, ctx, () => `${u.percent ?? 0} ${u.tokens ?? 0} ${u.window} ${us.cost?.usd ?? ''}`)
    } catch {
      await update($, branch, () => '')
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    $.ui.status(undefined)
    try {
      const b = await $.process.run(['git', 'branch', '--show-current'])
      const d = await $.process.run(['git', 'diff', '--shortstat', 'master...HEAD'])
      const c = await $.process.run(['git', 'rev-list', '--left-right', '--count', '@{u}...HEAD'])
      const s = await $.process.run(['git', 'status', '--porcelain'])
      await update($, branch, () => (b.exitCode === 0 ? b.stdout.trim() : ''))
      await update($, stat, () => (d.exitCode === 0 ? summary(d.stdout) : ''))
      await update($, sync, () => syncSummary(c.stdout, c.exitCode === 0, s.stdout))
      const us = await $.session.usage()
      const u = us.context
      await update($, ctx, () => `${u.percent ?? 0} ${u.tokens ?? 0} ${u.window} ${us.cost?.usd ?? ''}`)
    } catch {
      await update($, branch, () => '')
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    try {
      const us = await $.session.usage()
      const u = us.context
      await update($, ctx, () => `${u.percent ?? 0} ${u.tokens ?? 0} ${u.window} ${us.cost?.usd ?? ''}`)
    } catch {
      // keep the last reading
    }
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const name = await read($, branch)
    if (!name) return next(e)

    const changes = await read($, stat)
    const [files, added, removed] = changes.split(' ')
    const parts = (await read($, sync)).split(' ')
    const hasUpstream = parts[0] !== 'noup'
    const ahead = hasUpstream ? parts[0] : '0'
    const behind = hasUpstream ? parts[1] : '0'
    const dirty = hasUpstream ? parts[2] : parts[1]
    const [pct = '0', used = '0', win = '0', usd = ''] = (await read($, ctx)).split(' ')
    const percent = Math.min(100, Number(pct))
    const k = (n: string) => `${Math.round(Number(n) / 1000)}k`
    // One-cell vertical gauge: the block's height is the context used.
    const gauge = '▁▂▃▄▅▆▇█'[Math.min(7, Math.floor(percent / 12.5))]
    const gaugeColor = percent >= 85 ? 'red' : percent >= 60 ? 'yellow' : 'green'
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box width="100%">
        <Text color="cyan" bold>{name} </Text>
        {changes === 'none' ? (
          <Text dimColor>no changes vs master </Text>
        ) : (
          <Box>
            <Text dimColor>{files} files </Text>
            <Text color="green">+{added} </Text>
            <Text color="red">-{removed} </Text>
          </Box>
        )}
        <Box>
          {!hasUpstream ? <Text color="yellow">∅ </Text> : null}
          {ahead !== '0' ? <Text color="yellow">{'↑'}{ahead} </Text> : null}
          {behind !== '0' ? <Text color="red">{'↓'}{behind} </Text> : null}
          {hasUpstream && ahead === '0' && behind === '0' ? <Text color="green">✓ </Text> : null}
          {dirty !== '0' ? <Text color="magenta">{'●'}{dirty} </Text> : null}
        </Box>
        <Box flexGrow={1} />
        <Text color={gaugeColor}>{gauge}</Text>
        <Text dimColor> {percent}% {k(used)}/{k(win)}{usd ? ` $${Number(usd).toFixed(2)}` : ''}</Text>
      </Box>
    )
  })
}
