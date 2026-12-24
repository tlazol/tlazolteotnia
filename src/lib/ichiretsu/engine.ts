import {
  BOMB_DAMAGE,
  BURN_DAMAGE,
  FROG_DAMAGE,
  HIT_CAP,
  LEECH_DAMAGE,
  MINE_DAMAGE,
  opposites,
  SHOCK_DAMAGE,
  SPRING_HEAL,
  type StatusId,
  statusCount,
  statuses,
  statusIds,
  statusIndex,
  TRAP_DAMAGE
} from './statuses.ts'

// The battle is a pure function of the order the player chose. Nothing here is random
// and nothing reads a clock, so the solver, the tests and the screen all see one battle.

export type Element = 'fire' | 'ice' | 'bolt' | 'holy' | 'dark'
/** What a body can be weak to or shrug off. */
export type Nature = Element | 'physical'
/** Whose side an effect lands on, seen from whoever acts. */
export type Target = 'own' | 'foe'

export type Scale = {
  by: 'foeDebuffs' | 'ownBuffs' | 'lost' | 'turn' | 'left' | 'combo' | 'barrier'
  add: number
}
export type Condition =
  | { is: 'hpAtMost'; on: Target; percent: number }
  | { is: 'hpFull'; on: Target }
  | { is: 'has'; on: Target; any: StatusId[] }

export type Op =
  | {
      do: 'hit'
      power: number
      times?: number
      element?: Element
      /** An elemental attack that also counts as physical. */
      blade?: boolean
      pierce?: boolean
      sure?: boolean
      scale?: Scale
    }
  | { do: 'give'; to: Target; status: StatusId; n: number }
  | { do: 'heal'; n: number }
  | { do: 'pay'; n: number }
  | { do: 'cleanse' }
  | { do: 'dispel' }
  | { do: 'steal' }
  | { do: 'pass' }
  | { do: 'flip' }
  | { do: 'swap' }
  | { do: 'extend'; to: Target; n: number }
  | { do: 'double'; to: Target; statuses: StatusId[]; most: number }
  | { do: 'burst'; status: StatusId; power: number }
  | { do: 'forward'; n: number }
  | { do: 'delay'; n: number }
  | { do: 'finish' }
  | { do: 'mimic' }
  | { do: 'if'; when: Condition; then: Op[]; else: Op[] }

export type Skill = { ops: Op[]; magic: boolean }
export type EnemyAct = Skill & { name: string; wait: number }
export const finalStrike: EnemyAct = {
  name: 'とどめの一撃',
  wait: 0,
  magic: false,
  ops: [{ do: 'finish' }]
}
export type EnemyForm = {
  name: string
  art: string
  hp: number
  weak?: Nature[]
  resist?: Nature[]
  start?: Partial<Record<StatusId, number>>
  acts: EnemyAct[]
}
export type Battle = {
  hp: number
  /** How many times the order is repeated. */
  rounds: number
  forms: EnemyForm[]
  start?: Partial<Record<StatusId, number>>
}

export type Team = 0 | 1
export const US = 0
export const FOE = 1

export type StatusAmounts = Partial<Record<StatusId, number>>
export type Snapshot = {
  hp: [number, number]
  statuses: [StatusAmounts, StatusAmounts]
  form: number
  /** Turns until the enemy acts, and which of its acts comes next. */
  wait: number
  act: number
}
type Outcome =
  | { type: 'act'; team: Team; slot: number; name?: string; final?: boolean }
  | { type: 'blocked'; team: Team; by: StatusId }
  | {
      type: 'hit'
      team: Team
      amount: number
      hp: number
      element?: Element
      physical: boolean
      terms: string[]
      by?: StatusId
      result: 'hit' | 'miss' | 'reflected'
    }
  | { type: 'hurt'; team: Team; amount: number; hp: number; by: StatusId | 'pay' }
  | { type: 'heal'; team: Team; amount: number; hp: number; by?: StatusId }
  | { type: 'status'; team: Team; status: StatusId; n: number; by?: StatusId }
  | { type: 'resist'; team: Team; status: StatusId; by: StatusId }
  | { type: 'note'; team: Team; text: string; by?: StatusId }
  | { type: 'form'; form: number }
/** A hit can wake a sleeper, spend a charge or break a barrier before the next hit.
 * Record both sides at contact so playback never has to simulate those rules again. */
export type BattleEvent = Outcome & { statuses: Snapshot['statuses'] }

