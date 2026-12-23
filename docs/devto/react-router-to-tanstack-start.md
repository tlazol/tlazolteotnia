---
title: "I Moved My Site from React Router to TanStack Start"
published: false
description: "I moved my personal site, built with React Router, to TanStack Start. A record of how typed routing, Server Functions, and the connection to Cloudflare Workers changed."
tags: react, tanstack, cloudflare, typescript
canonical_url: https://0rga.org/en/blog/react-router-to-tanstack-start
cover_image: https://0rga.org/images/og/en/react-router-to-tanstack-start.png
---

Hi. TanStack Start is nice.

I only moved this site from SvelteKit to React Router in May 2026, and now I've moved it again, to TanStack Start.
I can't sit still.

It's not that I had any big complaints about React Router.
It does SSR, it has loaders, and it ran fine on Cloudflare Workers.
Everything I needed for a blog was already there.

Even so, I wanted to try TanStack Start.
With anything new, you don't know what's good about it for you until you actually use it.
And if I was going to try it, it made more sense to migrate a real site, with D1, cookies, RSS, OG images, and a CSP, than a sample app.

So I did.

## TL;DR

The look and the public URLs have barely changed.

Under the hood, URLs, search params, data fetching, and the Cloudflare Workers runtime are now tied together by TanStack Start's types.

The best part wasn't that switching frameworks suddenly made things faster.
It was that I could clearly separate, in the code itself, which code runs in the browser and which runs only on the server.

## Defining routes as files

In the React Router version, all the public URLs lived together in `app/routes.ts`.

```ts
// app/routes.ts
import { index, route } from '@react-router/dev/routes'

export default [
  index('routes/home.tsx'),
  route('api/reactions/:slug', 'routes/api.reactions.$slug.ts'),
  route('rss.xml', 'routes/rss.xml.ts'),
  route('atom.xml', 'routes/atom.xml.ts'),
  route('blog', 'routes/blog.tsx'),
  route('blog/:slug', 'routes/blog.$slug.tsx')
]
```

There weren't many routes, so this setup never really bothered me.
Being able to see the whole list in one place is easy to follow, too.

In the TanStack Start version, each file declares its own URL.

```tsx
// src/routes/blog.$slug.tsx
export const Route = createFileRoute('/blog/$slug')({
  loader: async ({ params }) => {
    return requireRouteData(
      await getPostData({ data: { slug: params.slug } })
    )
  },
  head: ({ loaderData }) => ({
    meta: getPostMeta(loaderData?.post)
  }),
  component: BlogPost
})
```

`routeTree.gen.ts` is generated from the files and becomes the type for the whole route tree.
The `slug` for an article page goes through that same route definition, from the link all the way to the `loader`.

The way I write links changed too.

```tsx
<Link
  to="/blog/$slug"
  params={{ slug: post.slug }}
>
  {post.title}
</Link>
```

Before, I was building a string like `` `/blog/${post.slug}` ``.
With the new style, if I forget to pass a param that `to` needs, TypeScript stops me.

If a typo produces a URL that doesn't exist, you won't notice until you click it in the browser.
Moving that check to the moment I write the code is a small thing, but it helps.

## Typing search params, too

On the home page, I filter articles with a search param like `?topic=JavaScript`.

In the React Router version, I pulled the value out of `useSearchParams()`.
It's a `URLSearchParams`, so naturally what you get back is a string or `null`.

In the TanStack Start version, the route validates the search params.

```tsx
// src/routes/index.tsx
export const Route = createFileRoute('/')({
  validateSearch: (
    search: Record<string, unknown>
  ): { topic?: string } => ({
    topic:
      typeof search.topic === 'string' && search.topic
        ? search.topic
        : undefined
  }),
  loader: () => getHomeData(),
  component: Home
})
```

The component receives the already-validated value.

```tsx
const { topic: selectedTag = '' } = useSearch({ from: '/' })
```

When navigating, I don't assemble the URL by hand either.

```tsx
navigate({
  to: '/',
  search: { topic: tag.name }
})
```

