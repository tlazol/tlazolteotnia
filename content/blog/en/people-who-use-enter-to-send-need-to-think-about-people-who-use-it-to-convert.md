---
title: "Building a Chat UI? Enter-to-Send People, Please Think About Us Enter-to-Convert People"
date: "2026-12-11"
description: "A quick rant about chat UIs that send on Enter, and how they trip up people who press Enter to confirm IME text conversion."
tags: ["UI", "IME", "i18n"]
draft: false
---

Just a quick rant.

Many chat UIs built by people from Enter-to-send cultures hide a trap for people from Enter-to-convert cultures.

If you write Japanese, you type with an IME (input method editor). You type the reading, the IME suggests the characters you mean, and you press Enter to confirm the conversion.

Most IME users have hit Enter at some point and sent a half-written chat message by accident.
The reason is simple.
To the people who built that UI, pressing Enter means "send."
It probably never occurred to them that Enter is also how you confirm a conversion.

Only recently have chat apps started adding settings like "Don't send on Enter." Until then, it was a real pain. I've lost count of how many messages I sent by mistake.

I'm not sure whether handling this difference counts as a11y or i18n.
But as a basic design principle, please actually think about users all over the world.

That's all.
