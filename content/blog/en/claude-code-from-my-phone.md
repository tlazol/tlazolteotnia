---
title: "Throw Your PC Out the Window. Then We Can Talk About No-Review Development"
date: "2026-12-13"
description: "I thought I'd stopped looking at code, but asking Claude Code to merge from my phone showed me what I'd still been checking every time I pushed from my PC."
tags: ["Claude Code", "Indie development", "Harness"]
draft: false
---

I thought I'd gotten pretty used to building my side projects without reviewing, without even looking. Turns out I was nowhere close. I was a total beginner at no-code-review development.

The other day I made my debut using Claude Code from the phone app.

Until then, one way or another, I'd always been doing it on my PC. I'd say "no review, no looking," but when I pushed with lazygit, I'd sneak a quick glance at the code.

On a phone, it's different. You just can't look. There's no way to follow what changes were made. You give instructions in a chat from your phone, and Claude Code, hooked up to Git, goes off and builds it on its own.

Once it's pushed to the main branch, it deploys to Cloudflare by itself, so all I do is trust Claude Code and say, "Go ahead and merge it into main."

Honestly, my heart was pounding the first time.

After all, Claude Code can look at the dev server with `npm run dev`, but I can't see a thing. Every now and then it hands me a screenshot, but to be honest, it's tiny and I can't really tell what's going on.

That's when it hit me: this is exactly where an external harness comes in.

Humans should just stay out of it as much as possible. Out of development, I mean.

Send instructions from your phone, go play a game or do whatever else in the meantime, and when a notification comes in, reply a little or just say "LGTM."

Which is exactly why I needed to have the harness, CI/CD and all that properly set up, so that going truly no-look would actually be fine.

It took ditching my PC for my side projects for that to really sink in.

Flip it around, and maybe you don't need a PC for development anymore. A phone is plenty.

What an exciting world.

Hooray!
