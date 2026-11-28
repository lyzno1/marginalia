// @ts-check
import { relative } from 'node:path'
import { definePlugin, defineRule } from 'vite-plus/lint/plugins'
import { SKIP, isDirective, isTyped, problem } from './comments.js'

const ROOT = new URL('..', import.meta.url).pathname

const commentFormat = defineRule({
  meta: {
    type: 'suggestion',
    docs: { description: 'Allow only tool directives and one-line ADR pointers as comments.' },
  },
  create(context) {
    const file = relative(ROOT, context.filename)
    if (SKIP.test(file)) return {}
    return {
      'Program:exit'() {
        const typed = isTyped(file, context.sourceCode.text)
        for (const comment of context.sourceCode.getAllComments()) {
          if (isDirective(comment.value, typed)) continue
          const message = problem(comment.value)
          if (message) context.report({ loc: comment.loc, message })
        }
      },
    }
  },
})

export default definePlugin({
  meta: { name: 'marginalia' },
  rules: { 'comment-format': commentFormat },
})
