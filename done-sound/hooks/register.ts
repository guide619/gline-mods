import type { Register } from 'claude-code'

export const register: Register = on => {
  on('turn.complete', async ($, e, next) => {
    try {
      await $.audio.play({ asset: 'sounds/done.aiff' })
    } catch {
      // sound is optional; never break the turn
    }
    return next(e)
  })
}
