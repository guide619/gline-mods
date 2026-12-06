import type { Register } from 'claude-code'

import { condense, LEVELS, type Level } from './condense'

const KEY = 'level'
const isLevel = (v: unknown): v is Level => LEVELS.includes(v as Level)

export const register: Register = on => {
  let level: Level = 'full'

  on('session.start', async ($, e, next) => {
    const saved = await $.store.get(KEY)
    if (isLevel(saved)) level = saved
    await $.command.register({
      name: 'detail',
      description: 'Set reply detail: full, brief, points, outline, gist (or 1-5)',
    })
    $.ui.status(level === 'full' ? undefined : `detail: ${level}`)

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const saved = await $.store.get(KEY)
    if (isLevel(saved)) level = saved
    const { Box, Button, Text } = $.ui.resolve(e)

    return (
      <Box>
        <Text dimColor>detail </Text>
        {LEVELS.map(l =>
          l === level ? (
            <Text backgroundColor="suggestion" color="inverseText">
              {` ${l} `}
            </Text>
          ) : (
            <Button
              key={l}
              label={` ${l} `}
              onPress={async () => {
                level = l
                await $.store.set(KEY, l)
                $.ui.status(l === 'full' ? undefined : `detail: ${l}`)
                $.ui.invalidate('ui.render')
              }}
            />
          ),
        )}
        <Button
          key="next"
          label=" ›"
          action="app:cycleDiffBase"
          onPress={async () => {
            level = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length]!
            await $.store.set(KEY, level)
            $.ui.status(level === 'full' ? undefined : `detail: ${level}`)
            $.ui.invalidate('ui.render')
          }}
        />
      </Box>
    )
  })

  // The ring landing on a level applies it, so Tab and the arrows need no Enter.
  on('command.run', { command: 'detail' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const picked = LEVELS[Number(arg) - 1] ?? LEVELS.find(l => l === arg)
    if (!picked) return { text: `Detail is ${level}. Use /detail ${LEVELS.join(' | ')} (or 1-5).` }
    level = picked
    await $.store.set(KEY, level)
    $.ui.status(level === 'full' ? undefined : `detail: ${level}`)
    $.ui.invalidate('ui.render')

    return { text: `Detail set to ${level}. Applies to the transcript drawing; ctrl+o shows the stored reply.` }
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.props.isSummary) return next(e)
    const saved = await $.store.get(KEY)
    if (isLevel(saved)) level = saved

    return next({ ...e, props: { ...e.props, text: condense(e.props.text, level, e.props.isFirstOfReply) } })
  })
}
