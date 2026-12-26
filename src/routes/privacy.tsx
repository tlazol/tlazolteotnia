import { createFileRoute } from '@tanstack/react-router'
import { InfoPage, InfoSection as Section } from '#/components/info-page'
import { getInfoPageHead } from '#/lib/seo'
import { authorName, siteName, xHandle, xUrl } from '#/lib/site'

export const Route = createFileRoute('/privacy')({
  head: () => getInfoPageHead('privacy', 'ja'),
  component: PrivacyPolicy
})

function PrivacyPolicy() {
  return (
    <InfoPage page="privacy" locale="ja">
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
          ゲーム「バフ・デ・バフ！」では、まだクリアしていない面を開いたことと、戦闘の勝敗も、面の番号と一緒に収集します。難しすぎる面を見つけて直すためです。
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

      <Section title="広告について">
        <p>
          当サイトは、Mediavine, Inc. の広告配信サービス「Journey by
          Mediavine」を利用して広告を表示しています。Mediavine
          とその提携パートナーは、閲覧者の興味に応じた広告を表示するため、Cookie
          や同様の技術（ウェブビーコン、ピクセルタグなど）を使って情報を収集することがあります。
        </p>
        <p>
          収集される情報には、IP アドレス、OS
          の種類とバージョン、端末の種類、言語、ブラウザの種類、閲覧したページなどが含まれます。当サイトがこれらの情報を使って閲覧者個人を特定することはありません。
        </p>
        <p>Mediavine が収集する情報とその使い方は、次のページで確認できます。</p>
        <ul className="pl-6">
          <li>
            <a href="https://mediavine.com/privacy-policy/">Mediavine のプライバシーポリシー</a>
          </li>
          <li>
            <a href="https://www.mediavine.com/ad-partners/">Mediavine の提携パートナー一覧</a>
          </li>
        </ul>
        <p>
          興味に応じた広告を止めたい場合は、ブラウザの設定で Cookie
          を無効にするか、次のサイトからオプトアウトできます。オプトアウトしても広告は表示されますが、興味に基づかない広告になります。
        </p>
        <ul className="pl-6">
          <li>
            <a href="https://optout.aboutads.info/">Digital Advertising Alliance</a>
          </li>
          <li>
            <a href="https://optout.networkadvertising.org/">Network Advertising Initiative</a>
          </li>
          <li>
            <a href="https://www.allaboutcookies.org/">Cookie の管理方法（All About Cookies）</a>
          </li>
        </ul>
        <p>
          このページには、Mediavine の広告スクリプトが英語の定型文を自動で追加することがあります。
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
          アドレスなどが送られます。広告を表示するときは、Mediavine
          とその提携パートナーのサーバーにも同じように情報が送られます。当サイトは Cloudflare
          上で動いており、配信と保護のために Cloudflare がアクセスの情報を処理します。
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
    </InfoPage>
  )
}
