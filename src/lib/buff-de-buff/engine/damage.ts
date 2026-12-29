import { HIT_CAP, statusIndex as I, statuses, statusIds } from '../statuses.ts'
import type { Attack } from './attack.ts'
import {
  FOE,
  type Nature,
  natureNames,
  opposite,
  type ResolvedHit,
  sideNames,
  type Team
} from './model.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS } from './status-set.ts'

/** Resolve a single successful shot, before HP loss, endurance and linked damage.
 * The original target spends weaknesses even when it reflects the shot.
 * Only the actual victim can absorb damage with armour and a barrier. */
export function shotDamage(state: BattleState, attack: Attack): ResolvedHit {
  const { target, physical, element, pierce } = attack
  const damage = new Damage(state, attack.power)
  damage.addBonuses(attack)
  damage.attackerMultipliers(attack)
  damage.targetMultipliers(attack)
  damage.limit(target)

  const reflected = !!element && state.spend(target, I.reflect) > 0
  const victim = reflected ? opposite(target) : target
  if (reflected) damage.terms?.push(statuses.reflect.name)
  const guarded = damage.absorb(victim, pierce)
  return {
    victim,
    physical,
    element,
    amount: damage.amount,
    terms: damage.terms,
    guarded,
    reflected
  }
}

/** Keep the calculation and the order of terms in the battle record together.
 * The solver only needs the number. */
class Damage {
  private readonly state: BattleState
  amount: number
  readonly terms?: string[]

  constructor(state: BattleState, power: number) {
    this.state = state
    this.amount = power
    if (state.record) this.terms = [`威力${power}`]
  }

  private add(index: number, n: number) {
    this.amount += n
    this.terms?.push(`${statuses[statusIds[index]].name}${n < 0 ? '－' : '＋'}${Math.abs(n)}`)
  }

  private addStacks(team: Team, index: number, factor = 1) {
    const stacks = this.state.use(team, index)
    if (stacks) this.add(index, stacks * factor)
  }

  addBonuses({ team, target, times, affinity }: Attack) {
    const { state } = this
    this.addStacks(team, I.strength)
    this.addStacks(target, I.sunder)
    if (affinity) this.addStacks(team, affinity.power)
    if (state.hp[target] === state.maxHp(target) && state.use(team, I.opening))
      this.add(I.opening, 12)
    if (times === 1 && state.use(team, I.precision)) this.add(I.precision, 10)
    if (times > 1 && state.use(team, I.barrage)) this.add(I.barrage, 2)
    if (state.status[team].get(I.combo) && state.use(team, I.cadence))
      this.add(I.cadence, 3 * state.use(team, I.combo))
    if (state.use(team, I.ambition)) this.add(I.ambition, 2 * state.count(team, BUFFS))
    if (state.use(team, I.vendetta)) this.add(I.vendetta, 4 * state.count(team, DEBUFFS))
    this.addStacks(team, I.attrition, -1)
    if (state.spend(target, I.mark)) this.add(I.mark, 10)
  }

  private multiply(factor: number, label: string) {
    this.amount *= factor
    this.terms?.push(`${label}${factor < 1 ? `÷${Math.round(1 / factor)}` : `×${factor}`}`)
  }

  private apply(side: Team, index: number, factor: number) {
    if (this.state.use(side, index)) this.multiply(factor, statuses[statusIds[index]].name)
  }

  attackerMultipliers({ team, target, physical, element, charge, crit, sequel }: Attack) {
    const { state } = this
    if (physical) this.apply(team, I.might, 2)
    if (element) this.apply(team, I.arcana, 2)
    if (sequel) this.apply(team, sequel, 2)
    if (charge) this.multiply(3, statuses.charge.name)
    if (crit) this.multiply(2, statuses.crit.name)
    this.apply(team, I.berserk, 2)
    if (state.hp[team] === state.maxHp(team)) this.apply(team, I.vigor, 2)
    if (state.hp[target] * 2 <= state.maxHp(target)) this.apply(team, I.hunt, 2)
    if (state.hp[team] * 2 <= state.maxHp(team)) this.apply(team, I.desperation, 2)
    this.apply(team, I.weak, 0.5)
    if (element) this.apply(team, I.haze, 0.5)
    if (physical) {
      this.apply(team, I.burn, 0.5)
      this.apply(team, I.mini, 0.25)
    }
  }

  private checkNature(nature: Nature) {
    const { weak, resist } = this.state.enemy
    if (weak?.includes(nature)) this.multiply(2, `${natureNames[nature]}弱点`)
    if (nature === 'physical' && resist?.includes(nature))
      this.multiply(0.5, `${natureNames[nature]}耐性`)
  }

  targetMultipliers({ team, target, physical, element, pierce, affinity }: Attack) {
    const { state } = this
    this.apply(target, I.vulnerable, 2)
    if (target !== team && state.use(target, I.berserk))
      this.multiply(2, `${sideNames[target]}の${statuses.berserk.name}`)
    if (element) this.apply(target, I.expose, 2)
    if (element === 'bolt') this.apply(target, I.wet, 2)
    if (element === 'fire') this.apply(target, I.wet, 0.5)
    if (affinity && state.spend(target, affinity.weakness))
      this.multiply(3, statuses[statusIds[affinity.weakness]].name)
    if (physical && state.spend(target, I.brittle)) this.multiply(2, statuses.brittle.name)
    if (element === 'holy') this.apply(target, I.undead, 2)
    if (physical && state.use(target, I.mini))
      this.multiply(2, `${sideNames[target]}の${statuses.mini.name}`)
    if (physical && state.spend(target, I.freeze)) this.multiply(2, statuses.freeze.name)
    if (state.spend(target, I.sleep, 'all')) this.multiply(2, statuses.sleep.name)
    this.apply(target, I.petrify, 0.5)
    if (target === FOE) {
      if (element) this.checkNature(element)
      if (physical) this.checkNature('physical')
    }
    if (!pierce) {
      if (physical) this.apply(target, I.guard, 0.5)
      if (element) this.apply(target, I.ward, 0.5)
    }
  }

  limit(target: Team) {
    this.amount = Math.max(1, Math.floor(this.amount))
    if (this.amount > HIT_CAP && this.state.use(target, I.cap)) {
      this.amount = HIT_CAP
      this.terms?.push(`${statuses.cap.name}で${HIT_CAP}まで`)
    }
  }

  absorb(victim: Team, pierce: boolean) {
    const armor = this.state.use(victim, I.armor)
    if (armor) {
      const reduced = Math.min(this.amount, armor)
      this.amount -= reduced
      this.terms?.push(`${statuses.armor.name}－${reduced}`)
    }
    if (pierce) return false
    const barrier = this.state.spend(victim, I.barrier, this.amount)
    if (!barrier) return false
    const blocked = Math.min(this.amount, barrier)
    this.amount -= blocked
    this.terms?.push(`${statuses.barrier.name}－${blocked}`)
    return true
  }
}
