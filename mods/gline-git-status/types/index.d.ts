export type FsmBranch = string
export type FsmDiffStat = string
export type FsmSync = string
export type FsmContext = string

declare module 'claude-code' {
  interface PluginState {
    'gline-git-status': { branch: FsmBranch; stat: FsmDiffStat; sync: FsmSync; ctx: FsmContext }
  }
}
