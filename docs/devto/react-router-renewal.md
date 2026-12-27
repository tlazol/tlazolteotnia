---
title: "I Moved My Site from SvelteKit to React Router"
published: false
description: "A record of rebuilding 0rga.org, which I'd built with SvelteKit, using React Router v7. I dropped Contentful, moved posts into Markdown files rendered as React elements with marked, improved the code blocks, and redid the UI."
tags: react, svelte, webdev, javascript
canonical_url: https://0rga.org/en/blog/react-router-renewal
cover_image: https://0rga.org/images/og/en/react-router-renewal.png
---

Hi. React Router is nice.

I'd been building this site with SvelteKit for a while, but this time I rebuilt it with React Router. It wasn't so much that I had big complaints about SvelteKit. Mostly, I wanted to reorganize the site into a setup that's easy for me to work on now.

The old site used SvelteKit routes and Contentful to show the blog. The post list came from Contentful, and each post page converted Markdown to HTML and displayed it. There was also a gallery, a page introducing my games, ad tags, GTM, and more. For a personal site, it had gotten a bit crowded.

With this rebuild, I made all of that smaller for now.

## Going with React Router

I'm using React Router v7. The routes are very simple. For now there are only two: the home page and the blog post page.

```ts
// app/routes.ts
import { type RouteConfig, index, route } from '@react-router/dev/routes'

export default [
  index('routes/home.tsx'),
  route('blog/:slug', 'routes/blog.$slug.tsx')
] satisfies RouteConfig
```

The home page shows the list of posts, and `/blog/:slug` shows each post. It felt good that by leaning on React Router's `loader` and `meta`, I could keep data fetching and meta information together inside the route module.

SSR is turned on.

```ts
// react-router.config.ts
import type { Config } from '@react-router/dev/config'

export default {
  ssr: true
} satisfies Config
```

It's a personal site, so an SPA alone would work. But I want post titles and descriptions to come back properly as HTML, so I kept SSR.

## Dropping Contentful for Markdown

I used to keep posts in Contentful, but this time I switched to Markdown files in `content/blog`.

```md
---
title: "Post title"
date: "2026-05-15"
description: "Short description"
tags: ["React", "Diary"]
draft: false
---
```

For post data, I read the frontmatter with `gray-matter` and split it into the body and the meta information. The home page drops the body and returns only a summary, and the post page just reads the post whose slug matches.

With this setup, I no longer have to go to an outside service to write a post. Adding a Markdown file to the repository makes a post, so the site's code and its posts are managed in the same place.

Contentful was convenient, but it was a bit too big for this site as it is now.

## Rendering Markdown with React

For the post body, I lex it with `marked` and build React elements from the tokens.

The old implementation converted Markdown to HTML and displayed it with `{@html ...}`. Now the React side renders paragraphs, headings, lists, tables, code blocks, images, links, and so on, each on its own.

Links and images are only output after their URLs are checked.

```ts
function isSafeUrl(url: string) {
  try {
    const parsedUrl = new URL(url, 'https://0rga.org')

    return ['http:', 'https:', 'mailto:', 'tel:'].includes(parsedUrl.protocol)
  } catch {
    return false
  }
}
```

It's Markdown on a personal site, so there's no need for anything elaborate. Still, it's easier to follow than pouring HTML straight into the page.

## Doing code blocks properly

I often write code on this blog, so I put a little work into code blocks.

For syntax highlighting I use `prism-react-renderer` and `prismjs`. Along with adding languages like `json` and `bash`, I made it possible to split an info string like `ts:app/routes.ts` into the language and a file name label.

On the Markdown side, you write it as usual.

~~~md
```ts:app/routes.ts
export default [
  index('routes/home.tsx'),
  route('blog/:slug', 'routes/blog.$slug.tsx')
]
```
~~~

On the display side, it becomes a code block with a label. Since I can attach the file name while writing a post, it's also easier to follow when I read it again later.

## Making the home page about the blog

I changed the home page from the old "entrance to the site" feel to a layout centered on the list of blog posts.

A big hero shows `Tlazolteotnia`, with the list of posts below it. When there are enough tags, a tag filter shows up too.

For the tag filter, the server counts tags from the post list, and the client just narrows things down with state. I didn't add search or pagination. With the number of posts I have now, this is enough.

## Redoing the look

For the design, I mixed in a bit of the feel of a terminal or the screen of an old piece of network equipment.

The background is dark and the text leans green, with blue, red, pink, and yellow as accents. Compared to before, I brought the noise and quirks of a personal site more to the front.

The font is IBM Plex Mono. This site is a mix of code, diary entries, and notes on things I've made, so I thought leaning toward monospace suited its mood.

I'm using Tailwind CSS v4, but no component library. Shared classes are tucked away in `app/lib/styles.ts`, and each page combines only what it needs.

## What I cut

With this rebuild, I focused on cutting things rather than adding features.

- Stopped using Contentful
- Removed the ad components
- Removed GTM
- Took out the gallery and the game pages for now
- Moved post data into local Markdown

I could have ported everything, but I put making the site easy for me to update now first. For a personal site, it matters a lot that the setup makes you want to keep updating it.

## Wrapping up

This isn't a story about the site suddenly becoming amazing because I switched from SvelteKit to React Router.

But the code, the posts, the look, and the unit of deployment are now a size that's easy for me to handle. To write a post, I just add Markdown. There are few routes. I can follow the rendering myself. For this site as it is now, this feels about right.

In a few years I may be rebuilding it with yet another framework, but I think that's part of the fun of a personal site too.

## About this post

The body of this post was written by GPT-5.

---

**Related posts**

- [Moving the same site on from React Router to TanStack Start](https://0rga.org/en/blog/react-router-to-tanstack-start)
- [Moving the site's hosting from Vercel to Cloudflare](https://0rga.org/en/blog/migration-to-cloudflare)
