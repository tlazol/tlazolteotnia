import { useEffect, useId, useRef, useState } from 'react'
import type { PixelBuffer } from '#/lib/island-art'
import type { EditOptions, IslandTool } from '#/lib/island-edit'
import { decorNames, groundNames, groupNames, resortLightNames } from '#/lib/island-material-names'
import { type ConnectionState, type EditBlock, editBlock } from '#/lib/island-status'
import type { ThumbnailRequest, ThumbnailResponse } from '#/lib/island-thumbnails.worker'
import {
  type DecorKind,
  decorGroups,
  decorInfo,
  decorKinds,
  groundGroups,
  type LandGround,
  landGrounds
} from '#/lib/island-world'
import type { Locale } from '#/lib/locale'
import { type IconName, PixelIcon } from './island-icons'
import { IslandStatus } from './island-quota-status'

type ToolButton = {
  tool: IslandTool
  icon: IconName
  key: string
  name: Record<Locale, string>
  short: Record<Locale, string>
}
const tools: ToolButton[] = [
  {
    tool: 'land',
    icon: 'land',
    short: { ja: '土地', en: 'Land' },
    name: { ja: '土地を足す・塗り替える', en: 'Add or repaint land' },
    key: '1'
  },
  {
    tool: 'erase',
    icon: 'erase',
    short: { ja: '削る', en: 'Erase' },
    name: { ja: '土地を削る', en: 'Erase land' },
    key: '2'
  },
  {
    tool: 'decor',
    icon: 'decor',
    short: { ja: '装飾', en: 'Decor' },
    name: { ja: '装飾を置く', en: 'Place a decoration' },
    key: '3'
  },
  {
    tool: 'remove',
    icon: 'remove',
    short: { ja: '撤去', en: 'Remove' },
    name: { ja: '装飾を撤去', en: 'Remove a decoration' },
    key: '4'
  }
]
const heightTools: ToolButton[] = [
  {
    tool: 'raise',
    icon: 'plus',
    short: { ja: '盛る', en: 'Raise' },
    name: { ja: '土地を一段盛る', en: 'Raise land one level' },
    key: '5'
  },
  {
    tool: 'lower',
    icon: 'minus',
    short: { ja: '掘る', en: 'Lower' },
    name: { ja: '土地を一段掘る', en: 'Lower land one level' },
    key: '6'
  }
]
const toolbarText = {
  ja: {
    label: '島の編集ツール',
    tools: 'ツール',
    height: '高さ',
    groups: '土地のカテゴリ',
    kinds: (name: string) => `${name}の種類`,
    option: (name: string, number: string | number) => `${name}（${number}）`,
    pan: '移動',
    panHint: '手のひら：ドラッグで地図を動かす（Space 長押しでも可）',
    panTitle: '手のひら（Space 長押し）'
  },
  en: {
    label: 'Island editing tools',
    tools: 'Tools',
    height: 'Height',
    groups: 'Terrain categories',
    kinds: (name: string) => `${name} types`,
    option: (name: string, number: string | number) => `${name} (${number})`,
    pan: 'Pan',
    panHint: 'Drag to pan the map, or hold Space while dragging',
    panTitle: 'Pan (hold Space)'
  }
} satisfies Record<Locale, unknown>
export const toolShortcuts = Object.fromEntries(
  [...tools, ...heightTools].map(({ key, tool }) => [key, tool])
)

// Pixels of ground across a swatch; it is shown at two screen pixels each, as
// the island is at its first zoom.
const GROUND_SWATCH = 9

function GroundSwatch({ src }: { src: string | undefined }) {
  return src ? (
    <img className="island-swatch" src={src} alt="" />
  ) : (
    <span className="island-swatch" aria-hidden="true" />
  )
}

type Thumbnails = {
  grounds: Partial<Record<LandGround, string>>
  decor: Partial<Record<DecorKind, string[]>>
}

