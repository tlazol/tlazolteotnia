---
title: "I Still Count Totals in Document Databases on Vibes"
published: false
description: "Looking back on the huge bill I ran up counting totals in Realtime Database and Cloud Firestore, and thinking about counts and costs in document databases."
tags: database, firebase, nosql, cloudflare
canonical_url: https://0rga.org/en/blog/still-dont-know-best-way-to-count-documents-in-documentdb
cover_image: https://0rga.org/images/og/en/still-dont-know-best-way-to-count-documents-in-documentdb.png
---

I'm writing this post by hand, too. Move over, AI. I've got this.

As the title says, I still don't know the best way to get a count out of a document database.

A personal game app I used to have on the market ran on Firebase's Realtime Database. I no longer remember why I chose it. Back then there really was this mood of "Document databases are the future!" For databases it went RDB -> NoSQL DB -> PostgreSQL, and for APIs everyone was moving to GraphQL. That wave was real.

That personal app had a few million users, and I was using a document database without understanding it at all. So my thought process went:

"I want to show the total number of users? Huh? I can't get that without fetching every record. Eh, whatever. Done, shipped."

And my bill blew up spectacularly. The day I shipped that update, I went to bed, woke up to a pile of billing alert emails, and thought, "Huh? Why?"

## How I dealt with it back then

There were no AI agents in those days, so I broke into a cold sweat and dug through everything I could find. Realtime Database doesn't charge by the number of reads. It charges for the data you store and the data you download. To get the count, my code was downloading every single record. After collecting all sorts of tips from around the web, I learned that you're supposed to keep a separate node for the total and maintain the count there.

But that approach never really clicked for me. I always wondered why I had to keep it separately, and I still do. Knowing that this is just how it works is one thing. Feeling that the logic is satisfying is another.

## Then Cloud Firestore came out

Unlike Realtime Database, which is a JSON tree database, this one was a proper document database. I remember going "Oh nice!" when they added count() a while after launch.

But in the end, it still wasn't the cheapest way.

It was a lot cheaper than fetching everything from Realtime Database, but count() is billed as 1 read for every 1,000 index entries it reads. Counting the documents for 1 million users once costs 1,000 reads. With the way I was calling it, over and over, that small difference was enough to put me in the red.

In the end, I set up a separate table for the total.

For a personal app, performance matters a lot, but the most important thing is still how much you can cut your cloud bill. Unless it's a hobby app you never plan to make money from, anyone who keeps running an app at a loss is just a total masochist.

## Why it still doesn't sit right with me

A total is a value you'd naturally want to use in any app. Maybe the old memory of picking a document database without knowing better and then going "Wait, what!? It's bad at counting totals!?" left me with a bit of trauma. I will seriously never forget the roughly ¥100,000 that vanished into that bill.

These days the general mood is "just use PostgreSQL," so maybe not many people go out of their way to pick a document database. But if you're thinking about trying one, please ask the AI you have on hand what document databases are good and bad at before you commit.

## And now?

I've moved to Cloudflare, so these days I just run SELECT statements on a D1 database.

In the end, D1 also bills by rows read, so it comes down to how many rows `COUNT(*)` ends up reading. The billing is gentler than with a document database, and for queries with conditions I can tune things to some degree with the query plan and indexes, so I don't have many complaints.

## Wrapping up

I'm leaving this as a note to self about "totals," something you use all the time but that can really hurt you in the cloud era if you don't know how to handle it.

I'll end here, holding myself back from telling the AI, "Proofread this for me."

---

**Related posts**

- [Designing a data platform with an AI agent, starting from the data model](https://0rga.org/en/blog/designing-a-data-platform-with-codex)
- [Moving my personal site from React Router to TanStack Start](https://0rga.org/en/blog/react-router-to-tanstack-start)
