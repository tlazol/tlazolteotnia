import {
  HIT_CAP,
  statusIndex as I,
  MINE_DAMAGE,
  SHOCK_DAMAGE,
  type StatusId,
  statuses,
  statusIds,
  TRAP_DAMAGE
} from '../statuses.ts'
import {
  type Element,
  elementNames,
  FOE,
  type Op,
  opposite,
  type Scale,
  sideNames,
  type Team
} from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS } from './status-set.ts'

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

function scaled(state: BattleState, team: Team, scale: Scale) {
  const other = opposite(team)
  switch (scale.by) {
    case 'foeDebuffs':
      return scale.add * state.count(other, DEBUFFS)
    case 'ownBuffs':
      return scale.add * state.count(team, BUFFS)
    case 'lost':
      return scale.add * Math.floor((state.maxHp(team) - state.hp[team]) / 10)
    case 'turn':
      return scale.add * state.turn
    case 'left':
      return scale.add * (state.total - state.turn)
    case 'combo':
      return scale.add * state.active(team, I.combo)
    case 'barrier':
      return scale.add * state.active(team, I.barrier)
  }
}

type Hit = Extract<Op, { do: 'hit' }>
type Attack = ReturnType<typeof prepare>

/** Spend attack-wide charges once, even when every shot misses. */
function prepare(state: BattleState, team: Team, op: Hit) {
  let target = opposite(team)
  if (state.spend(team, I.confuse)) {
    target = team
    state.record?.say({ type: 'note', team, by: 'confuse', text: '混乱で自分を攻撃' })
  }
  const physical = !op.element || !!op.blade
  let element = op.element
  if (!element) {
    // Later entries take precedence if several elements were added.
    for (let j = BLADES.length - 1; j >= 0; j--) {
      const [i, blade] = BLADES[j]
      if (state.active(team, i)) {
        element = blade
        break
      }
    }
  }

  const charge = state.spend(team, I.charge)
  const crit = state.spend(team, I.crit)
  const multi = state.spend(team, I.multi)
  const echo = state.spend(team, I.echo)
  const pierce = !!op.pierce || crit || state.active(team, I.pierce) > 0
  const sure = !!op.sure || state.active(team, I.truesight) > 0
  const power = op.power + (op.scale ? scaled(state, team, op.scale) : 0)
  const times = (op.times ?? 1) * (multi ? 2 : 1) + (echo ? 1 : 0)
  const powerUp = element && elementalPower[element]
  const weakness = element && elementalWeakness[element]

  let blocked: StatusId | undefined
  if (physical && state.spend(team, I.disarm)) blocked = 'disarm'
  else if (element && state.spend(team, I.seal)) blocked = 'seal'

  return {
    blocked,
    sure,
    team,
    target,
    formBefore: state.form,
    physical,
    element,
    power,
    times,
    charge,
    crit,
    pierce,
    powerUp,
    weakness
  }
}

/** Each shot sees the previous shot's effects. Stop when the original form is gone. */
export function attack(state: BattleState, team: Team, op: Hit) {
  const formBefore = state.form
  if (state.active(team, I.backfire)) {
    state.hurt(team, 8, 'backfire')
    if (state.over || state.form !== formBefore) return
  }
  const attack = prepare(state, team, op)
  const { target, times, physical, element, blocked } = attack
  for (let shot = 0; shot < times && !state.over && state.form === formBefore; shot++) {
    const by = blocked ?? defend(state, attack)
    if (by) {
      state.record?.say({
        type: 'hit',
        team: target,
        amount: 0,
        hp: state.hp[target],
        element,
        physical,
        by,
        terms: [statuses[by].name],
        result: 'miss'
      })
    } else {
      land(state, attack)
    }
  }
}

function defend(state: BattleState, attack: Attack): StatusId | undefined {
  const { team, target, physical, element } = attack
  if (!attack.sure) {
    if (physical && state.active(team, I.blind)) return 'blind'
    if (state.spend(target, I.evade)) return 'evade'
  }
  if (physical && state.spend(target, I.parry)) return 'parry'
  if (element && state.spend(target, I.veil)) return 'veil'
}

