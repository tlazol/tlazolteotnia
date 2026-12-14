import { useLocation, useRouter } from '@tanstack/react-router'
import { getDocumentLang } from '#/lib/locale'
import { siteName } from '#/lib/site'
import { headingResetClassName, siteShellClassName } from '#/lib/styles'

const messages = {
  ja: {
    notFound: 'ページが見つかりません',
    details: 'お探しのページが見つかりませんでした。',
    error: 'エラー',
    unexpected: '予期しないエラーが発生しました。',
    retry: '再試行'
  },
  en: {
    notFound: 'Page not found',
    details: 'The requested page could not be found.',
    error: 'Oops!',
    unexpected: 'An unexpected error occurred.',
    retry: 'Retry'
  }
}

function useMessages() {
  return messages[useLocation({ select: (location) => getDocumentLang(location.pathname) })]
}

export function AppNotFound() {
  const text = useMessages()
  return <ErrorPage heading="404" title={text.notFound} details={text.details} />
}

export function AppError({ error }: { error: unknown }) {
  const text = useMessages()
  const router = useRouter()
  return (
    <ErrorPage
      heading={text.error}
      title={text.error}
      details={import.meta.env.DEV && error instanceof Error ? error.message : text.unexpected}
    >
      <button type="button" onClick={() => router.invalidate()}>
        {text.retry}
      </button>
    </ErrorPage>
  )
}

function ErrorPage({
  heading,
  title,
  details,
  children
}: {
  heading: string
  title: string
  details: string
  children?: React.ReactNode
}) {
  return (
    <main className={`${siteShellClassName} flex min-h-svh flex-col justify-center`}>
      <title>{`${title} | ${siteName}`}</title>
      <h1
        className={`${headingResetClassName} text-[clamp(2.4rem,18vw,7rem)] text-[var(--danger)]`}
      >
        {heading}
      </h1>
      <p className="text-[var(--muted)]">{details}</p>
      {children}
    </main>
  )
}
