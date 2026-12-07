import { describe, expect, test } from 'vite-plus/test'
import { checkCommitMessage } from './commit-msg.ts'

describe('checkCommitMessage', () => {
  test.each([
    '[Feed][Post] Draw the thread lane',
    '[Hooks] Add a commit-msg hook\n\nWith a body in English.',
    'Merge branch main',
    'Revert "[Feed] Draw the thread lane"',
    'fixup! anything',
    '# a comment git strips\n[Feed] Draw the lane',
    '[Feed] Draw the lane\n# ------------------------ >8 ------------------------\n中文 in the diff',
    `[Feed] A${'x'.repeat(64)}`,
  ])('accepts %j', (msg) => {
    expect(checkCommitMessage(msg)).toBeNull()
  })

  test.each([
    ['Add a hook', /\[Scope\]/],
    ['[feed] Add a hook', /\[Scope\]/],
    ['[A][B][C] Add a hook', /\[Scope\]/],
    ['[Feed]Add a hook', /\[Scope\]/],
    ['[Feed] add a hook', /capital/],
    ['[Feed] Add a hook.', /period/],
    [`[Feed] A${'x'.repeat(65)}`, /max is 72/],
    ['[Feed] 加一个钩子', /English/],
    ['[Feed] Add a hook，really', /English/],
    ['[Feed] Add a hook\n\n正文里有中文', /English/],
    ['', /empty/],
  ])('rejects %j', (msg, why) => {
    expect(checkCommitMessage(msg)).toMatch(why)
  })
})