function baseDamage(state: BattleState, attack: Attack, terms?: string[]) {
  const { team, target, power, times, powerUp } = attack
  const own = state.status[team].amounts
  const it = state.status[target].amounts
  let damage = power + state.active(team, I.strength) + state.active(target, I.sunder)
  if (terms) {
    terms.push(`威力${power}`)
    if (own[I.strength]) terms.push(`${statuses.strength.name}＋${own[I.strength]}`)
    if (it[I.sunder]) terms.push(`${statuses.sunder.name}＋${it[I.sunder]}`)
  }
  const add = (id: StatusId, n: number) => {
    damage += n
    terms?.push(`${statuses[id].name}${n < 0 ? '－' : '＋'}${Math.abs(n)}`)
  }
  if (powerUp && state.active(team, I[powerUp])) add(powerUp, own[I[powerUp]])
  if (state.hp[target] === state.maxHp(target) && state.active(team, I.opening)) add('opening', 12)
  if (times === 1 && state.active(team, I.precision)) add('precision', 10)
  if (times > 1 && state.active(team, I.barrage)) add('barrage', 2)
  if (own[I.combo] && state.active(team, I.cadence)) add('cadence', 3 * state.active(team, I.combo))
  if (state.active(team, I.ambition)) add('ambition', 2 * state.count(team, BUFFS))
  if (state.active(team, I.vendetta)) add('vendetta', 4 * state.count(team, DEBUFFS))
  if (state.active(team, I.attrition)) add('attrition', -own[I.attrition])
  if (state.spend(target, I.mark)) add('mark', 10)
  return damage
}

/** Apply multipliers in log order. Spend target weaknesses before reflection and absorption. */
function shotDamage(state: BattleState, attack: Attack, terms?: string[]) {
  const { team, target, physical, element, charge, crit, pierce, weakness } = attack
  const it = state.status[target].amounts
  let damage = baseDamage(state, attack, terms)
  const multiply = (factor: number, label: string) => {
    damage *= factor
    terms?.push(`${label}${factor < 1 ? `÷${Math.round(1 / factor)}` : `×${factor}`}`)
  }
  const apply = (side: Team, index: number, factor: number) => {
    if (state.active(side, index)) multiply(factor, statuses[statusIds[index]].name)
  }

  if (physical) apply(team, I.might, 2)
  if (element) apply(team, I.arcana, 2)
  if (charge) multiply(3, statuses.charge.name)
  if (crit) multiply(2, statuses.crit.name)
  apply(team, I.berserk, 2)
  if (state.hp[team] === state.maxHp(team)) apply(team, I.vigor, 2)
  if (state.hp[target] * 2 <= state.maxHp(target)) apply(team, I.hunt, 2)
  if (state.hp[team] * 2 <= state.maxHp(team)) apply(team, I.desperation, 2)
  apply(team, I.weak, 0.5)
  if (element) apply(team, I.haze, 0.5)
  if (physical) {
    apply(team, I.burn, 0.5)
    apply(team, I.mini, 0.25)
  }

  apply(target, I.vulnerable, 2)
  if (target !== team && state.active(target, I.berserk))
    multiply(2, `${sideNames[target]}の${statuses.berserk.name}`)
  if (element) apply(target, I.expose, 2)
  if (element === 'bolt') apply(target, I.wet, 2)
  if (element === 'fire') apply(target, I.wet, 0.5)
  if (weakness && state.spend(target, I[weakness])) multiply(3, statuses[weakness].name)
  if (physical && state.spend(target, I.brittle)) multiply(2, statuses.brittle.name)
  if (element === 'holy') apply(target, I.undead, 2)
  if (physical && state.active(target, I.mini))
    multiply(2, `${sideNames[target]}の${statuses.mini.name}`)
  if (physical) apply(target, I.freeze, 2)
  apply(target, I.sleep, 2)
  apply(target, I.petrify, 0.5)
  if (target === FOE) {
    const spec = state.enemy
    if (element) {
      if (spec.weak?.includes(element)) multiply(2, `${elementNames[element]}弱点`)
      if (spec.resist?.includes(element)) multiply(0.5, `${elementNames[element]}耐性`)
    }
    if (physical) {
      if (spec.weak?.includes('physical')) multiply(2, '物理弱点')
      if (spec.resist?.includes('physical')) multiply(0.5, '物理耐性')
    }
  }
  if (!pierce) {
    if (physical) apply(target, I.guard, 0.5)
    if (element) apply(target, I.ward, 0.5)
  }
  damage = Math.max(1, Math.floor(damage))
  if (damage > HIT_CAP && state.active(target, I.cap)) {
    damage = HIT_CAP
    terms?.push(`${statuses.cap.name}で${HIT_CAP}まで`)
  }
  if (physical && it[I.freeze]) it[I.freeze]--
  it[I.sleep] = 0
  return damage
}

