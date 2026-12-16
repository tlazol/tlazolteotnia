import { createClientOnlyFn } from '@tanstack/react-start'
import { useEffect, useId, useRef, useState } from 'react'

import type { Locale } from '#/lib/locale'
import { observeVisibility } from './observe-visibility'

let mermaidPromise: Promise<typeof import('mermaid')['default']> | undefined

const loadMermaid = createClientOnlyFn(() => {
  mermaidPromise ??= import('mermaid').then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      htmlLabels: false,
      theme: 'base',
      themeCSS: '.edgePaths .edge-thickness-normal { stroke-width: 2px; }',
      themeVariables: {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        primaryColor: '#202c33',
        primaryTextColor: '#f2f0f6',
        primaryBorderColor: '#88c5d0',
        lineColor: '#b5b9c5',
        secondaryColor: '#242133',
        tertiaryColor: '#191d24',
        edgeLabelBackground: '#101114'
      },
      flowchart: { look: 'classic', useMaxWidth: false, nodeSpacing: 24, rankSpacing: 32 }
    })

    return mermaid
  })

  return mermaidPromise
})

const labels = {
  ja: { title: 'フロー図', failed: '図を表示できませんでした。元の記述を確認する' },
  en: { title: 'Diagram', failed: 'The diagram could not be displayed. View its source' }
}

export function MermaidDiagram({ code, locale }: { code: string; locale: Locale }) {
  const figure = useRef<HTMLElement>(null)
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const [result, setResult] = useState<{ code: string; src?: string; failed?: boolean }>()
  const title = /^\s*accTitle:\s*(.+)$/m.exec(code)?.[1] ?? labels[locale].title
  const description = /^\s*accDescr:\s*(.+)$/m.exec(code)?.[1] ?? title
  const current = result?.code === code ? result : undefined

  useEffect(() => {
    if (!figure.current) return
    let cancelled = false

    async function render() {
      try {
        const mermaid = await loadMermaid()
        if (cancelled) return
        const { svg } = await mermaid.render(id, code)
        if (!cancelled) {
          // Display as an image so SVG content cannot execute in the article's DOM.
          setResult({ code, src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` })
        }
      } catch {
        if (!cancelled) setResult({ code, failed: true })
      }
    }

    const stopObserving = observeVisibility(figure.current, (visible) => {
      if (!visible) return
      stopObserving()
      void render()
    })
    return () => {
      stopObserving()
      cancelled = true
    }
  }, [code, id])

  return (
    <figure ref={figure} className="mermaid-diagram">
      <figcaption>{title}</figcaption>
      {current?.src ? <img alt={description} src={current.src} /> : <p>{description}</p>}
      {current?.failed && (
        <details>
          <summary>{labels[locale].failed}</summary>
          <pre>
            <code>{code}</code>
          </pre>
        </details>
      )}
    </figure>
  )
}
