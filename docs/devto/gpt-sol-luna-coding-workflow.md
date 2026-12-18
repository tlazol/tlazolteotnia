---
title: "Design with GPT-6.1 Sol, Then Let GPT-6 Luna Run the Dev Loop"
published: false
description: "Keeping an eye on usage limits, I use GPT-6.1 Sol high for research and writing spec.md, and GPT-6 Luna xhigh / max to run the dev loop. Here's why I split specs small and have Sol write the prompt for Luna, too."
tags: ai, openai, productivity, programming
canonical_url: https://0rga.org/en/blog/gpt-sol-luna-coding-workflow
cover_image: https://0rga.org/images/og/en/gpt-sol-luna-coding-workflow.png
---

When you use AI agents on your own dime, usage limits are always on your mind.

So I wrote down how I personally split work between GPT models.

## How I split work between Sol high and Luna xhigh / max

| Setting | Work I hand it | Examples |
| --- | --- | --- |
| GPT-6.1 Sol high | Research, design | Building a spec.md together for what I want, on the assumption that Luna will do the work / Or when my own cognitive load has maxed out and I just want to throw it a rough instruction and have it finish the job |
| GPT-6 Luna xhigh | Implementation | Running the dev loop from the spec.md I made with Sol |
| GPT-6 Luna max | Harder implementation | Running the dev loop from the spec.md I made with Sol |

When it comes to nailing down a spec, it's only human to want to do it with a high-end model.

So I build the spec together with Sol.

Say there's one big spec. I break it down into several smaller specs, each a size Luna can comfortably chew on.

Even if you write one huge spec, getting it implemented properly is too much of a gamble, even with Astra. The best approach is still to cut the work into small pieces and eat them a little at a time.

## Sol writes the prompt for Luna, too

Once spec.md is done, just telling Luna "read spec.md and implement it" feels like a waste, and like expecting too much of Luna.

Instead, I first tell Sol, "Write a prompt that runs a loop to build this according to spec.md," and it comes up with a prompt that covers things like:

- Research and implementation
- Instructions for the verify-and-fix loop
- How to approach fixes
- When it's done, and when to stop

Luna can keep going for a long time, so you might as well have it run a dev loop.

Of course, it depends on the size of the spec. If I already know it's a quick build, I'm better off just running it in Sol from the start.

## Running Luna

After that, I hand Luna the prompt I worked out with Sol, and that's it.

If you're using an IDE like Orca, you can watch subagents spin up and loops run, so grab a coffee and enjoy the view.

## Running several Lunas at once

Once you get used to it, you'll be running several dev-loop prompts at once, and your days will turn into replying whenever an AI agent says something, then replying again, then again.

Go ahead and push the limits of your cognitive debt.

When you get tired, take a coffee break and watch the AI agents work.

### References

1. <a id="reference-1"></a>[The official announcement of GPT-6 Sol and Luna](https://openai.com/index/introducing-gpt-6-sol-and-luna/)
2. <a id="reference-2"></a>[The official announcement of GPT-6.1 Sol](https://openai.com/index/introducing-gpt-6-1-sol/)

---

**Related posts**

- [How I give AI agents enough context when there's no single source of truth](https://0rga.org/en/blog/ai-agents-without-ssot)
- [Where specs, tests, and loops fit in an AI agent's harness](https://0rga.org/en/blog/understanding-harnesses-again)
