import { createFileRoute } from '@tanstack/react-router'
import { InfoPage, InfoSection as Section } from '#/components/info-page'
import { getInfoPageHead } from '#/lib/seo'
import { authorName, siteName, xHandle, xUrl } from '#/lib/site'

export const Route = createFileRoute('/en/privacy')({
  head: () => getInfoPageHead('privacy', 'en'),
  component: EnglishPrivacyPolicy
})

function EnglishPrivacyPolicy() {
  return (
    <InfoPage page="privacy" locale="en">
      <p>
        {siteName} (“this site”) is a personal blog run by {authorName}. This page explains what
        information this site handles and how it is used.
      </p>

      <Section title="Analytics (Google Analytics)">
        <p>
          This site uses Google Analytics, a web analytics service from Google LLC. Google Analytics
          uses cookies and similar technologies to collect information such as the pages you view,
          how long you stay, your approximate region, and your browser and device type. It does not
          collect information that identifies you by name or email address.
        </p>
        <p>
          In the game “バフ・デ・バフ！”, it also records, along with the stage number, when you
          open a stage you have not cleared yet and whether you win or lose there. This helps me
          find and fix stages that are too hard.
        </p>
        <p>
          I use this information to understand which posts are read and how visitors use the site,
          so I can improve it. Google handles the information under its own privacy policy.
        </p>
        <ul className="pl-6">
          <li>
            <a href="https://policies.google.com/technologies/partner-sites">
              How Google uses information from sites or apps that use its services
            </a>
          </li>
          <li>
            <a href="https://policies.google.com/privacy">Google Privacy Policy</a>
          </li>
        </ul>
        <p>
          You can stop this collection by turning off cookies in your browser or by installing the{' '}
          <a href="https://tools.google.com/dlpage/gaoptout">
            Google Analytics Opt-out Browser Add-on
          </a>
          .
        </p>
      </Section>

      <Section title="Advertising">
        <p>
          This site shows ads through Journey by Mediavine, an ad service from Mediavine, Inc. To
          show ads based on your interests, Mediavine and its partners may collect information using
          cookies and similar technologies such as web beacons and pixel tags.
        </p>
        <p>
          This information can include your IP address, operating system type and version, device
          type, language, browser type, and the pages you visit. This site does not use it to
          identify you personally.
        </p>
        <p>You can read how Mediavine collects and uses information here:</p>
        <ul className="pl-6">
          <li>
            <a href="https://mediavine.com/privacy-policy/">Mediavine Privacy Policy</a>
          </li>
          <li>
            <a href="https://www.mediavine.com/ad-partners/">Mediavine ad partners</a>
          </li>
        </ul>
        <p>
          To opt out of interest-based ads, turn off cookies in your browser or use one of these
          opt-out pages. You will still see ads, but they will not be based on your interests.
        </p>
        <ul className="pl-6">
          <li>
            <a href="https://optout.aboutads.info/">Digital Advertising Alliance</a>
          </li>
          <li>
            <a href="https://optout.networkadvertising.org/">Network Advertising Initiative</a>
          </li>
          <li>
            <a href="https://www.allaboutcookies.org/">Managing cookies (All About Cookies)</a>
          </li>
        </ul>
        <p>
          Mediavine’s ad script may add its standard privacy language to this page automatically.
        </p>
      </Section>

      <Section title="The shared island">
        <p>
          To let visitors edit the island on the home page, this site issues a signed cookie that
          holds a random ID (<code>__Host-island_visitor</code>, valid for 30 days). The ID is used
          only to track each visitor’s remaining edits and is not linked to any other information.
          Only the latest island and the current edit counts are stored. No edit history is kept.
        </p>
        <p>
          To check for too many requests to the island, your IP address is used briefly. Cloudflare
          performs this check, and this site does not store IP addresses.
        </p>
      </Section>

      <Section title="Third-party services">
        <p>
          This site loads fonts from Google Fonts. Videos embedded in posts use YouTube’s
          privacy-enhanced mode (<code>youtube-nocookie.com</code>). When these load, your browser
          sends information such as your IP address to each service. When ads are shown, your
          browser also sends such information to Mediavine and its partners. This site runs on
          Cloudflare, which processes access information to deliver and protect the site.
        </p>
      </Section>

      <Section title="Changes to this policy">
        <p>
          I may update this policy when needed. When I do, I will update this page and the date at
          the top.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          For questions about this policy, please contact me on <a href={xUrl}>X ({xHandle})</a>.
        </p>
      </Section>
    </InfoPage>
  )
}
