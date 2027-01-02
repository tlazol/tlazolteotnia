import type { Op } from '#/lib/buff-de-buff/engine'
import type { FoeTurn } from '#/lib/buff-de-buff/foe-turns'
import { allySentences, enemySentences, type Piece } from '#/lib/buff-de-buff/skill-sentences'
import { statuses } from '#/lib/buff-de-buff/statuses'

/** Numbers, statuses and kinds of damage each have a colour, to be found at a glance. */
function Sentences({ pieces }: { pieces: readonly Piece[] }) {
  return pieces.map(({ text, tone }, i) =>
    tone ? (
      <span key={i} className="bdb-tone" data-tone={tone}>
        {text}
      </span>
    ) : (
      text
    )
  )
}

export const SkillText = ({ ops }: { ops: readonly Op[] }) => (
  <Sentences pieces={allySentences(ops)} />
)

export const FoeSkillText = ({ move }: { move: FoeTurn }) =>
  move.blocked ? (
    `${statuses[move.blocked].name}で行動できません。`
  ) : (
    <Sentences pieces={enemySentences(move.act.ops)} />
  )
