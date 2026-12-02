import { createClientOnlyFn } from '@tanstack/react-start'
import { useEffect, useRef, useState } from 'react'
import { parseCodeInfo } from '#/lib/markdown'
import { observeVisibility } from './observe-visibility'

const loadHighlighter = createClientOnlyFn(() => import('./highlighted-code'))
type Highlighter = typeof import('./highlighted-code').HighlightedCode

export function CodeBlock({ code, info }: { code: string; info?: string }) {
  const { label, language } = parseCodeInfo(info)
  const container = useRef<HTMLElement>(null)
  const [Highlighter, setHighlighter] = useState<Highlighter>()

  useEffect(() => {
    if (!language || !container.current || Highlighter) return
    let active = true
    const stopObserving = observeVisibility(container.current, (visible) => {
      if (!visible) return
      stopObserving()
      void loadHighlighter()
        .then(({ HighlightedCode }) => {
          if (active) setHighlighter(() => HighlightedCode)
        })
        .catch(() => {
          // The original, selectable source remains available if the chunk fails.
        })
    })
    return () => {
      active = false
      stopObserving()
    }
  }, [language, Highlighter])

  return (
    <figure ref={container} className="code-block">
      {label && <figcaption className="code-block__label">{label}</figcaption>}
      <pre>
        <code className={language ? `language-${language}` : undefined}>
          {Highlighter && language ? <Highlighter code={code} language={language} /> : code}
        </code>
      </pre>
    </figure>
  )
}
