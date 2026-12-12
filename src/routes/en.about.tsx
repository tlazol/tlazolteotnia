import { createFileRoute } from '@tanstack/react-router'
import { InfoPage, InfoSection as Section } from '#/components/info-page'
import { infoPagePaths } from '#/lib/info-pages'
import { getInfoPageHead } from '#/lib/seo'
import { artStationUrl, authorName, siteName, xHandle, xUrl } from '#/lib/site'

export const Route = createFileRoute('/en/about')({
  head: () => getInfoPageHead('about', 'en'),
  component: EnglishAbout
})

function EnglishAbout() {
  return (
    <InfoPage page="about" locale="en">
      <Section title={`What is ${siteName}?`}>
        <p>
          {siteName} is a personal blog written by {authorName}. I’m a full-stack engineer, and
          these days I spend most of my time building apps and designing data models with tools like
          Claude Code and Codex. Here I write down what I learn by trying things myself. I also
          write about drawing, small games and other little experiments.
        </p>
        <p>
          Most posts are written in Japanese, and some have English editions. Anyone who visits can
          help edit the island on the home page.
        </p>
      </Section>

      <Section title="About me">
        <p>
          I’m {authorName}, a full-stack engineer. I have built things for the web from front end to
          back end. These days I work with AI agents not only on app development but also on data
          modeling. I also draw.
        </p>
        <ul className="pl-6">
          <li>
            <a href={xUrl}>X ({xHandle})</a>
          </li>
          <li>
            <a href={artStationUrl}>ArtStation</a>
          </li>
        </ul>
      </Section>

      <Section title="Advertising">
        <p>
          This site shows ads through Journey by Mediavine. To learn how ad-related information is
          handled, see the <a href={infoPagePaths.privacy.en}>Privacy Policy</a>.
        </p>
      </Section>

      <Section title="Disclaimer">
        <p>
          Posts reflect my own experience and research at the time of writing. I try to keep them
          accurate, but I can’t guarantee that every post is correct or up to date. This site is not
          responsible for any loss that results from using the information here.
        </p>
        <p>
          For the content of external sites linked from this site, please contact those sites
          directly.
        </p>
        <p>Unless otherwise noted, the text and images on this site are copyright {authorName}.</p>
      </Section>

      <Section title="Contact">
        <p>
          For questions or feedback, please reach me on <a href={xUrl}>X ({xHandle})</a>.
        </p>
      </Section>
    </InfoPage>
  )
}
