---
title: "I Moved My Site from Vercel to Cloudflare"
published: false
description: "Notes on moving 0rga.org from Vercel to Cloudflare: why I moved, the Workers setup I worked out with AI, switching OG images to static generation, and a design refresh, all written by hand."
tags: cloudflare, vercel, webdev, react
canonical_url: https://0rga.org/en/blog/migration-to-cloudflare
cover_image: https://0rga.org/images/og/en/migration-to-cloudflare.png
---

I moved this site from Vercel to Cloudflare. These are my notes on it.

By the way, I'm writing this one by hand. Lately I've had AI write so much for me that I can feel my own ability to put things into words wasting away, so this is rehab.

I was spending down my own intellectual savings to use AI. Serves me right.

## Why I moved

The biggest reason is that, watching where things have been heading lately, I felt I was going to be in trouble if I didn't start using Cloudflare soon. But it's also simply that the site isn't Next.js anymore. It's built with React Router, so I didn't need to be on Vercel.

I also wanted to keep running costs down. I went from Vercel plus Squarespace to just Cloudflare. That saves me about ¥2,000 a month, which makes me happy.

## How I moved

With AI coding, all it took was saying "I want to move from Vercel to Cloudflare" and working out a quick plan.

This site turns Markdown files straight into article pages. Some of the ways I read files on Vercel didn't work on Cloudflare.

But the AI handled it without a problem. That's my AI. It was a combined effort from Codex and Claude. Totally unrelated, but in Japanese, Claude and Cloudflare both start with the same "kuraudo" sound, and they're spelled differently, so I keep making typos. Seriously.

To be more specific:

- Removed the Vercel preset, @vercel/react-router, @vercel/og, and the Docker-related files.
- Added wrangler.jsonc and workers/app.ts.
- Brought in the Cloudflare Vite plugin and changed the setup to deploy to the 0rga.org custom domain.
- Moved SSR off Node's stream and crypto APIs to renderToReadableStream and the Web Crypto API.
- Updated React Router from 7.15 to 8.1, and updated the setup to assume Node.js 22.22 or later, TypeScript 6, and the Vite 8.1 line.
- Switched reading blog posts from Node's file system to import.meta.glob, so the Markdown can be included in the Worker bundle.

That's about it.

## Changing how OG images are made

I used to use the @vercel/og module to make each article page's OG image dynamically. Then I thought, "Does this even need to be dynamic?" So I wrote a script that generates the OG images and set it to run on git push.

I was told that generating them dynamically would also eat up more CPU time on Cloudflare Workers. For a personal site this size, static is plenty.

## A design change while I was at it

As a former web designer, I can't help wanting to change my site's design every so often.

So this time I made it look like a timeline. It's a familiar design, so there's the UI benefit of nobody getting lost, and there's also the joy of "Ha, I pulled off an homage."

The neon colors are simply my taste. Neon colors are great, right?

## Wrapping up

Writing all of this myself, I could really feel how terrible I've gotten at writing things for other people to read.

I code with AI every day at work and give the AI tons of instructions in plan mode, so I thought maybe my ability to put things into words had actually gotten stronger. But maybe the AI was just doing a good job of drawing the words out of me.

I'll end here, holding myself back from telling the AI, "Proofread this for me."

---

**Related posts**

- [Moving my personal site from React Router to TanStack Start](https://0rga.org/en/blog/react-router-to-tanstack-start)
- [What a huge Firebase bill taught me about counting documents](https://0rga.org/en/blog/still-dont-know-best-way-to-count-documents-in-documentdb)
