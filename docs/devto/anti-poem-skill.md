---
title: "AI Writes Too Much Poetry"
published: false
description: "AI keeps adding rhetorical questions and punchlines to technical writing, so I built an anti-poem skill that edits them out."
tags: ai, writing, llm, productivity
canonical_url: https://0rga.org/en/blog/anti-poem-skill
cover_image: https://0rga.org/images/og/en/anti-poem-skill.png
---

The skill is published on GitHub at [tlazol/skills](https://github.com/tlazol/skills). The original is written in Japanese, so here is the full text of `anti-poem` in English.

```markdown
---
name: anti-poem
description: Use when the user wants writing edited. Use to cut unnecessary text that AI has generated.
---
- When editing, put getting information across, as you would in a design document, ahead of making it entertaining to read.
- Do not add rhetorical questions, buildups, punchlines, or abstract statements about why something matters.
- Check whether each sentence conveys a concrete fact, a design decision, the reason for it, a condition, or something still unconfirmed.
- Delete sentences like "X plays into the decision" or "X becomes important" that don't say what is decided or how.
- If a sentence can be removed without losing information, delete it instead of rephrasing it.
- Set the pace with the order of the explanation and the paragraph breaks, and don't add sentences for effect.
```

If you only say "write concisely," sentences with no information in them sometimes survive, just shorter.
That's why it says "If a sentence can be removed without losing information, delete it instead of rephrasing it."

## What I want cut

What I'm calling **poetry** here is the rhetorical questions, buildups, punchlines, and abstract statements about meaning that get added to a technical explanation without carrying any information.

For example, the following says nothing about the design.

> This is where cache design comes in.
> How you handle the cache shapes design decisions across the entire system.

It doesn't say how the cache was designed, or what the decision was based on.
Shortening it to "Cache design affects the whole system" still doesn't tell you what you wanted to know.

If you write out the decision and the reason, it looks something like this.

> Product prices are not cached, so that price changes show up immediately.

But if that fact isn't in the original text, the editor shouldn't add it on its own.
If you can't tell what the decision was, you need to ask the writer.

By the way, when I asked GPT-6.1-Sol high "Why do you keep writing poetry?", it answered:

> Because I treat "make it easier to read" as adding a preamble, a question, or a closing line. Even when no concrete information has been added, the text looks more put together, so I mistake that for a better explanation. In this latest addition, too, the final line, "In this draft, duplicated explanations were cut along with the dramatic flourishes," was just restating the comparison right before it.

That was yet another painfully hard-to-read piece of poetry, so I ran it through anti-poem, and this is what came back:

> I put my own habit of wanting a sentence to wrap up the section first. Cutting it was the right call.

## An editing example

Here's an example I made to show what gets cut.

Before.

> Why put the work on a queue?
> The answer lies in the external API's response time.
> The external API takes several seconds to respond, so the email is sent from a queue and the screen shows that the request was received first.
> This isn't just making it asynchronous. It's a design decision that rethinks the user experience.

After.

> The external API takes several seconds to respond, so the email is sent from a queue and the screen shows that the request was received first.

What the process does and why are both still there.
Cutting the drama around it is all the explanation needs.

## How this post itself was edited

I ran the draft of this post through `anti-poem` too.

Here are some of the edits from the post generated with this prompt:

"Write a post about how I made a skill called $anti-poem. Look at two or three recent posts and match the tone."

### Merging repeated explanations

Before.

> If you only say "write concisely," sentences with no information in them sometimes survive, just shorter.
> So I spelled out what to keep and what to cut.
>
> The one I especially wanted in was "If a sentence can be removed without losing information, delete it instead of rephrasing it."
> It's no help if a pointless sentence just gets turned into a different, cooler-sounding one, so I tell it to delete them outright.

After.

> If you only say "write concisely," sentences with no information in them sometimes survive, just shorter.
> That's why it says "If a sentence can be removed without losing information, delete it instead of rephrasing it."

It keeps the instruction and the reason for it, and merges the explanations that repeat the same point.

### Cutting the follow-up after an example

Right after the queue example, there were these two sentences.

> What the process does and why are both still there.
> Cutting the drama around it is all the explanation needs.

The edit deleted both.
They say what the comparison right before them already shows, so it didn't reword them into something else either.

On the other hand, it didn't add facts that weren't in the original, and explanations that keep uncertainty, like "this may fail," were still there after the edit.
In this draft, duplicated explanations were cut along with the dramatic flourishes.

## Wrapping up

AI poetry must not be tolerated.

The cognitive load is rough enough already. Being made to read text that screams "an AI wrote this" pushes me over the edge.

This is a skill for keeping my peace of mind.

---

**Related posts**

- [What I do before asking an AI agent to write a proposal](https://0rga.org/en/blog/ai-agents-without-ssot)
- [How I rewrote an image prompt five times to recreate an old drawing](https://0rga.org/en/blog/give-the-ai-precise-instructions)
