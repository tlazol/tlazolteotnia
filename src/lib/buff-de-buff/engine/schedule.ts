import type { Battle, EnemyAct, EnemyForm, Op, Snapshot } from './model.ts'

/** What ends a round in a battle with a toll. It is a blow like any other, so whatever stops or
 * softens one works on it too. It takes the place of a move, whose clock waits for the turn. */
export function tollAfter({ toll, rounds }: Battle, round: number): EnemyAct | undefined {
  if (!toll || round >= rounds) return
  return { name: '重い一撃', wait: 0, magic: false, ops: [{ do: 'hit', power: toll }] }
}

const addShots = (ops: Op[], n: number): Op[] =>
  ops.map((op) => {
    if (op.do === 'hit') return { ...op, times: (op.times ?? 1) + n }
    if (op.do !== 'if') return op
    const then = addShots(op.then, n)
    return { ...op, then, else: addShots(op.else, n) }
  })

/** Where the enemy grows, its attacks land once more after every so many rounds. */
export const GROWS_EVERY = 2
export const shotsAdded = (round: number) => Math.floor((round - 1) / GROWS_EVERY)

/** What a move has grown to by this round. More shots rather than more power: they also wear down
 * whatever stops one at a time, so a party cannot dodge forever. */
export function grown({ toll }: Battle, act: EnemyAct, round: number): EnemyAct {
  const more = toll ? shotsAdded(round) : 0
  return more ? { ...act, ops: addShots(act.ops, more) } : act
}

/** The clock belongs to one enemy form. A new form always starts at its first move. */
export class EnemySchedule {
  readonly form: EnemyForm
  act: number
  wait: number

  constructor(form: EnemyForm, after?: Pick<Snapshot, 'act' | 'wait'>) {
    this.form = form
    this.act = after?.act ?? 0
    this.wait = after?.wait ?? form.acts[this.act]?.wait ?? 0
  }

  // Reserve the next move before resolving this one. Even a blocked move spends its turn.
  advance(stopped = false) {
    const { acts } = this.form
    if (!acts.length) return
    if (!stopped) this.wait--
    if (this.wait > 0) return
    const move = acts[this.act]
    this.act = (this.act + 1) % acts.length
    this.wait = acts[this.act].wait
    return move
  }
}