/** Each pair is indexed by the side carrying the status, even when the other side acts. */
export type ActionEffects = {
  form: number
  before: [StatusAmounts, StatusAmounts]
  given: [StatusAmounts, StatusAmounts]
  used: [StatusAmounts, StatusAmounts]
}
export type TurnLog = {
  slot: number
  events: BattleEvent[]
  effects: [ActionEffects, ActionEffects?]
  after: Snapshot
}
export type Result = {
  won: boolean
  /** Turns taken until the battle ended. */
  turns: number
  end: 'won' | 'fell' | 'timeout'
  /** Share of the enemy's total HP that was removed, 0 to 1. */
  progress: number
  dealt: number
  hp: number
  log: TurnLog[]
}

const I = statusIndex
const BUFFS: number[] = []
const DEBUFFS: number[] = []
statusIds.forEach((id, i) => {
  ;(statuses[id].kind === 'buff' ? BUFFS : DEBUFFS).push(i)
})
const timed = statusIds.map((id) => statuses[id].decay === 'turn')
const isDebuff = statusIds.map((id) => statuses[id].kind === 'debuff')
const flips = opposites.map(([a, b]) => [I[a], I[b]] as const)
const BLOCKERS = [I.stun, I.freeze, I.sleep, I.paralyze, I.petrify]
const FROG: Op[] = [{ do: 'hit', power: FROG_DAMAGE }]
const MAX_AMOUNT = 9999
const BLADES: readonly (readonly [number, Element])[] = [
  [I.fireblade, 'fire'],
  [I.iceblade, 'ice'],
  [I.boltblade, 'bolt'],
  [I.holyblade, 'holy'],
  [I.darkblade, 'dark']
]
const elementalPower: Record<Element, StatusId> = {
  fire: 'ember',
  ice: 'sleet',
  bolt: 'spark',
  holy: 'radiance',
  dark: 'abyss'
}
const elementalWeakness: Record<Element, StatusId> = {
  fire: 'oil',
  ice: 'frostbite',
  bolt: 'conductor',
  holy: 'judgment',
  dark: 'eclipse'
}
export const elementNames: Record<Element, string> = {
  fire: '炎',
  ice: '氷',
  bolt: '雷',
  holy: '聖',
  dark: '闇'
}

export function simulate(
  battle: Battle,
  order: readonly Skill[],
  withLog = false,
  names?: readonly string[]
): Result {
  return resolveBattle(battle, order, withLog, false, names)
}

/** Keep both sides alive through the planned order, allowing earlier forms to fall. */
export function previewEffects(battle: Battle, order: readonly Skill[]): TurnLog[] {
  return resolveBattle(battle, order, true, true).log
}

