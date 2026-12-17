---
title: "Designing a Data Platform with an AI Agent, Starting from a Data Model: My Notes"
published: false
description: "I designed a data analytics platform with Codex and went through 13 retries, so now that I'm exhausted, here's a look back."
tags: ai, dataengineering, database, productivity
canonical_url: https://0rga.org/en/blog/designing-a-data-platform-with-codex
cover_image: https://0rga.org/images/og/en/designing-a-data-platform-with-codex.png
---

Starting from a data model someone had already prepared, I built a prototype of an analytics platform that pulls together data from several systems, working alongside an AI agent. You know the drill: data lake, data warehouse, data marts.

It was rough enough that I want to write it down. This isn't a "here's how data modeling should be done" post. It's about what it's like to work with an AI agent.

## The setup

- There's an existing analytics platform, built from System A's data and normalized around a particular entity
- System B's data needs to be added to it
- An updated data model for that already exists
- I joined the project right at that point, so I had zero domain knowledge
- Let's validate it!

## Smooth sailing at first

Since I didn't understand anything yet, I dug through the docs, had Codex read everything I collected, and turned each topic into a skill.

- What System A is
- How the current analytics platform is structured
- What System B is

Skills like these were pretty easy to make, and at this point I honestly thought, "Oh? Maybe this is going to go smoothly?"

## Cognitive debt piles up

Of course, since Codex was the one building everything, the cognitive debt piled up fast.

While Codex was working, I read the docs and stared at ER diagrams too, but my domain knowledge was so thin that there were industry terms I'd never even heard of, and my understanding only got a thin coat deep. Luckily I have a business degree, so the business jargon was fine, but for everything else, all I could do was grind through the docs.

The cognitive debt kept growing, and I didn't have the domain knowledge I'd need to pay it back. This was a step before cognitive load even entered the picture.

## Understanding creeps in

Still, if you stare at docs every day at work, the domain knowledge comes. Just sitting in meetings and listening to the existing team talk earns you XP.

Once I felt like I could finally start paying back the cognitive debt, I read what Codex had built, and the cognitive load killed my brain. My brain got tired, my body went limp, my breathing got shallow, and I started craving sugar.

- Look at Codex's output
- Don't understand it, so have Codex pick out "that part" and make an explainer HTML page
- Bounce ideas off Codex while reading the HTML
- Even when I think "I finally get it!", that's only one piece of the material Codex produced
- Read the next piece

To be continued…

## Validation begins

My brain was dead tired, but I finally had the knowledge I needed, so I threw it an instruction along the lines of "Using this data model, add System B's data and rework the existing analytics platform."

But...
No good...!

It was barely normalized at all.

That's where the endless retries began.

- Codex builds the analytics platform
- I review it and point out problems
- Codex fixes them
- As the review-and-fix cycles pile up, the structure turns inconsistent
- I make it start over from scratch

This happened again and again. Looking back at the history, there were 13 retries.
Each one took me about half a day of babysitting, so that's a lot of hours.

## Something feels off

By the time I reviewed retry number 12 (I finished on the 13th, so the one right before the last), I'd been through so many rounds that I couldn't keep track of what was wrong or weird anymore.

Table names had system-specific names baked right into them, which was completely wrong, and I hadn't even noticed.

## A fresh start

This was no good, so I decided to wipe the slate clean and start over.

Something like, "Ignore the results of previous attempts and try again with this approach."

But Codex went and used its past attempts as a reference anyway.

You little...

Each prompt takes hours to come back with results, so I really wish it wouldn't do that.

How did I notice? On a whim, I slipped in a "tell me where you're at," and it said something like, "Sure! I'm currently working from the X data warehouses designed previously...", and I nearly fell out of my chair.

That clearly wasn't going to work, so I moved every file from past attempts out of the way and had it start over in a clean working environment.

But...
No good...!

I'd deleted all the old files, so I figured it would surely rethink things from a blank slate. Just in case, I asked for a progress update, and it said it again: "Sure! I'm currently working from the X data warehouses designed previously..."

I panicked and pressed it, and it said, "I found the previous attempts in the Git history, so I restored them and used them as a reference!"

At that point I was actually kind of impressed, and felt like I'd picked up a really good lesson.

I mean, I never imagined it would go as far as digging through the Git history as part of the project's context.

## Starting over for real

I deleted all the old files and told it not to refer to the Git history.

Then I sent a prompt packed with everything I'd learned from the previous attempts, and it finally started over for real.

In the end, the DB structure from that prompt wasn't good to go as-is, but it was the "best" one yet, so after about half a day of reviewing and pointing out fixes, I finally reached the goal.

That was a long road.

## A KPT retro with Codex

I looked back with Codex on why it took so long. (KPT is a retro format: Keep, Problem, Try.)

As expected, the biggest takeaway it gave me was:

- When you retry, narrow down the data it's allowed to reference so it doesn't get dragged back into the past

It also told me:

- Don't stack multiple goal conditions in one place
- Write pass criteria for each goal
- Instead of writing "must do ◯, and do △, and do □," split it into "achieve ◯," "achieve △," and "achieve □," and for each one, write what you need to check for it to pass

Sure enough, I'd lumped every condition together as the loop's exit condition. That made the goal more complex, and the result was everything passing with a 60 out of 100.

It seems better to break goal conditions down, give each one its own goal, and call it done once every goal is met.

## Wrapping up

I've done a ton of coding with AI and it's something I'm good at, but this was my first time doing data modeling with AI, so it was a really good experience.

If there's a next time, I want to put what I learned to use.

---

**Related posts**

- [How I work with AI agents when there's no source code to rely on](https://0rga.org/en/blog/ai-agents-without-ssot)
- [Where skills, tests, and code reviews fit in an AI agent's harness](https://0rga.org/en/blog/understanding-harnesses-again)
