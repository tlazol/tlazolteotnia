declare module 'prismjs/components/prism-bash'
declare module 'prismjs/components/prism-markdown'
declare module 'prismjs/components/prism-sql'
declare module 'prismjs/components/prism-toml'
declare module 'prismjs/components/prism-typescript'
declare module 'prismjs/components/prism-tsx'

declare module 'virtual:island-thumbnails' {
  import type { DecorKind, LandGround } from '#/lib/island-world'

  const thumbnails: {
    grounds: Record<LandGround, string>
    decor: Record<DecorKind, string[]>
  }
  export default thumbnails
}

declare module 'virtual:published-posts' {
  import type { BlogPost } from '#/lib/blog-post'
  import type { ResidentDesign } from '#/lib/island-resident-design'
  import type { Locale } from '#/lib/locale'
  export const residentOverrides: ReadonlyMap<string, ResidentDesign>
  const posts: Record<Locale, BlogPost[]>
  export default posts
}

declare module 'virtual:loading-art' {
  import type { CSSProperties } from 'react'
  import type { Locale } from '#/lib/locale'

  const art: Record<Locale, CSSProperties>
  export default art
}

declare module 'virtual:title-fonts' {
  import type { Locale } from '#/lib/locale'

  const fonts: Record<Locale, string>
  export default fonts
}

declare module 'virtual:buff-de-buff-fonts' {
  const fonts: Record<'display' | 'number', string>
  export default fonts
}

declare module 'virtual:public-pages' {
  import type { PageTemplate } from '#/lib/public-page'

  const pages: ReadonlyMap<string, PageTemplate>
  export default pages
}