// Pictures of every ground and every look of every decoration, drawn in a
// worker the way the island draws them. Nothing is drawn until the toolbar is
// first opened; the decoration picked then comes first.
function useThumbnails(open: boolean, firstKind: DecorKind) {
  const [thumbnails, setThumbnails] = useState<Thumbnails>({ grounds: {}, decor: {} })
  const firstKindRef = useRef(firstKind)
  firstKindRef.current = firstKind
  const [started, setStarted] = useState(false)
  if (open && !started) setStarted(true)
  useEffect(() => {
    if (!started) return
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) return
    const toUrl = ({ width, height, data }: PixelBuffer) => {
      canvas.width = width
      canvas.height = height
      context.putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0)
      return canvas.toDataURL()
    }
    const worker = new Worker(new URL('../lib/island-thumbnails.worker.ts', import.meta.url), {
      type: 'module'
    })
    worker.onmessage = (event: MessageEvent<ThumbnailResponse>) => {
      const message = event.data
      if (message.type === 'grounds') {
        const grounds = Object.fromEntries(
          message.grounds.map(([ground, buffer]) => [ground, toUrl(buffer)])
        )
        setThumbnails((previous) => ({ ...previous, grounds }))
      } else if (message.type === 'decor') {
        const looks = message.looks.map(toUrl)
        setThumbnails((previous) => ({
          ...previous,
          decor: { ...previous.decor, [message.kind]: looks }
        }))
      } else {
        console.error('Palette thumbnails failed:', message.message)
      }
    }
    const first = firstKindRef.current
    const request: ThumbnailRequest = {
      grounds: landGrounds,
      groundSize: GROUND_SWATCH,
      kinds: [first, ...decorKinds.filter((kind) => kind !== first)]
    }
    worker.postMessage(request)
    return () => worker.terminate()
  }, [started])
  return thumbnails
}