function resolveBattle(
  battle: Battle,
  order: readonly Skill[],
  withLog: boolean,
  preview: boolean,
  names?: readonly string[]
): Result {
  const hp = [battle.hp, battle.forms[0].hp]
  let amounts = [new Int16Array(statusCount), new Int16Array(statusCount)]
  // Only a few timers are running at once. Keep the end-of-turn scan independent
  // of the size of the glossary, even over millions of solver runs.
  let timers: number[][] = [[], []]
  // A status that just landed neither fires nor counts down until the next turn.
  let fresh = [new Uint8Array(statusCount), new Uint8Array(statusCount)]
  let form = 0
  let actIndex = 0
  let wait = battle.forms[0].acts[0]?.wait ?? 0
  let turn = 0
  let dealt = 0
  let lastOps: Op[] | null = null
  let over = false
  let won = false
  const total = order.length * battle.rounds
  const log: TurnLog[] = []
  let events: BattleEvent[] = []
  const say = withLog
    ? (event: Outcome) => events.push({ ...event, statuses: [read(US), read(FOE)] })
    : null
  const maxHp = (team: Team) => (team === US ? battle.hp : battle.forms[form].hp)
  let action: ActionEffects | undefined

  function beginAction(): ActionEffects {
    action = { form, before: [read(US), read(FOE)], given: [{}, {}], used: [{}, {}] }
    return action
  }

  // Only mark an effect when it fires or contributes to a skill. Moving, prolonging
  // or removing it doesn't count as using it. Keep the value before the first hit.
  const active = withLog ? recordUse : (team: Team, i: number) => amounts[team][i]
  function recordUse(team: Team, i: number) {
    const n = amounts[team][i]
    if (n && action) action.used[team][statusIds[i]] ??= n
    return n
  }

  function start(team: Team, initial?: StatusAmounts) {
    timers[team].length = 0
    for (const id in initial) {
      const i = I[id as StatusId]
      amounts[team][i] = initial[id as StatusId] ?? 0
      if (timed[i]) timers[team].push(i)
    }
  }

  function set(team: Team, i: number, n: number) {
    const value = Math.min(MAX_AMOUNT, Math.max(0, n))
    // A cleared timer may have been started again before the end of this turn.
    if (timed[i] && value && !amounts[team][i] && !timers[team].includes(i)) timers[team].push(i)
    if (action && i !== I.combo && value > amounts[team][i])
      action.given[team][statusIds[i]] = value
    amounts[team][i] = value
  }

  function give(team: Team, i: number, n: number) {
    if (over) return
    const own = amounts[team]
    if (isDebuff[i]) {
      if (active(team, I.immunity)) {
        own[I.immunity]--
        say?.({ type: 'resist', team, status: statusIds[i], by: 'immunity' })
        return
      }
    } else if (active(team, I.fear)) {
      say?.({ type: 'resist', team, status: statusIds[i], by: 'fear' })
      return
    }
    if (!own[i]) fresh[team][i] = 1
    set(team, i, own[i] + n)
    say?.({ type: 'status', team, status: statusIds[i], n: own[i] })
    if (!isDebuff[i] && active(team, I.curse)) hurt(team, 6, 'curse')
  }

  function enter(next: number) {
    if (action) action.given[FOE] = {}
    form = next
    const spec = battle.forms[form]
    hp[FOE] = spec.hp
    amounts[FOE].fill(0)
    fresh[FOE].fill(0)
    start(FOE, spec.start)
    actIndex = 0
    wait = spec.acts[0]?.wait ?? 0
  }

  // Ordinary damage can be endured. Only the final strike bypasses this rule.
  function lower(team: Team, amount: number) {
    if (over) return 0
    let taken = amount
    if (taken >= hp[team]) {
      if (active(team, I.endure)) {
        amounts[team][I.endure]--
        taken = hp[team] - 1
        say?.({ type: 'note', team, by: 'endure', text: '食いしばりでHP1' })
      } else if (preview && (team === US || form + 1 === battle.forms.length)) {
        taken = hp[team] - 1
      } else taken = hp[team]
    }
    hp[team] -= taken
    if (team === FOE) dealt += taken
    return taken
  }

  function settle(team: Team) {
    if (over || hp[team] > 0) return
    if (team === FOE && form + 1 < battle.forms.length) {
      enter(form + 1)
      say?.({ type: 'form', form })
      return
    }
    over = true
    won = team === FOE
  }

  function hurt(team: Team, amount: number, by: StatusId) {
    if (over || amount <= 0) return
    if (active(team, I.vulnerable)) amount *= 2
    if (active(team, I.peril)) amount *= 2
    if (active(team, I.shelter)) amount = Math.floor(amount / 2)
    const taken = lower(team, amount)
    say?.({ type: 'hurt', team, amount: taken, hp: hp[team], by })
    const linked = active(team, I.link) > 0
    settle(team)
    if (linked) share(team, taken)
  }

  // What one side suffers, the other suffers too. The echo is not echoed again.
  function share(team: Team, taken: number) {
    if (!taken || over) return
    const other = (1 - team) as Team
    const amount = lower(other, taken)
    say?.({ type: 'hurt', team: other, amount, hp: hp[other], by: 'link' })
    settle(other)
  }

  function heal(team: Team, n: number, by?: StatusId) {
    if (over || n <= 0) return
    if (active(team, I.grace)) n *= 2
    if (active(team, I.thirst)) n = Math.floor(n / 2)
    if (active(team, I.undead)) {
      hurt(team, n, 'undead')
      return
    }
    if (active(team, I.noheal)) {
      say?.({ type: 'note', team, by: 'noheal', text: '禁癒で回復不可' })
      return
    }
    const amount = Math.min(n, maxHp(team) - hp[team])
    hp[team] += amount
    say?.({ type: 'heal', team, amount, hp: hp[team], by })
    if (amount && active(team, I.debt)) {
      amounts[team][I.debt] = 0
      say?.({ type: 'note', team, by: 'debt', text: '血の契約を解除' })
    }
  }

  function count(team: Team, list: number[]) {
    let n = 0
    for (const i of list) {
      if (!amounts[team][i]) continue
      if (action) recordUse(team, i)
      n++
    }
    return n
  }

  function scaled(team: Team, scale: Scale) {
    const other = (1 - team) as Team
    switch (scale.by) {
      case 'foeDebuffs':
        return scale.add * count(other, DEBUFFS)
      case 'ownBuffs':
        return scale.add * count(team, BUFFS)
      case 'lost':
        return scale.add * Math.floor((maxHp(team) - hp[team]) / 10)
      case 'turn':
        return scale.add * turn
      case 'left':
        return scale.add * (total - turn)
      case 'combo':
        return scale.add * active(team, I.combo)
      case 'barrier':
        return scale.add * active(team, I.barrier)
    }
  }

  function attack(team: Team, to: Team, op: Extract<Op, { do: 'hit' }>) {
    const own = amounts[team]
    const formBefore = form
    if (active(team, I.backfire)) {
      hurt(team, 8, 'backfire')
      if (over || form !== formBefore) return
    }
    let target = to
    if (active(team, I.confuse)) {
      own[I.confuse]--
      target = (1 - target) as Team
      say?.({ type: 'note', team, by: 'confuse', text: '混乱で自分を攻撃' })
    }
    const physical = !op.element || !!op.blade
    let element = op.element
    if (!element) {
      // Later entries take precedence if several elements were added.
      for (let j = BLADES.length - 1; j >= 0; j--) {
        const [i, blade] = BLADES[j]
        if (active(team, i)) {
          element = blade
          break
        }
      }
    }
    const charge = active(team, I.charge) > 0
    const crit = active(team, I.crit) > 0
    const multi = active(team, I.multi) > 0
    const echo = active(team, I.echo) > 0
    if (charge) own[I.charge]--
    if (crit) own[I.crit]--
    if (multi) own[I.multi]--
    if (echo) own[I.echo]--
    const pierce = !!op.pierce || crit || active(team, I.pierce) > 0
    const sure = !!op.sure || active(team, I.truesight) > 0
    const power = op.power + (op.scale ? scaled(team, op.scale) : 0)
    const times = (op.times ?? 1) * (multi ? 2 : 1) + (echo ? 1 : 0)
    const powerUp = element && elementalPower[element]
    const weakness = element && elementalWeakness[element]
    const blocked =
      physical && active(team, I.disarm)
        ? 'disarm'
        : element && active(team, I.seal)
          ? 'seal'
          : undefined
    if (blocked) own[I[blocked]]--

    for (let shot = 0; shot < times && !over && form === formBefore; shot++) {
      const it = amounts[target]
      const spec = battle.forms[form]
      const terms: string[] = []
      const miss = (by: StatusId) =>
        say?.({
          type: 'hit',
          team: target,
          amount: 0,
          hp: hp[target],
          element,
          physical,
          by,
          terms: [statuses[by].name],
          result: 'miss'
        })
      if (blocked) {
        miss(blocked)
        continue
      }
      if (!sure) {
        if (physical && active(team, I.blind)) {
          miss('blind')
          continue
        }
        if (active(target, I.evade)) {
          it[I.evade]--
          miss('evade')
          continue
        }
      }
      const defended =
        physical && active(target, I.parry)
          ? 'parry'
          : element && active(target, I.veil)
            ? 'veil'
            : undefined
      if (defended) {
        it[I[defended]]--
        miss(defended)
        continue
      }
      let damage = power + active(team, I.strength) + active(target, I.sunder)
      if (say) {
        terms.push(`威力${power}`)
        if (own[I.strength]) terms.push(`力＋${own[I.strength]}`)
        if (it[I.sunder]) terms.push(`鎧くだき＋${it[I.sunder]}`)
      }
      const add = (id: StatusId, n: number) => {
        damage += n
        if (say) terms.push(`${statuses[id].name}${n < 0 ? '－' : '＋'}${Math.abs(n)}`)
      }
      if (powerUp && active(team, I[powerUp])) add(powerUp, own[I[powerUp]])
      if (hp[target] === maxHp(target) && active(team, I.opening)) add('opening', 12)
      if (times === 1 && active(team, I.precision)) add('precision', 10)
      if (times > 1 && active(team, I.barrage)) add('barrage', 2)
      if (own[I.combo] && active(team, I.cadence)) add('cadence', 3 * active(team, I.combo))
      if (active(team, I.ambition)) add('ambition', 2 * count(team, BUFFS))
      if (active(team, I.vendetta)) add('vendetta', 4 * count(team, DEBUFFS))
      if (active(team, I.attrition)) add('attrition', -own[I.attrition])
      if (active(target, I.mark)) {
        it[I.mark]--
        add('mark', 10)
      }
      const times2 = (on: unknown, factor: number, label: string) => {
        if (!on) return
        damage *= factor
        if (say) terms.push(`${label}${factor < 1 ? `÷${Math.round(1 / factor)}` : `×${factor}`}`)
      }
      times2(physical && active(team, I.might), 2, '攻撃力アップ')
      times2(element && active(team, I.arcana), 2, '魔力アップ')
      times2(charge, 3, 'ためる')
      times2(crit, 2, '会心')
      times2(active(team, I.berserk), 2, '狂化')
      times2(hp[team] === maxHp(team) && active(team, I.vigor), 2, '万全')
      times2(hp[target] * 2 <= maxHp(target) && active(team, I.hunt), 2, '追い打ち')
      times2(hp[team] * 2 <= maxHp(team) && active(team, I.desperation), 2, '背水')
      times2(active(team, I.weak), 0.5, '脱力')
      times2(element && active(team, I.haze), 0.5, 'かすみ')
      times2(physical && active(team, I.burn), 0.5, 'やけど')
      times2(physical && active(team, I.mini), 0.25, '小人')
      times2(active(target, I.vulnerable), 2, '脆弱')
      times2(target !== team && active(target, I.berserk), 2, '相手の狂化')
      times2(element && active(target, I.expose), 2, '弱点露出')
      times2(element === 'bolt' && active(target, I.wet), 2, '水ぬれ')
      times2(element === 'fire' && active(target, I.wet), 0.5, '水ぬれ')
      if (weakness && active(target, I[weakness])) {
        times2(true, 3, statuses[weakness].name)
        it[I[weakness]]--
      }
      if (physical && active(target, I.brittle)) {
        times2(true, 2, 'ひび割れ')
        it[I.brittle]--
      }
      times2(element === 'holy' && active(target, I.undead), 2, 'ゾンビ')
      times2(physical && active(target, I.mini), 2, '相手の小人')
      times2(physical && active(target, I.freeze), 2, '凍結')
      times2(active(target, I.sleep), 2, '眠り')
      times2(active(target, I.petrify), 0.5, '石化')
      if (target === FOE) {
        if (element) {
          times2(spec.weak?.includes(element), 2, `${elementNames[element]}弱点`)
          times2(spec.resist?.includes(element), 0.5, `${elementNames[element]}耐性`)
        }
        if (physical) {
          times2(spec.weak?.includes('physical'), 2, '物理弱点')
          times2(spec.resist?.includes('physical'), 0.5, '物理耐性')
        }
      }
      if (!pierce) {
        times2(physical && active(target, I.guard), 0.5, '守備アップ')
        times2(element && active(target, I.ward), 0.5, '結界')
      }
      damage = Math.max(1, Math.floor(damage))
      if (damage > HIT_CAP && active(target, I.cap)) {
        damage = HIT_CAP
        if (say) terms.push(`金剛で${HIT_CAP}まで`)
      }
      if (physical && it[I.freeze]) it[I.freeze]--
      it[I.sleep] = 0

      let victim = target
      let result: 'hit' | 'reflected' = 'hit'
      if (element && active(target, I.reflect)) {
        it[I.reflect]--
        victim = (1 - target) as Team
        result = 'reflected'
        if (say) terms.push('反射')
      }
      const hurtOnes = amounts[victim]
      if (active(victim, I.armor)) {
        const reduced = Math.min(damage, hurtOnes[I.armor])
        damage -= reduced
        if (say) terms.push(`装甲－${reduced}`)
      }
      const guarded = !pierce && active(victim, I.barrier)
      if (guarded) {
        const blocked = Math.min(damage, hurtOnes[I.barrier])
        hurtOnes[I.barrier] -= blocked
        damage -= blocked
        if (say) terms.push(`障壁－${blocked}`)
      }
      const taken = lower(victim, damage)
      say?.({
        type: 'hit',
        team: victim,
        amount: taken,
        hp: hp[victim],
        element,
        physical,
        terms,
        by: guarded ? 'barrier' : undefined,
        result
      })
      const linked = active(victim, I.link) > 0
      settle(victim)
      if (linked) share(victim, taken)
      // A finishing blow still rewards the attacker. If link, undead or curse
      // defeats an attacking enemy, its successor gets none of those rewards.
      if (victim !== team) {
        if (team === FOE && form !== formBefore) return
        if (active(team, I.drain)) heal(team, Math.floor(taken / 2), 'drain')
        if (team === FOE && form !== formBefore) return
        if (active(team, I.mending)) heal(team, 3, 'mending')
        if (team === FOE && form !== formBefore) return
        if (active(team, I.bolster)) give(team, I.barrier, 3)
        if (team === FOE && form !== formBefore) return
        if (active(team, I.fervor)) give(team, I.strength, 1)
      }
      // The rest of the attack was aimed at a body that is gone.
      if (form !== formBefore || over) return
      if (victim !== target) continue
      if (active(team, I.toxic)) give(target, I.poison, 2)
      if (active(team, I.shred)) give(target, I.sunder, 1)
      if (active(target, I.fracture)) give(target, I.sunder, 2)
      if (element === 'fire' && active(target, I.kindling)) give(target, I.burn, 2)
      if (element === 'ice' && active(target, I.shatter)) give(target, I.sunder, 5)
      if (active(target, I.rage)) give(target, I.strength, 2)
      if (form !== formBefore || over) return
      if (active(target, I.bleed)) {
        const n = it[I.bleed]--
        hurt(target, n, 'bleed')
        if (form !== formBefore) return
      }
      if (active(target, I.shock)) {
        it[I.shock]--
        hurt(target, SHOCK_DAMAGE, 'shock')
        if (form !== formBefore) return
      }
      // Hits can set up the next shot, but never consume their own new charges.
      if (active(team, I.serration)) give(target, I.bleed, 2)
      if (element === 'bolt' && active(target, I.static)) give(target, I.shock, 1)
      if (physical && active(target, I.mine)) {
        it[I.mine]--
        hurt(target, MINE_DAMAGE, 'mine')
        if (form !== formBefore || over) return
      }
      if (element && active(target, I.trap)) {
        it[I.trap]--
        hurt(target, TRAP_DAMAGE, 'trap')
        if (form !== formBefore || over) return
      }
      if (physical && target !== team && active(target, I.thorns))
        hurt(team, it[I.thorns], 'thorns')
      if (target !== team && form === formBefore && !over && active(target, I.counter))
        hurt(team, it[I.counter], 'counter')
    }
  }

  function holds(team: Team, when: Condition) {
    const on = (when.on === 'own' ? team : 1 - team) as Team
    switch (when.is) {
      case 'hpAtMost':
        return hp[on] * 100 <= maxHp(on) * when.percent
      case 'hpFull':
        return hp[on] >= maxHp(on)
      case 'has':
        return when.any.some((id) => active(on, I[id]) > 0)
    }
  }

  function run(team: Team, ops: Op[]) {
    const actorForm = form
    for (const op of ops) {
      if (over || (team === FOE && actorForm !== form)) return
      const other = (1 - team) as Team
      const own = amounts[team]
      const theirs = amounts[other]
      switch (op.do) {
        case 'hit':
          attack(team, other, op)
          break
        case 'finish': {
          const amount = hp[other]
          hp[other] = 0
          say?.({
            type: 'hit',
            team: other,
            amount,
            hp: 0,
            physical: true,
            terms: ['防御不可'],
            result: 'hit'
          })
          settle(other)
          break
        }
        case 'give':
          give(op.to === 'own' ? team : other, I[op.status], op.n)
          break
        case 'heal':
          heal(team, op.n)
          break
        case 'pay': {
          const taken = lower(team, Math.min(op.n, hp[team] - 1))
          say?.({ type: 'hurt', team, amount: taken, hp: hp[team], by: 'pay' })
          break
        }
        case 'cleanse':
          for (const i of DEBUFFS) own[i] = 0
          say?.({ type: 'note', team, text: 'デバフをすべて解除' })
          break
        case 'dispel':
          for (const i of BUFFS) theirs[i] = 0
          say?.({ type: 'note', team: other, text: 'バフをすべて解除' })
          break
        case 'steal':
          for (const i of BUFFS) {
            const n = theirs[i]
            if (!n) continue
            theirs[i] = 0
            give(team, i, n)
            if (over || actorForm !== form) return
          }
          break
        case 'pass':
          for (const i of DEBUFFS) {
            const n = own[i]
            if (!n) continue
            own[i] = 0
            give(other, i, n)
          }
          break
        case 'flip': {
          for (const [a, b] of flips) {
            const n = theirs[a]
            if (!n && !theirs[b]) continue
            set(other, a, theirs[b])
            set(other, b, n)
          }
          say?.({ type: 'note', team: other, text: '対になるバフとデバフを入れ替え' })
          break
        }
        case 'swap':
          if (action) {
            for (let i = 0; i < statusCount; i++) {
              if (i === I.combo) continue
              if (own[i]) action.given[other][statusIds[i]] = own[i]
              if (theirs[i]) action.given[team][statusIds[i]] = theirs[i]
            }
          }
          amounts = [amounts[1], amounts[0]]
          timers = [timers[1], timers[0]]
          fresh = [fresh[1], fresh[0]]
          say?.({ type: 'note', team, text: '敵と味方のバフ・デバフを入れ替え' })
          break
        case 'extend': {
          const side = op.to === 'own' ? team : other
          const wanted = op.to === 'foe'
          for (const i of timers[side])
            if (isDebuff[i] === wanted && amounts[side][i]) {
              set(side, i, amounts[side][i] + op.n)
              say?.({ type: 'status', team: side, status: statusIds[i], n: amounts[side][i] })
            }
          break
        }
        case 'double': {
          const side = op.to === 'own' ? team : other
          for (const id of op.statuses) {
            const i = I[id]
            if (!amounts[side][i]) continue
            set(side, i, amounts[side][i] + Math.min(amounts[side][i], op.most))
            say?.({ type: 'status', team: side, status: id, n: amounts[side][i] })
          }
          break
        }
        case 'burst': {
          const n = active(other, I[op.status])
          theirs[I[op.status]] = 0
          if (n) hurt(other, n * op.power, op.status)
          else say?.({ type: 'note', team: other, text: `${statuses[op.status].name}なし` })
          break
        }
        case 'forward':
          say?.({ type: 'note', team: other, text: `バフ・デバフを${op.n}ターン進めた` })
          for (let i = 0; i < op.n && !over; i++) pass(other)
          break
        case 'delay':
          if (other === FOE) wait += op.n
          say?.({ type: 'note', team: other, text: `次の行動が${op.n}ターン遅れる` })
          break
        case 'mimic':
          if (lastOps) run(team, lastOps)
          else say?.({ type: 'note', team, text: 'まねる技がない' })
          break
        case 'if':
          run(team, holds(team, op.when) ? op.then : op.else)
          break
      }
    }
  }

  function act(team: Team, skill: Skill) {
    const own = amounts[team]
    const actorForm = form
    for (const i of BLOCKERS)
      if (own[i]) {
        if (action) recordUse(team, i)
        if (i === I.stun || i === I.freeze) own[i]--
        say?.({ type: 'blocked', team, by: statusIds[i] })
        return
      }
    const repeat = active(team, I.haste) ? 2 : 1
    if (own[I.haste]) own[I.haste]--
    for (let r = 0; r < repeat && !over; r++) {
      if (team === FOE && actorForm !== form) return
      if (r && say) say({ type: 'note', team, by: 'haste', text: '加速で再行動' })
      const mine = amounts[team]
      let ops = skill.ops
      if (active(team, I.frog)) {
        mine[I.frog]--
        ops = FROG
        say?.({ type: 'note', team, by: 'frog', text: 'カエルの体当たり' })
      } else if (skill.magic && active(team, I.silence)) {
        say?.({ type: 'blocked', team, by: 'silence' })
        continue
      }
      if (active(team, I.insomnia)) {
        hurt(team, 8, 'insomnia')
        if (over || (team === FOE && actorForm !== form)) return
      }
      let as = team
      if (active(team, I.charm)) {
        mine[I.charm]--
        as = (1 - team) as Team
        say?.({ type: 'note', team, by: 'charm', text: '魅了で相手の技として発動' })
      }
      run(as, ops)
      if (team === US) {
        const played: Op[] = ops.length === 1 && ops[0].do === 'mimic' ? (lastOps ?? []) : ops
        if (attacks(played)) set(team, I.combo, amounts[team][I.combo] + 1)
        else amounts[team][I.combo] = 0
      }
    }
    if (team === US && !(skill.ops.length === 1 && skill.ops[0].do === 'mimic')) lastOps = skill.ops
  }

  /** One turn of time for one side: what it carries fires, then counts down. */
  function pass(team: Team) {
    const own = amounts[team]
    const isFresh = fresh[team]
    const live = (i: number) => {
      if (own[i] <= 0 || isFresh[i]) return false
      if (action) recordUse(team, i) // A skill can advance time during its action.
      return true
    }
    if (live(I.stop)) {
      own[I.stop]--
      return
    }
    const here = form
    const gone = () => over || form !== here
    if (live(I.antidote) && (own[I.poison] || own[I.venom])) {
      own[I.poison] = own[I.venom] = 0
      say?.({ type: 'note', team, by: 'antidote', text: '解毒で毒と猛毒を解除' })
    }
    if (live(I.poison)) {
      if (live(I.infection)) {
        set(team, I.poison, own[I.poison] + Math.min(10, own[I.poison]))
        say?.({ type: 'status', team, status: 'poison', n: own[I.poison] })
      }
      hurt(team, own[I.poison], 'poison')
      if (gone()) return
      own[I.poison]--
    }
    if (live(I.venom)) {
      hurt(team, own[I.venom], 'venom')
      if (gone()) return
      own[I.venom]++
    }
    if (live(I.burn)) hurt(team, BURN_DAMAGE, 'burn')
    if (gone()) return
    if (live(I.plague)) hurt(team, count(team, DEBUFFS) * 3, 'plague')
    if (gone()) return
    if (live(I.blight)) hurt(team, count(team, BUFFS) * 4, 'blight')
    if (gone()) return
    if (live(I.chill)) hurt(team, own[I.chill] * 3, 'chill')
    if (gone()) return
    if (live(I.debt)) hurt(team, own[I.debt], 'debt')
    if (gone()) return
    if (live(I.leech)) {
      hurt(team, LEECH_DAMAGE, 'leech')
      if (gone()) return
      heal((1 - team) as Team, LEECH_DAMAGE, 'leech')
      if (gone()) return
    }
    if (live(I.regen)) heal(team, 4, 'regen')
    if (gone()) return
    if (live(I.momentum)) give(team, I.strength, 1)
    if (gone()) return
    if (live(I.rampart)) give(team, I.barrier, 5)
    if (gone()) return
    if (live(I.mire) && own[I.strength]) {
      set(team, I.strength, own[I.strength] - 2)
      say?.({ type: 'status', team, status: 'strength', by: 'mire', n: own[I.strength] })
    }
    if (live(I.rust) && own[I.barrier]) {
      set(team, I.barrier, own[I.barrier] - 5)
      say?.({ type: 'status', team, status: 'barrier', by: 'rust', n: own[I.barrier] })
    }
    if (live(I.rot)) give(team, I.sunder, 2)
    if (live(I.focus) && own[I.focus] === 1) give(team, I.charge, 1)
    if (gone()) return
    if (live(I.spring) && own[I.spring] === 1) heal(team, SPRING_HEAL, 'spring')
    if (gone()) return
    if (live(I.countdown) && own[I.countdown] === 1) give(team, I.stun, 1)
    const bomb = live(I.bomb) && own[I.bomb] === 1
    const doom = live(I.doom) && own[I.doom] === 1
    // Fire before counting down, so a vulnerability on its last turn still counts.
    if (bomb) hurt(team, BOMB_DAMAGE, 'bomb')
    if (gone()) return
    if (doom) {
      own[I.doom] = 0
      const taken = lower(team, team === US ? hp[US] : Math.floor(hp[team] / 2))
      say?.({ type: 'hurt', team, amount: taken, hp: hp[team], by: 'doom' })
      settle(team)
      if (gone()) return
    }
    const running = timers[team]
    let kept = 0
    for (const i of running) {
      if (own[i] && !isFresh[i]) own[i]--
      if (own[i]) running[kept++] = i
    }
    running.length = kept
    isFresh.fill(0)
  }

  function read(team: Team) {
    const found: StatusAmounts = {}
    for (let i = 0; i < statusCount; i++)
      if (amounts[team][i]) found[statusIds[i]] = amounts[team][i]
    return found
  }

  function snapshot(): Snapshot {
    return { hp: [hp[0], hp[1]], statuses: [read(US), read(FOE)], form, wait, act: actIndex }
  }

  enter(0)
  start(US, battle.start)

  while (turn < total && !over) {
    const slot = turn % order.length
    turn++
    if (withLog) events = []
    const effects: TurnLog['effects'] | undefined = withLog ? [beginAction()] : undefined
    say?.({ type: 'act', team: US, slot, name: names?.[slot] })
    act(US, order[slot])
    if (!over && battle.forms[form].acts.length) {
      if (!amounts[FOE][I.stop]) wait--
      if (wait <= 0) {
        const { acts } = battle.forms[form]
        const chosen = acts[actIndex % acts.length]
        actIndex = (actIndex + 1) % acts.length
        wait = acts[actIndex].wait
        if (effects) effects[FOE] = beginAction()
        say?.({ type: 'act', team: FOE, slot, name: chosen.name })
        act(FOE, chosen)
      }
    }
    // End-of-turn effects belong to neither card.
    action = undefined
    if (!over) pass(FOE)
    if (!over) pass(US)
    // Poison and counters can still win on the last turn. Only then does the
    // enemy strike, outside its normal schedule and regardless of statuses.
    if (!over && turn === total && !preview) {
      say?.({ type: 'act', team: FOE, slot, name: finalStrike.name, final: true })
      run(FOE, finalStrike.ops)
    }
    if (effects) log.push({ slot, events, effects, after: snapshot() })
  }

  const whole = battle.forms.reduce((sum, item) => sum + item.hp, 0)
  let left = hp[FOE]
  for (let i = form + 1; i < battle.forms.length; i++) left += battle.forms[i].hp
  return {
    won,
    turns: turn,
    end: won ? 'won' : hp[US] <= 0 ? 'fell' : 'timeout',
    progress: 1 - left / whole,
    dealt,
    hp: hp[US],
    log
  }
}

export function attacks(ops: Op[]): boolean {
  return ops.some(
    (op) =>
      op.do === 'hit' ||
      op.do === 'finish' ||
      (op.do === 'if' && (attacks(op.then) || attacks(op.else)))
  )
}
