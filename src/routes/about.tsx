import { createFileRoute } from '@tanstack/react-router'
import { InfoPage, InfoSection as Section } from '#/components/info-page'
import { infoPagePaths } from '#/lib/info-pages'
import { getInfoPageHead } from '#/lib/seo'
import { artStationUrl, authorName, siteName, xHandle, xUrl } from '#/lib/site'

export const Route = createFileRoute('/about')({
  head: () => getInfoPageHead('about', 'ja'),
  component: About
})

function About() {
  return (
    <InfoPage page="about" locale="ja">
      <Section title={`${siteName} とは`}>
        <p>
          {siteName} は、フルスタックエンジニアの {authorName}{' '}
          が書いている個人のブログです。最近はもっぱら Claude Code や Codex
          などを使ってアプリ開発やデータモデリングをしていて、自分で試して分かったことをここに記録しています。絵やゲームづくりなど、ちょっとした実験の話も書きます。
        </p>
        <p>一部の記事には英語版があります。トップページの島は、訪れた人みんなで編集できます。</p>
      </Section>

      <Section title="書いている人">
        <p>
          {authorName}{' '}
          です。フルスタックエンジニアとして、フロントエンドからバックエンドまでものづくりをしてきました。最近は
          AI
          エージェントと一緒に、アプリ開発だけでなくデータモデリングにも取り組んでいます。絵も描いています。
        </p>
        <ul className="pl-6">
          <li>
            <a href={xUrl}>X（{xHandle}）</a>
          </li>
          <li>
            <a href={artStationUrl}>ArtStation</a>
          </li>
        </ul>
      </Section>

      <Section title="広告について">
        <p>
          当サイトは広告配信サービス Journey by Mediavine
          を利用して広告を表示しています。広告で集める情報の扱いは、
          <a href={infoPagePaths.privacy.ja}>プライバシーポリシー</a>をご覧ください。
        </p>
      </Section>

      <Section title="免責事項">
        <p>
          記事の内容は、書いた時点での筆者の経験と調べた範囲にもとづく個人の意見です。正確さには気をつけていますが、内容が正しいこと、最新であることは保証できません。記事の情報を使って生じた損害について、当サイトは責任を負いません。
        </p>
        <p>
          当サイトからリンクしている外部サイトの内容については、それぞれのサイトにお問い合わせください。
        </p>
        <p>記事の文章と画像の著作権は、特に記載がない限り {authorName} にあります。</p>
      </Section>

      <Section title="お問い合わせ">
        <p>
          ご意見やお問い合わせは、<a href={xUrl}>X（{xHandle}）</a>までご連絡ください。
        </p>
      </Section>
    </InfoPage>
  )
}