Not just the path but the search params are part of the route's type.
I like the feeling that a URL is handled as an application data structure rather than a string.

## Separating loaders from server work

What I thought about most in this migration was what goes inside the `loader`.

Unless you do something about it, TanStack Start code may run on both the server and the client.
A route's `loader` isn't server-only either. On client-side navigation, it runs in the browser.

That means I can't call code that touches D1 or secrets directly from a `loader`.
Anything that must only ever run on the server goes inside `createServerFn`.

```ts
// src/lib/blog.functions.ts
export const getPostData = createServerFn({ method: 'GET' })
  .validator(validateSlug)
  .handler(async ({ context, data }) => {
    const result = await loadPostData(
      context,
      getRequest(),
      data.slug
    )

    applyPrivateHeaders(result?.cookie)

    if (!result) return null

    return {
      post: result.post,
      posts: result.posts,
      reactions: result.reactions
    }
  })
```

The article's `slug` is checked by the `validator`, and reading the Markdown and querying D1 live in separate `.server.ts` files.
From the browser you can call it like an ordinary TypeScript function, but the actual work runs on Cloudflare Workers.

At first I thought, "All I'm doing is calling a function from the `loader`, and now there's an extra layer?"
But with the code that touches D1 separated from the code that hands data to the screen, it actually got easier to follow.

Just from the function names, I can also tell where a round trip to the server happens.

## Cutting waste from the article modal

When you click an article on the home page normally, a modal opens without changing the URL.
If you open it in a new tab or press "Open article page", you go to a standalone page at `/blog/:slug`.

I didn't change this behavior in the migration.

In the React Router version, the modal fetched its article by calling the article page's `loader` through `useFetcher()`.

```tsx
postFetcher.load(`/blog/${post.slug}`)
```

The article page's `loader` returns the body, the reactions, and summaries of every article for the sidebar.
The modal doesn't need those summaries, but because it reused the same `loader`, it fetched them anyway.

In the TanStack Start version, I made a Server Function just for the modal.

```ts
export const getModalPostData = createServerFn({ method: 'GET' })
  .validator(validateSlug)
  .handler(async ({ context, data }) => {
    const result = await loadPostData(
      context,
      getRequest(),
      data.slug,
      false
    )

    if (!result) return null

    return {
      post: result.post,
      reactions: result.reactions
    }
  })
```

Now I can return only the data the screen needs, without dragging the article page's needs into the modal.

That said, the modal still reloads the reactions API separately.
The Server Function's result already includes the reactions, so there's still room to tidy up the requests a bit more.

Rebuilding something makes you notice small waste like this.

## Turning Cloudflare Workers dependencies into a plain object

This site's reactions feature uses Cloudflare D1, the Cache API, a secret for cookies, and `waitUntil`.

In the React Router version, I registered these with a `RouterContextProvider` and pulled them out with context tokens.

```ts
context.get(dbContext)
context.get(reactionCountsCacheContext)
context.get(reactionSecretContext)
context.get(waitUntilContext)
```

In the TanStack Start version, I put the values I need into a single typed object.

```ts
// src/lib/cloudflare-context.ts
export type RuntimeDependencies = {
  db: D1Database
  reactionCountsCache: Cache | null
  reactionCookieSecret: string
  waitUntil: ExecutionContext['waitUntil'] | null
}
```

The code that uses them just reads properties.

```ts
const db = context.db
const cache = context.reactionCountsCache
```

You don't need to know about special context tokens. The type alone tells you what the dependencies are.
In tests, I just build an object with the same shape as `RuntimeDependencies`, with no need to assemble a framework-specific Provider.

I'm also happy that a lot of the type casts in my test code went away.

## Putting the API and RSS in file routes too

Not just the screens, but the reactions API, RSS, and Atom are now TanStack Start file routes too.

```tsx
// src/routes/api.reactions.$slug.ts
export const Route = createFileRoute('/api/reactions/$slug')({
  server: {
    handlers: {
      GET: ({ context, params, request }) =>
        handleGetReactions(context, request, params.slug),
      POST: ({ context, params, request }) =>
        handlePostReaction(context, request, params.slug)
    }
  }
})
```

