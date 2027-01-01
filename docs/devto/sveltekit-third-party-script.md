---
title: "3 Ways to Embed Third-Party Scripts in SvelteKit"
published: false
description: "Three ways to embed third-party scripts such as ads or GTM in SvelteKit, picked up while upgrading from 1.0.0 to 1.5.0: svelte:head, svelte:head combined with @html, and browser, each with code."
tags: svelte, sveltekit, javascript, webdev
canonical_url: https://0rga.org/en/blog/sveltekit-third-party-script
cover_image: https://0rga.org/images/og/en/sveltekit-third-party-script.png
---

This site is built with SvelteKit, and I recently upgraded it from version 1.0.0 to 1.5.0. A lot about how you write things had changed, and it was a really fun migration.

Being able to split server-side logic out with `+page.svelte` and `+page.server.ts` was an especially nice developer experience.

During the migration I learned a few ways to embed third-party scripts in SvelteKit, so I'm writing them down here.

The reason this matters: if you just write several script tags in SvelteKit, you get this error.

```
ParseError: A component can only have one instance-level <script> element
```

## Use svelte:head

```javascript
<script lang="ts">
  import { assets } from '$app/paths'
</script>

<svelte:head>
  <script defer src="{assets}/example.js"></script>
</svelte:head>
```

This is probably the most standard way.
You can write script tags inside svelte:head, so this lets you load the script.

## Combine svelte:head with @html
```javascript
<svelte:head>
  {@html `
  <script>
    window.dataLayer = window.dataLayer || []

    function gtag() {
      dataLayer.push(arguments)
    }

    gtag('js', new Date())
    gtag('config', '${$page.data.gtagId}')
  </script>
  `}
</svelte:head>
```

The code above, for example, embeds a GTM tag. When you want to write the script inline instead of using src, and also use a Svelte variable inside it, you combine svelte:head with @html. It took me quite a while to figure this one out.

## Use browser

```javascript
<script lang="ts">
  import { browser } from '$app/environment'
  import { assets } from '$app/paths'
</script>

{#if browser}
  <script defer src="{assets}/example.js"></script>
{/if}
```

You can also do it with browser instead of svelte:head. In that case the script is loaded on the client (CSR), not during server-side rendering (SSR).

I think those three are the main ways.
Here's to a good developer experience with Svelte.

---

**Related posts**

- [Moving this site off SvelteKit to React Router later on](https://0rga.org/en/blog/react-router-renewal)
- [Moving it again, from React Router to TanStack Start](https://0rga.org/en/blog/react-router-to-tanstack-start)
