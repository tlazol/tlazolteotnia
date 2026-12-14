import { marked, type Token, type Tokens } from 'marked'
import { createElement, Fragment, type ReactNode, useMemo } from 'react'
import { CodeBlock } from '#/components/code-block'
import { MermaidDiagram } from '#/components/mermaid-diagram'
import { MarkdownVideo } from '#/components/youtube-video'
import type { Locale } from '#/lib/locale'
import {
  getMarkdownHeadingTag,
  getMarkdownVideo,
  getUnknownMarkdownTokenPolicy,
  isSafeMarkdownUrl
} from '#/lib/markdown'
import { resizedImage } from '#/lib/resized-image'

type MarkdownOptions = {
  locale: Locale
  baseUrl?: string
  imageLoading?: 'lazy' | 'eager'
}

export function MarkdownBody({
  body,
  locale = 'ja',
  baseUrl,
  imageLoading
}: { body: string } & Partial<MarkdownOptions>) {
  const tokens = useMemo(() => marked.lexer(body), [body])
  return (
    <div className="markdown-body">{renderBlocks(tokens, { locale, baseUrl, imageLoading })}</div>
  )
}

function renderBlocks(tokens: Token[], options: MarkdownOptions): ReactNode[] {
  return tokens.map((token, index) => renderBlock(token, index, options))
}

function renderBlock(token: Token, key: number, options: MarkdownOptions): ReactNode {
  switch (token.type) {
    case 'space':
    case 'def':
      return null
    case 'html':
      return renderAnchor(token as Tokens.HTML, key)
    case 'heading': {
      const heading = token as Tokens.Heading

      return createElement(
        getMarkdownHeadingTag(heading.depth),
        { key },
        renderMarkdownInline(heading.tokens, options)
      )
    }
    case 'paragraph': {
      const paragraph = token as Tokens.Paragraph
      const video = getMarkdownVideo(paragraph.tokens)
      if (video) return <MarkdownVideo key={key} locale={options.locale} {...video} />

      return <p key={key}>{renderMarkdownInline(paragraph.tokens, options)}</p>
    }
    case 'blockquote': {
      const blockquote = token as Tokens.Blockquote

      return <blockquote key={key}>{renderBlocks(blockquote.tokens, options)}</blockquote>
    }
    case 'list': {
      const list = token as Tokens.List
      const children = list.items.map((item, index) => (
        <li key={index}>{renderBlocks(item.tokens, options)}</li>
      ))

      if (list.ordered) {
        return (
          <ol key={key} start={typeof list.start === 'number' ? list.start : undefined}>
            {children}
          </ol>
        )
      }

      return <ul key={key}>{children}</ul>
    }
    case 'code': {
      const code = token as Tokens.Code

      if (code.lang?.trim() === 'mermaid') {
        return <MermaidDiagram code={code.text} key={key} locale={options.locale} />
      }

      return <CodeBlock code={code.text} info={code.lang} key={key} />
    }
    case 'hr':
      return <hr key={key} />
    case 'table': {
      const table = token as Tokens.Table

      return (
        <div className="markdown-table" key={key}>
          <table>
            <thead>
              <tr>
                {table.header.map((cell, index) => (
                  <th key={index}>{renderMarkdownInline(cell.tokens, options)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td
                      className={isEmojiOnly(cell.text) ? 'markdown-table__emoji' : undefined}
                      key={cellIndex}
                    >
                      {renderMarkdownInline(cell.tokens, options)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }
    case 'text': {
      const text = token as Tokens.Text

      return <Fragment key={key}>{renderText(text, options)}</Fragment>
    }
    default: {
      const unknownToken = token as { tokens?: Token[] }

      if (getUnknownMarkdownTokenPolicy(unknownToken, 'block') === 'render-children') {
        return <Fragment key={key}>{renderBlocks(unknownToken.tokens ?? [], options)}</Fragment>
      }

      return null
    }
  }
}

function isEmojiOnly(value: string) {
  return /^\p{Extended_Pictographic}\uFE0F?$/u.test(value.trim())
}

function renderMarkdownInline(tokens: Token[], options: MarkdownOptions): ReactNode[] {
  return tokens.map((token, index) => renderInlineToken(token, index, options))
}

function renderInlineToken(token: Token, key: number, options: MarkdownOptions): ReactNode {
  switch (token.type) {
    case 'text':
      return <Fragment key={key}>{renderText(token as Tokens.Text, options)}</Fragment>
    case 'escape':
      return (token as Tokens.Escape).text
    case 'strong': {
      const strong = token as Tokens.Strong

      return <strong key={key}>{renderMarkdownInline(strong.tokens, options)}</strong>
    }
    case 'em': {
      const em = token as Tokens.Em

      return <em key={key}>{renderMarkdownInline(em.tokens, options)}</em>
    }
    case 'del': {
      const del = token as Tokens.Del

      return <del key={key}>{renderMarkdownInline(del.tokens, options)}</del>
    }
    case 'codespan':
      return <code key={key}>{(token as Tokens.Codespan).text}</code>
    case 'br':
      return <br key={key} />
    case 'link':
      return renderLink(token as Tokens.Link, key, options)
    case 'image':
      return renderImage(token as Tokens.Image, key, options)
    case 'html':
      return renderAnchor(token as Tokens.HTML, key)
    default: {
      const unknownToken = token as { text?: string }

      return getUnknownMarkdownTokenPolicy(unknownToken, 'inline') === 'render-text'
        ? unknownToken.text
        : null
    }
  }
}

function renderText(token: Tokens.Text, options: MarkdownOptions) {
  return token.tokens ? renderMarkdownInline(token.tokens, options) : token.text
}

function renderAnchor(token: Tokens.HTML, key: number) {
  // Allow only an ID-only anchor; all other raw HTML remains discarded.
  const id = /^<a id="([A-Za-z][A-Za-z0-9_-]*)">(?:<\/a>)?$/.exec(token.text.trim())?.[1]

  return id ? <span className="scroll-mt-24" id={id} key={key} /> : null
}

function renderLink(token: Tokens.Link, key: number, options: MarkdownOptions) {
  const children = renderMarkdownInline(token.tokens, options)

  if (!isSafeMarkdownUrl(token.href)) {
    return children
  }

  return (
    <a
      href={resolveMarkdownUrl(token.href, options.baseUrl)}
      key={key}
      title={token.title ?? undefined}
    >
      {children}
    </a>
  )
}

function renderImage(token: Tokens.Image, key: number, { baseUrl, imageLoading }: MarkdownOptions) {
  if (!isSafeMarkdownUrl(token.href)) {
    return token.text
  }

  // Feeds carry absolute URLs to the original files. Pages get copies no wider
  // than twice the article column, which the column shrinks to fit as before.
  const src = baseUrl
    ? resolveMarkdownUrl(token.href, baseUrl)
    : resizedImage(token.href, [1600]).src
  return (
    <img
      alt={token.text}
      key={key}
      src={src}
      loading={imageLoading}
      title={token.title ?? undefined}
    />
  )
}

function resolveMarkdownUrl(url: string, baseUrl?: string) {
  return baseUrl ? new URL(url, baseUrl).toString() : url
}
