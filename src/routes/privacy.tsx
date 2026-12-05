import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { authorName, siteName, xHandle, xUrl } from '#/lib/site'
import { getPrivacyHead } from '#/lib/seo'
import { headingResetClassName, siteShellClassName } from '#/lib/styles'

export const privacyPolicyUpdatedAt = '2026-12-05'

export const Route = createFileRoute('/privacy')({
  head: getPrivacyHead,
  component: PrivacyPolicy
})

function PrivacyPolicy() {
  return (
    <main
      className={`${siteShellClassName} leading-[1.9] [&_a]:underline [&_a]:underline-offset-4 [&_p]:my-3 [&_ul]:list-disc`}
    >
      <Link className="text-[var(--muted)] !no-underline" to="/">
        ← {siteName}
      </Link>
      <h1 className={`${headingResetClassName} mt-6 text-[clamp(1.8rem,6vw,2.6rem)]`}>
        プライバシーポリシー
      </h1>
      <p className="text-[var(--muted)]">最終更新日: {privacyPolicyUpdatedAt}</p>

      <p>
        {siteName}（以下「当サイト」）は、{authorName}{' '}
        が運営する個人のブログです。当サイトで取り扱う情報と、その使い道を説明します。
      </p>

      <Section title="アクセス解析（Google アナリティクス）">
        <p>
          当サイトは、Google LLC のアクセス解析ツール「Google アナリティクス」を使っています。Google
          アナリティクスは Cookie
          などを使って、閲覧したページ、滞在時間、おおよその地域、ブラウザや端末の種類などの情報を収集します。収集される情報に、氏名やメールアドレスなど個人を特定する情報は含まれません。
        </p>
        <p>
          収集した情報は、読まれている記事やアクセスの傾向を把握し、サイトを改善するために使います。情報は
          Google のプライバシーポリシーに基づいて管理されます。
        </p>
        <ul className="pl-6">
          <li>
            <a href="https://policies.google.com/technologies/partner-sites?hl=ja">
              Google のサービスを使用するサイトやアプリから収集した情報の Google による使用
            </a>
          </li>
          <li>
            <a href="https://policies.google.com/privacy?hl=ja">Google プライバシーポリシー</a>
          </li>
        </ul>
        <p>
          ブラウザの設定で Cookie を無効にするか、
          <a href="https://tools.google.com/dlpage/gaoptout?hl=ja">
            Google アナリティクス オプトアウト アドオン
          </a>
          を使うと、収集を止められます。
        </p>
      </Section>

      <Section title="みんなで編集する島">
        <p>
          トップページの島を編集できるようにするため、ランダムな ID を入れた署名付きの Cookie（
          <code>__Host-island_visitor</code>
          、有効期間 30 日）を発行します。この ID
          は訪問者ごとの編集残量の管理にだけ使い、ほかの情報とは結び付けません。保存するのは最新の島と現在の編集残量だけで、編集の履歴は残しません。
        </p>
        <p>
          島へのリクエストが多すぎないかを確かめるため、IP アドレスを一時的に使います。この判定は
          Cloudflare の機能で行い、当サイトでは IP アドレスを保存しません。
        </p>
      </Section>

      <Section title="外部サービスの読み込み">
        <p>
          当サイトはフォントを Google Fonts から読み込みます。記事に埋め込まれた動画は、YouTube
          のプライバシー強化モード（
          <code>youtube-nocookie.com</code>
          ）で表示します。これらを表示するとき、お使いのブラウザから各サービスに IP
          アドレスなどが送られます。当サイトは Cloudflare 上で動いており、配信と保護のために
          Cloudflare がアクセスの情報を処理します。
        </p>
      </Section>

      <Section title="このポリシーの変更">
        <p>
          必要に応じてこのポリシーを変更することがあります。変更したときは、このページの内容と最終更新日を更新します。
        </p>
      </Section>

      <Section title="お問い合わせ">
        <p>
          このポリシーについてのお問い合わせは、<a href={xUrl}>X（{xHandle}）</a>
          までご連絡ください。
        </p>
      </Section>
    </main>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className={`${headingResetClassName} text-[1.3rem]`}>{title}</h2>
      {children}
    </section>
  )
}
