import { actionName, foeSkill, foeTiming, skillText, spelled } from '#/lib/buff-de-buff/describe'
import { isGrown } from '#/lib/buff-de-buff/growth'
import type { ActionCard } from '#/lib/buff-de-buff/timeline'
import { roles } from '#/lib/buff-de-buff/units'
import { FoeFace, Sprite } from './sprite'
import { nameLength, UnitName } from './unit-name'

/** Texts longer than this have to shrink, in two steps, to fit the three lines a phone has. */
const LONG = [30, 42]

/** Whoever acts cuts in from their own side of the screen: the party from the left. */
export function Caption({ active }: { active?: ActionCard }) {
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
              '--length':
                active.kind === 'foe'
                  ? actionName(active.move.act).length
                  : nameLength(active.unit) + spelled(active.unit).length,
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
                <b>{actionName(active.move.act)}</b>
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
                  <UnitName unit={active.unit} whole />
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
