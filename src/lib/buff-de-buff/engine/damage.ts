import { HIT_CAP, statusIndex as I, statuses, statusIds, UNSUITED } from '../statuses.ts'
import type { Attack } from './attack.ts'
import { FOE, natureNames, opposite, type ResolvedHit, sideNames, type Team } from './model.ts'
import { naturesIn } from './natures.ts'
import type { BattleState } from './state.ts'
import { BUFFS, DEBUFFS } from './status-set.ts'

/** Resolve a single successful shot, before HP loss, endurance and linked damage.
 * The original target spends weaknesses even when it reflects the shot.
 * Only the actual victim can absorb damage with armour and a barrier. */
export function shotDamage(state: BattleState, attack: Attack): ResolvedHit {
  const { target, magic, pierce } = attack
  const damage = new Damage(state, attack.power)
  damage.addBonuses(attack)
  damage.attackerMultipliers(attack)
  damage.targetMultipliers(attack)
  damage.limit(target)

  const reflected = magic && state.spend(target, I.reflect) > 0
  const victim = reflected ? opposite(target) : target
  if (reflected) damage.terms?.push(statuses.reflect.name)
  const guarded = damage.absorb(victim, pierce)
  return {
    victim,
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

  addBonuses({ team, target, times, magic, mind }: Attack) {
    const { state } = this
    this.addStacks(team, I.strength)
    this.addStacks(target, I.sunder)
    if (magic) this.addStacks(team, I.mana)
    if (mind) this.addStacks(team, I.will)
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

  /** Made for one nature of attack, but of some use to all of them. */
  private suit(side: Team, index: number, suited: boolean) {
    if (!this.state.use(side, index)) return
    this.multiply(suited ? 2 : UNSUITED, statuses[statusIds[index]].name)
    this.state.record?.suit(side, index, suited)
  }

  attackerMultipliers({ team, target, physical, magic, mind, charge, crit, sequel }: Attack) {
    const { state } = this
    this.suit(team, I.might, physical)
    this.suit(team, I.arcana, magic)
    this.suit(team, I.psyche, mind)
    if (sequel) this.apply(team, sequel, 2)
    if (charge) this.multiply(3, statuses.charge.name)
    if (crit) this.multiply(2, statuses.crit.name)
    this.apply(team, I.berserk, 2)
    if (state.hp[team] === state.maxHp(team)) this.apply(team, I.vigor, 2)
    if (state.hp[target] * 2 <= state.maxHp(target)) this.apply(team, I.hunt, 2)
    if (state.hp[team] * 2 <= state.maxHp(team)) this.apply(team, I.desperation, 2)
    this.apply(team, I.weak, 0.5)
    if (magic) this.apply(team, I.haze, 0.5)
    if (physical) {
      this.apply(team, I.burn, 0.5)
      this.apply(team, I.mini, 0.25)
    }
  }

  /** Once at most, however many natures of an attack are among them. */
  private checkNature(shared: number, factor: number, label: string) {
    if (!shared) return
    const names = this.terms ? naturesIn(shared).map((nature) => natureNames[nature]) : []
    this.multiply(factor, `${names.join('・')}${label}`)
  }

  targetMultipliers({ team, target, kind, physical, magic, mind, pierce }: Attack) {
    const { state } = this
    this.apply(target, I.vulnerable, 2)
    if (target !== team && state.use(target, I.berserk))
      this.multiply(2, `${sideNames[target]}の${statuses.berserk.name}`)
    this.suit(target, I.wet, magic)
    this.suit(target, I.shaken, mind)
    if (mind) this.apply(target, I.undead, 2)
    if (physical && state.spend(target, I.brittle)) this.multiply(3, statuses.brittle.name)
    if (magic && state.spend(target, I.conductor)) this.multiply(3, statuses.conductor.name)
    if (mind && state.spend(target, I.guilt)) this.multiply(3, statuses.guilt.name)
    if (physical && state.use(target, I.mini))
      this.multiply(2, `${sideNames[target]}の${statuses.mini.name}`)
    if (physical && state.spend(target, I.freeze)) this.multiply(2, statuses.freeze.name)
    if (state.spend(target, I.sleep, 'all')) this.multiply(2, statuses.sleep.name)
    this.apply(target, I.petrify, 0.5)
    if (target === FOE) {
      this.checkNature(kind & state.weak, 2, '弱点')
      this.checkNature(kind & state.resist, 0.5, '耐性')
    }
    if (!pierce) {
      if (physical) this.apply(target, I.guard, 0.5)
      if (magic) this.apply(target, I.ward, 0.5)
      if (mind) this.apply(target, I.composure, 0.5)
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