RSS is even shorter.

```tsx
// src/routes/rss[.]xml.ts
export const Route = createFileRoute('/rss.xml')({
  server: {
    handlers: {
      GET: () => createBlogFeedResponse('rss')
    }
  }
})
```

The split ended up like this: places that need a raw HTTP response are Server Routes, and places I want to call with types from a React screen are Server Functions.
Both call the same server code underneath, so the API and the screens don't duplicate the D1 logic.

## Keeping SSR and security headers

The scary part of a framework migration isn't adding new features. It's quietly breaking things that used to work.

On this site, I had to keep SSR for article pages, `title`, `description`, OGP, RSS, Atom, D1 reactions, and the cookie for anonymous visitors.
HTML responses also carry a CSP nonce that's different for every request.

In the TanStack Start version, the Cloudflare Workers entry point creates the nonce, passes it to the router's SSR setup, and then adds the security headers to the HTML response.

```ts
// src/server.ts
const nonce = createCspNonce()

const response = await startHandler(request, {
  context: {
    db: env.DB,
    reactionCountsCache: await caches.open('reaction-counts'),
    reactionCookieSecret: env.REACTION_COOKIE_SECRET,
    waitUntil: ctx.waitUntil.bind(ctx),
    nonce
  }
})
```

With Playwright and by checking HTTP responses, I confirmed the following:

- The home page returns SSR HTML that includes the article list
- A direct link to an article returns the body and that article's own meta tags
- `/blog` redirects to `/` with a 301
- An article that doesn't exist returns 404
- Clicking an article opens the modal without changing the URL
- HTML responses carry the CSP nonce and the existing security headers
- RSS and Atom are available at the same URLs as before

None of this became possible because of TanStack Start.
It all worked in the React Router version too.

What matters is that I swapped everything over to TanStack Start's routes, Server Functions, and the Cloudflare Workers `handler` while keeping the same behavior.

## Preloading where you're headed

I set the router to start preloading the destination as soon as you reach for a link.

```ts
// src/router.tsx
const router = createRouter({
  routeTree,
  scrollRestoration: true,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0
})
```

Since it can start loading the code and data it needs the moment you hover or focus, the wait when opening an article page can be shorter.
When you go back, the router also restores your scroll position.

That said, I didn't measure page speed before and after the migration.
Writing "my site got faster just by switching to TanStack Start" would be overstating it.

What I can confirm is that the modal no longer gets the unneeded data for every article.
I also turned on the router's preloading.
That's as far as I can honestly say right now.

## What I removed

Along with the migration, I took out a Lean learning page I'd put up as an experiment, at least for now.

So this change isn't a perfect one-to-one swap of frameworks.
I moved over the features the site currently has public, like the blog, reactions, and feeds, and left behind the learning page I wasn't using.

It's a personal site, so I put keeping the part I actually touch small ahead of keeping everything.
I did something similar in the earlier move from SvelteKit to React Router.

Apparently every time I migrate frameworks, I clean up the site a little.

## Wrapping up

Switching from React Router to TanStack Start didn't suddenly make the site look fancier.
To anyone visiting, probably nothing has changed.

When I'm the one touching the code, though, it's quite different.

URLs that don't exist get caught by the type checker.
Search params are part of the route's type.
The code that handles D1 and secrets sits on the other side of a Server Function.
The Cloudflare Workers dependencies can be tested as an ordinary typed object.

This way of dividing things up suits this site.

There's a chance I'll have moved to yet another framework a few months from now.
If so, I'll probably be saying again, "You don't know until you actually try it."

## About this post

In my previous post, I ended by holding myself back from telling the AI "proofread this for me."

This time, I had Codex write it from the start.
Human resolutions usually last about three days.

---

**Related posts**

- [Designing a data platform with an AI agent, starting from the data model](https://0rga.org/en/blog/designing-a-data-platform-with-codex)
- [Designing with GPT-6.1 Sol and letting GPT-6 Luna run the dev loop](https://0rga.org/en/blog/gpt-sol-luna-coding-workflow)
