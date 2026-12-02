import { Highlight, Prism, type PrismTheme } from 'prism-react-renderer'
import { Fragment } from 'react'

Reflect.set(globalThis, 'Prism', Prism)
await Promise.all([
  import('prismjs/components/prism-bash'),
  import('prismjs/components/prism-markdown'),
  import('prismjs/components/prism-sql'),
  import('prismjs/components/prism-toml'),
  import('prismjs/components/prism-typescript')
])
// TSX extends the TypeScript grammar registered above.
await import('prismjs/components/prism-tsx')

Prism.manual = true

export function HighlightedCode({ code, language }: { code: string; language: string }) {
  return (
    <Highlight code={code} language={language} prism={Prism} theme={codeBlockTheme}>
      {({ getTokenProps, tokens }) => (
        <>
          {tokens.map((line, i) => (
            <Fragment key={i}>
              {i > 0 && '\n'}
              {line.map((token, j) =>
                token.empty ? null : <span key={j} {...getTokenProps({ token })} />
              )}
            </Fragment>
          ))}
        </>
      )}
    </Highlight>
  )
}

const codeBlockTheme: PrismTheme = {
  plain: {
    backgroundColor: 'transparent',
    color: 'var(--text)'
  },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: 'var(--dim)', fontStyle: 'italic' }
    },
    {
      types: ['punctuation'],
      style: { color: 'var(--muted)' }
    },
    {
      types: ['property', 'tag', 'boolean', 'number', 'constant', 'symbol', 'deleted'],
      style: { color: 'var(--amber)' }
    },
    {
      types: ['selector', 'attr-name', 'string', 'char', 'builtin', 'inserted'],
      style: { color: 'var(--green-soft)' }
    },
    {
      types: ['operator', 'entity', 'url'],
      style: { color: 'var(--cyan)' }
    },
    {
      types: ['atrule', 'attr-value', 'keyword'],
      style: { color: 'var(--pink)' }
    },
    {
      types: ['function', 'class-name'],
      style: { color: 'var(--blue)' }
    },
    {
      types: ['regex', 'important', 'variable'],
      style: { color: 'var(--yellow)' }
    }
  ]
}
