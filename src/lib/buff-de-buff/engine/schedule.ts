import type { Battle, EnemyAct, EnemyForm, Snapshot } from './model.ts'

/** What ends a round in a battle with a toll. It is a blow like any other, so whatever stops or
 * softens one works on it too. It takes the place of a move, whose clock waits for the turn. */
export function tollAt({ toll, rounds }: Battle, turn: number, line: number): EnemyAct | undefined {
  const round = turn / line
  if (!toll || !Number.isInteger(round) || round >= rounds) return
  return { name: '重い一撃', wait: 0, magic: false, ops: [{ do: 'hit', power: toll * round }] }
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