export function IslandToolbar({
  locale,
  open,
  options,
  onOptions,
  panTool,
  onPanTool,
  shared,
  now
}: {
  locale: Locale
  open: boolean
  options: EditOptions
  onOptions: (options: EditOptions) => void
  panTool: boolean
  onPanTool: (value: boolean) => void
  shared: ConnectionState | null
  // Monotonic milliseconds, the clock the connection uses.
  now: () => number
}) {
  const text = toolbarText[locale]
  const { grounds: swatches, decor: thumbnails } = useThumbnails(open, options.decor)
  const [, tick] = useState(0)
  // Countdowns and refills repaint once a second; nothing is sent for them.
  useEffect(() => {
    if (!open) return
    const timer = window.setInterval(() => tick((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [open])
  const block: EditBlock = shared ? editBlock(shared, now()) : 'connecting'
  const showGround = options.tool === 'land'
  const groundGroup =
    groundGroups.find((group) => group.grounds.some((ground) => ground === options.ground)) ??
    groundGroups[0]
  const heightTool = options.tool === 'raise' || options.tool === 'lower'
  const showHeight = heightTool && !panTool
  const heightId = useId()
  // While waiting for an answer the tools stay usable to pick, but not to edit.
  const disabled = block !== null && block !== 'pending'

  return (
    <section
      id="island-toolbar"
      className="island-toolbar"
      aria-label={text.label}
      inert={!open}
      data-island-ui
    >
      {(showGround || showHeight || options.tool === 'decor') && (
        <div className="island-toolbar__options">
          {showHeight && (
            <fieldset className="island-chips" id={heightId}>
              <legend className="sr-only">{text.height}</legend>
              {heightTools.map(({ tool, icon, short, name, key }) => (
                <button
                  key={tool}
                  type="button"
                  disabled={disabled}
                  aria-pressed={options.tool === tool}
                  aria-keyshortcuts={key}
                  title={text.option(name[locale], key)}
                  onClick={() => onOptions({ ...options, tool })}
                >
                  <PixelIcon name={icon} size={14} />
                  {short[locale]}
                </button>
              ))}
            </fieldset>
          )}
          {showGround && (
            <div className="island-ground-picker">
              <fieldset className="island-chips island-ground-categories">
                <legend className="sr-only">{text.groups}</legend>
                {groundGroups.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={group === groundGroup}
                    onClick={() => {
                      if (group !== groundGroup) onOptions({ ...options, ground: group.grounds[0] })
                    }}
                  >
                    <GroundSwatch src={swatches[group.grounds[0]]} />
                    {groupNames[group.id][locale]}
                  </button>
                ))}
              </fieldset>
              <fieldset className="island-chips">
                <legend className="sr-only">
                  {text.kinds(groupNames[groundGroup.id][locale])}
                </legend>
                {groundGroup.grounds.map((ground) => (
                  <button
                    key={ground}
                    type="button"
                    disabled={disabled}
                    aria-pressed={options.ground === ground}
                    onClick={() => onOptions({ ...options, ground })}
                  >
                    <GroundSwatch src={swatches[ground]} />
                    {groundNames[ground][locale]}
                  </button>
                ))}
              </fieldset>
            </div>
          )}
          {options.tool === 'decor' && (
            <DecorLooks
              locale={locale}
              kind={options.decor}
              thumbnails={thumbnails[options.decor]}
              selected={options.looks?.[options.decor] ?? 0}
              disabled={disabled}
              onSelect={(look) =>
                onOptions({ ...options, looks: { ...options.looks, [options.decor]: look } })
              }
            />
          )}
          {options.tool === 'decor' && (
            <div className="island-palette">
              {decorGroups.map((group) => (
                <fieldset key={group.id} className="island-chips island-chips--decor">
                  <legend className="sr-only">{groupNames[group.id][locale]}</legend>
                  {group.kinds.map((decor) => (
                    <button
                      key={decor}
                      type="button"
                      disabled={disabled}
                      aria-pressed={options.decor === decor}
                      aria-label={decorNames[decor][locale]}
                      title={decorNames[decor][locale]}
                      onClick={() => onOptions({ ...options, decor })}
                    >
                      {thumbnails[decor] ? (
                        <img
                          className="island-thumb"
                          src={thumbnails[decor][options.looks?.[decor] ?? 0]}
                          alt=""
                        />
                      ) : (
                        <span className="island-thumb" aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </fieldset>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="island-toolbar__main">
        <fieldset className="island-tools">
          <legend className="sr-only">{text.tools}</legend>
          {tools.map(({ tool, icon, short, name, key }) => (
            <button
              key={tool}
              type="button"
              className={`island-tool${block === 'pending' && !panTool && options.tool === tool ? ' is-pending' : ''}`}
              disabled={disabled}
              aria-busy={block === 'pending' && !panTool && options.tool === tool}
              aria-pressed={!panTool && options.tool === tool}
              aria-label={text.option(name[locale], key)}
              title={text.option(name[locale], key)}
              onClick={() => {
                onPanTool(false)
                onOptions({ ...options, tool })
              }}
            >
              <PixelIcon name={icon} />
              <span>{short[locale]}</span>
            </button>
          ))}
          <button
            type="button"
            className={`island-tool${block === 'pending' && showHeight ? ' is-pending' : ''}`}
            disabled={disabled}
            aria-expanded={showHeight}
            aria-pressed={showHeight}
            aria-controls={showHeight ? heightId : undefined}
            aria-busy={block === 'pending' && showHeight}
            onClick={() => {
              onPanTool(false)
              if (!heightTool) onOptions({ ...options, tool: 'raise' })
            }}
          >
            <PixelIcon name="height" />
            <span>{text.height}</span>
          </button>
          <button
            type="button"
            className="island-tool island-tool--hand"
            aria-pressed={panTool}
            aria-label={text.panHint}
            title={text.panTitle}
            onClick={() => onPanTool(!panTool)}
          >
            <PixelIcon name="hand" />
            <span>{text.pan}</span>
          </button>
        </fieldset>
        <IslandStatus locale={locale} shared={shared} block={block} now={now} />
      </div>
    </section>
  )
}

// The chosen decoration's name and looks, shown above the palette. The first
// look is picked until the visitor chooses another.
function DecorLooks({
  locale,
  kind,
  thumbnails,
  selected,
  disabled,
  onSelect
}: {
  locale: Locale
  kind: DecorKind
  thumbnails: string[] | undefined
  selected: number
  disabled: boolean
  onSelect: (look: number) => void
}) {
  const nameId = useId()
  const name = decorNames[kind][locale]
  const lookName = (look: number) =>
    kind === 'resortLight'
      ? resortLightNames[look][locale]
      : toolbarText[locale].option(name, look + 1)
  return (
    <fieldset className="island-looks" aria-labelledby={nameId}>
      <p id={nameId} className="island-looks__name">
        {kind === 'resortLight' ? lookName(selected) : name}
      </p>
      <div className="island-chips island-chips--decor island-looks__list">
        {Array.from({ length: decorInfo[kind].looks }, (_, look) => (
          <button
            key={look}
            type="button"
            disabled={disabled}
            aria-pressed={selected === look}
            aria-label={lookName(look)}
            title={lookName(look)}
            onClick={() => onSelect(look)}
          >
            {thumbnails?.[look] ? (
              <img className="island-thumb" src={thumbnails[look]} alt="" />
            ) : (
              <span className="island-thumb" aria-hidden="true" />
            )}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
