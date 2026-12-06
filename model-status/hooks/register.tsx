import type { Register } from 'claude-code'

// fable is restricted by the organization, so it is not offered.
const MODELS = ['opus', 'sonnet', 'haiku'].map(value => ({ value }))
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const
type Effort = (typeof EFFORTS)[number]
const isEffort = (v: unknown): v is Effort => EFFORTS.includes(v as Effort)

// StatusLine draws only Box/Text/Link, so the picker lives in AbovePrompt, the closest focusable row.
export const register: Register = on => {
  // There is no getter for the session's effort, so it is taken from the level each request carries.
  let effort: Effort | undefined

  on('turn.step', async function* ($, e, next) {
    if (isEffort(e.effort) && e.effort !== effort) {
      effort = e.effort
      $.ui.invalidate('ui.render')
    }

    return yield* next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const model = await $.session.model()
    // The id is e.g. "claude-haiku-5-5"; buttons show only the family name.
    const family = MODELS.find(m => model.includes(m.value))?.value

    return (
      <Box flexDirection="column">
      <Box justifyContent="flex-end">
        {MODELS.map(({ value }) => (
          <Button
            key={value}
            onPress={() => void $.command.run({ command: 'model', args: value })}
          >
            {value === family ? (
              <Text bold color="white" backgroundColor="#0472c7">{` ${value} `}</Text>
            ) : (
              <Text dimColor>{` ${value} `}</Text>
            )}
          </Button>
        ))}
      </Box>
      <Box justifyContent="flex-end">
        {EFFORTS.map(value => (
          <Button
            key={value}
            onPress={() => {
              effort = value
              $.ui.invalidate('ui.render')
              void $.command.run({ command: 'effort', args: value })
            }}
          >
            {value === effort ? (
              <Text bold color="white" backgroundColor="#0472c7">{` ${value} `}</Text>
            ) : (
              <Text dimColor>{` ${value} `}</Text>
            )}
          </Button>
        ))}
      </Box>
      </Box>
    )
  })

  // Put this plugin's row first so it stacks above the other rows (e.g. the context and cost bar).
  on('ui.render', { component: 'AbovePromptList' }, ($, e, next) => {
    const mine = e.props.rows.filter(r => r.plugin === $.plugin.name)
    const others = e.props.rows.filter(r => r.plugin !== $.plugin.name)

    return next({ ...e, props: { ...e.props, rows: [...mine, ...others] } })
  })
}
