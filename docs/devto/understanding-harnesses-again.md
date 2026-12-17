---
title: "I Want to Properly Understand Harnesses, Again"
published: false
description: "The word harness has picked up a lot of meanings. Let's sort out what I mean and what you mean by it: internal or external, before or after the agent acts, deterministic or probabilistic."
tags: ai, agents, llm, testing
canonical_url: https://0rga.org/en/blog/understanding-harnesses-again
cover_image: https://0rga.org/images/og/en/understanding-harnesses-again.png
---

I thought I understood harnesses.

But lately, looking at what people post about harnesses on X and elsewhere, I've started wondering, "Is that a harness? Does harness mean that too?"

So I want to understand harnesses again (for my own sake).

## What a harness is

The way I understand it, a harness is whatever you set up so an AI agent works the way you want. Do this like this. Don't do that. Test what you build with this. And so on. I think of it as, quite literally, the tack you put on a horse to keep an AI agent from running wherever it likes.

But it seems people understand it in different ways. Some call controlling the agent the harness, like I do. Others say an AI agent is, by definition, a model and a harness put together.

## Internal and external harnesses

While reading up on it, I came across an article that splits an AI agent's harness into internal and external.
I want to think about it with that split here too.
Even when we use the same word, harness, we sometimes talk past each other depending on which one we mean.

| | Internal harness | External harness |
| --- | --- | --- |
| Role | Connects the model's decisions to real actions and ongoing work | Gives project-specific instructions, constraints and pass criteria |
| Examples | The model-call loop, running tools, compacting the conversation, permission checks | Instruction files, specs, tests, CI, scripts that start the dev environment |
| Main problems it deals with | How tool results go back to the model, how long tasks keep going | What to build, and what to verify before calling it done |
| Who designs it | The people who build the AI agent | The people who use the AI agent |

Laid out like this, it does look like the external harness is the main thing people using AI agents think about.

## Digging into the external harness

So what is the external harness?
When I think back on what I actually do, some of it I give before the work starts, and some of it I give after the work is done.
The same article sorted these into guidance before the agent acts and feedback after it acts.

| | Before the agent acts | After the agent acts |
| --- | --- | --- |
| What you give it | Specs, design policies, constraints, known pitfalls | Test results, errors, review comments |
| Purpose | Point the agent's behavior in the right direction before it acts | Observe the results after it acts and help it correct itself |
| Examples | AGENTS.md, specs, sample implementations, environment info at the start of the work | Type checks, tests, linting, CI, reviews |

## Digging into the external harness some more

But here another question comes up.

Static analysis done by programs and instructions given by prompts are mixed together.

The same article also split how things get processed: deterministic processing by programs, and probabilistic reasoning by the model.

So with this way of thinking, you can sort the external harness into a matrix with two axes: before or after the agent acts, and probabilistic or deterministic.

| | After the agent acts | Before the agent acts |
| --- | --- | --- |
| Deterministic | Tests, linting and type checks catch problems | Init scripts, code transformation tools and the like run fixed steps |
| Probabilistic reasoning | AI review judges whether the design holds up and matches the spec | The model reads the rules in AGENTS.md or Skills and applies them to how it implements things |

## Let's keep running the external harness

That mostly sorts it out.

This time I split harnesses into two: internal and external.

The internal harness is built into the AI agent, so you don't have to build the basic mechanics yourself from scratch.
There are still parts the user has to think about and configure, though, like permissions and sandboxing.

The external harness splits into four along those two axes, and each one has a very different purpose and approach.

That said, the deterministic parts of the external harness are all things we've been doing for a long time. They existed back when humans wrote the code, and I think AI coding has only sped them up.
Tests in particular. Write automated tests like crazy. Then tune them until you have the right number of tests at the right granularity. I think that matters a lot.

The probabilistic reasoning part is different, though.
That's the part you need to keep re-optimizing as AI models evolve.

For files like AGENTS.md, the current advice is to keep the needed instructions short. What matters is narrowing down what the model reads every time.
Not long ago, writing them in exhaustive detail was the best practice, and the evolution of AI models changed that.
The SSOT should be the code. There was never any need to put into words what the AI can learn by reading the source code and maintain it in two places.
In the end, I think you may only need to write down the unspoken assumptions that the source code and docs don't express.

## Wrapping up

Some people say to put real effort into harnesses, and some say that as AI models evolve, users won't need to think about harnesses at all.

Both are probably right.

But either way, both sides need to understand what that "harness" is.

I'm glad I sorted this out.

Here's to working together, harness.

---

**Related posts**

- [What happened when I let Codex design a data platform and had to start over 13 times](https://0rga.org/en/blog/designing-a-data-platform-with-codex)
- [How I work with AI agents when there's no source code to serve as the single source of truth](https://0rga.org/en/blog/ai-agents-without-ssot)
