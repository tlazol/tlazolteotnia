---
title: "The One Check Your Chat UI Is Missing for IME Users"
published: false
description: "A quick rant about chat UIs that send on Enter, and how they trip up people who press Enter to confirm IME text conversion."
tags: ui, ux, i18n, webdev
canonical_url: https://0rga.org/en/blog/people-who-use-enter-to-send-need-to-think-about-people-who-use-it-to-convert
cover_image: https://0rga.org/images/og/people-who-use-enter-to-send-need-to-think-about-people-who-use-it-to-convert.png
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

The fix is only a few lines. Don't send while the IME is still composing:

```javascript
textarea.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey) return
  // This Enter is confirming an IME conversion, not sending.
  // Safari reports isComposing as false here, but keyCode is still 229.
  if (e.isComposing || e.keyCode === 229) return
  e.preventDefault()
  send()
})
```

In React, read it from `e.nativeEvent.isComposing`.

That's all.

---

*Originally published on [0rga.org](https://0rga.org/en/blog/people-who-use-enter-to-send-need-to-think-about-people-who-use-it-to-convert).*
