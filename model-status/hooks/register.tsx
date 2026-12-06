import type { Register } from 'claude-code'

// fable is restricted by the organization, so it is not offered.
const MODELS = ['opus', 'sonnet', 'haiku'].map(value => ({ value }))

// StatusLine draws only Box/Text/Link, so the picker lives in AbovePrompt, the closest focusable row.
export const register: Register = on => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const model = await $.session.model()
    // The id is e.g. "claude-haiku-5-5"; buttons show only the family name.
    const family = MODELS.find(m => model.includes(m.value))?.value

    return (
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
    )
  })

  // Put this plugin's row first so it stacks above the other rows (e.g. the context and cost bar).
  on('ui.render', { component: 'AbovePromptList' }, ($, e, next) => {
    const mine = e.props.rows.filter(r => r.plugin === $.plugin.name)
    const others = e.props.rows.filter(r => r.plugin !== $.plugin.name)

    return next({ ...e, props: { ...e.props, rows: [...mine, ...others] } })
  })
}
