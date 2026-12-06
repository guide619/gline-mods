export const LEVELS = ['full', 'brief', 'points', 'outline', 'gist'] as const
export type Level = (typeof LEVELS)[number]

// shortcut: sentence split is punctuation + space, so "e.g. x" splits early; upgrade if it bites
const sentences = (s: string): string[] => s.trim().split(/(?<=[.!?。])\s+/).filter(Boolean)
const firstN = (s: string, n: number) => sentences(s).slice(0, n).join(' ')

type Block =
  | { kind: 'code' | 'table'; lines: string[] }
  | { kind: 'heading'; line: string }
  | { kind: 'list'; items: { depth: number; line: string; rest: string[] }[] }
  | { kind: 'para'; text: string }
  | { kind: 'blank' }

const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/

const parse = (text: string): Block[] => {
  const lines = text.split('\n')
  const out: Block[] = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]!
    if (/^\s*(```|~~~)/.test(l)) {
      const buf = [l]
      while (++i < lines.length) {
        buf.push(lines[i]!)
        if (/^\s*(```|~~~)\s*$/.test(lines[i]!)) break
      }
      out.push({ kind: 'code', lines: buf })
    } else if (/^\s*\|/.test(l)) {
      const buf = [l]
      while (/^\s*\|/.test(lines[i + 1] ?? '')) buf.push(lines[++i]!)
      out.push({ kind: 'table', lines: buf })
    } else if (/^#{1,6}\s/.test(l)) {
      out.push({ kind: 'heading', line: l })
    } else if (ITEM.test(l)) {
      const items: { depth: number; line: string; rest: string[] }[] = []
      for (; i < lines.length; i++) {
        const m = ITEM.exec(lines[i]!)
        if (m) items.push({ depth: m[1]!.length >= 2 ? 1 : 0, line: lines[i]!, rest: [] })
        else if (lines[i]!.trim() && /^\s+/.test(lines[i]!) && items.length) items[items.length - 1]!.rest.push(lines[i]!.trim())
        else break
      }
      i--
      out.push({ kind: 'list', items })
    } else if (!l.trim()) {
      out.push({ kind: 'blank' })
    } else {
      const buf = [l]
      while (lines[i + 1]?.trim() && !/^\s*(```|~~~|\||#{1,6}\s)/.test(lines[i + 1]!) && !ITEM.test(lines[i + 1]!)) buf.push(lines[++i]!)
      out.push({ kind: 'para', text: buf.join(' ') })
    }
  }
  return out
}

const place = (b: { kind: 'code' | 'table'; lines: string[] }, keepUpTo: number) =>
  b.lines.length <= keepUpTo ? b.lines.join('\n') : `⋯ ${b.lines.length} lines of ${b.kind}`

const itemText = (it: { line: string; rest: string[] }) => [ITEM.exec(it.line)![3]!, ...it.rest].join(' ')

const shrinkItem = (it: { line: string; rest: string[] }) => {
  const m = ITEM.exec(it.line)!
  return `${m[1]}${m[2]} ${firstN(itemText(it), 1)}`
}

const firstProse = (blocks: Block[]): string => {
  for (const b of blocks) {
    if (b.kind === 'heading') return ''
    if (b.kind === 'para') return firstN(b.text, 1)
    if (b.kind === 'list' && b.items[0]) return firstN(itemText(b.items[0]), 1)
  }
  return ''
}

const render = (blocks: Block[], level: 2 | 3): string =>
  blocks
    .map(b => {
      switch (b.kind) {
        case 'blank': return ''
        case 'heading': return b.line
        case 'code':
        case 'table': return place(b, level === 2 ? 8 : 0)
        case 'para': return firstN(b.text, level === 2 ? 2 : 1)
        case 'list': return b.items.filter(it => level === 2 || it.depth === 0).map(shrinkItem).join('\n')
      }
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')

export const condense = (text: string, level: Level, isFirst: boolean): string => {
  if (level === 'full') return text
  const blocks = parse(text)
  if (level === 'brief') return render(blocks, 2)
  if (level === 'points') return render(blocks, 3)
  if (level === 'gist') return isFirst ? firstN(text.replace(/^[#>\-*\s]+/, ''), 1) : ''
  // outline: opening sentence of the reply, then each heading with its section's first sentence
  const out: string[] = []
  if (isFirst) {
    const open = firstProse(blocks)
    if (open) out.push(open)
  }
  blocks.forEach((b, i) => {
    if (b.kind !== 'heading') return
    const next = firstProse(blocks.slice(i + 1))
    out.push(next ? `${b.line}\n${next}` : b.line)
  })
  return out.join('\n\n')
}
