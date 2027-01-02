import { actionName, foeSkill, foeTiming, skillText } from '#/lib/buff-de-buff/describe'
import { isGrown } from '#/lib/buff-de-buff/growth'
import type { ActionCard } from '#/lib/buff-de-buff/timeline'
import { roles } from '#/lib/buff-de-buff/units'
import { FoeFace, Sprite } from './sprite'

/** Texts longer than this have to shrink, in two steps, to fit the three lines a phone has. */
const LONG = [30, 42]

/** Whoever acts cuts in from their own side of the screen: the party from the left. */
export function Caption({ active }: { active?: ActionCard }) {
  const name = active && actionName(active.kind === 'foe' ? active.move.act : active.unit)
  const text = active?.kind === 'foe' ? foeSkill(active.move) : active && skillText(active.unit.ops)
  const long = LONG.filter((limit) => (text?.length ?? 0) > limit).length || undefined
  return (
    <div className="bdb-caption" aria-live="polite" data-side={active?.kind}>
      {active && (
        <div
          className="bdb-cutin"
          // A flash of insight brings the better skill in anew.
          key={active.kind === 'foe' ? `foe-${active.at}` : `${active.turn}-${active.unit.id}`}
          style={
            {
              '--length': name?.length,
              '--role': active.kind === 'ally' ? roles[active.unit.role].color : undefined
            } as React.CSSProperties
          }
        >
          {active.kind === 'foe' ? (
            <>
              <span className="bdb-bust is-foe">
                <FoeFace art={active.move.form.art} />
              </span>
              <p data-long={long}>
                <span className="sr-only">
                  {foeTiming(active.at)}　{active.move.form.name}
                </span>
                <b>{name}</b>
                {text}
              </p>
            </>
          ) : (
            <>
              <span className="bdb-bust">
                <Sprite id={active.unit.id} />
              </span>
              <p data-long={long}>
                <b data-grown={isGrown(active.unit.id) || undefined}>
                  <span className="bdb-cutin__turn">
                    {active.turn}
                    <span className="sr-only">番目</span>
                  </span>
                  {name}
                </b>
                {text}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