function land(state: BattleState, attack: Attack) {
  const { target, team, physical, element, pierce, formBefore } = attack
  const terms: string[] | undefined = state.record ? [] : undefined
  let damage = shotDamage(state, attack, terms)
  const reflected = element && state.spend(target, I.reflect)
  const victim = reflected ? opposite(target) : target
  if (reflected) terms?.push(statuses.reflect.name)
  const defense = state.status[victim].amounts
  if (state.active(victim, I.armor)) {
    const reduced = Math.min(damage, defense[I.armor])
    damage -= reduced
    terms?.push(`${statuses.armor.name}－${reduced}`)
  }
  const guarded = !pierce && state.active(victim, I.barrier)
  if (guarded) {
    const blocked = Math.min(damage, defense[I.barrier])
    defense[I.barrier] -= blocked
    damage -= blocked
    terms?.push(`${statuses.barrier.name}－${blocked}`)
  }
  const taken = state.lower(victim, damage)
  state.record?.say({
    type: 'hit',
    team: victim,
    amount: taken,
    hp: state.hp[victim],
    element,
    physical,
    terms: terms ?? [],
    by: guarded ? 'barrier' : undefined,
    result: reflected ? 'reflected' : 'hit'
  })

  state.settleWithLink(victim, taken)
  if (victim !== team) reward(state, team, formBefore, taken)
  if (victim === target && state.form === formBefore && !state.over) onContact(state, attack)
}

// The finishing blow still rewards the attacker. A successor never inherits those rewards.
function reward(state: BattleState, team: Team, formBefore: number, taken: number) {
  if (team === FOE && state.form !== formBefore) return
  if (state.active(team, I.drain)) state.heal(team, Math.floor(taken / 2), 'drain')
  if (team === FOE && state.form !== formBefore) return
  if (state.active(team, I.mending)) state.heal(team, 3, 'mending')
  if (team === FOE && state.form !== formBefore) return
  if (state.active(team, I.bolster)) state.give(team, I.barrier, 3)
  if (team === FOE && state.form !== formBefore) return
  if (state.active(team, I.fervor)) state.give(team, I.strength, 1)
}

function onContact(state: BattleState, attack: Attack) {
  const { team, target, physical, element, formBefore } = attack
  const it = state.status[target].amounts
  if (state.active(team, I.toxic)) state.give(target, I.poison, 2)
  if (state.active(team, I.shred)) state.give(target, I.sunder, 1)
  if (state.active(target, I.fracture)) state.give(target, I.sunder, 2)
  if (element === 'fire' && state.active(target, I.kindling)) state.give(target, I.burn, 2)
  if (element === 'ice' && state.active(target, I.shatter)) state.give(target, I.sunder, 5)
  if (state.active(target, I.rage)) state.give(target, I.strength, 2)
  if (state.form !== formBefore || state.over) return
  if (state.active(target, I.bleed)) {
    const n = it[I.bleed]--
    state.hurt(target, n, 'bleed')
    if (state.form !== formBefore) return
  }
  if (state.spend(target, I.shock)) {
    state.hurt(target, SHOCK_DAMAGE, 'shock')
    if (state.form !== formBefore) return
  }
  // Hits can set up the next shot, but never consume their own new charges.
  if (state.active(team, I.serration)) state.give(target, I.bleed, 2)
  if (element === 'bolt' && state.active(target, I.static)) state.give(target, I.shock, 1)
  if (physical && state.spend(target, I.mine)) {
    state.hurt(target, MINE_DAMAGE, 'mine')
    if (state.form !== formBefore || state.over) return
  }
  if (element && state.spend(target, I.trap)) {
    state.hurt(target, TRAP_DAMAGE, 'trap')
    if (state.form !== formBefore || state.over) return
  }
  if (physical && target !== team && state.active(target, I.thorns))
    state.hurt(team, it[I.thorns], 'thorns')
  if (
    target !== team &&
    state.form === formBefore &&
    !state.over &&
    state.active(target, I.counter)
  )
    state.hurt(team, it[I.counter], 'counter')
}
