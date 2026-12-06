// The TT mark: a rounded shared-bar TT over two tonal layers, right stem in the accent green.
// Source of truth for the exported files lives in docs/brand/.
const markPath =
  'M12 12H108A12 12 0 0 1 108 36H100V96A12 12 0 0 1 76 96V36H44V96A12 12 0 0 1 20 96V36H12A12 12 0 0 1 12 12Z'
const accentStemPath = 'M76 36H100V96A12 12 0 0 1 76 96Z'

export function SiteLogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 132 108" aria-hidden="true" focusable="false">
      <path d={markPath} transform="translate(12 -12)" fill="#175632" />
      <path d={markPath} transform="translate(6 -6)" fill="#23a355" />
      <path d={markPath} fill="#f4f4f7" />
      <path d={accentStemPath} fill="#31ff80" />
    </svg>
  )
}
