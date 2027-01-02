---
title: "Thinking Through the Logic of an RPG \"Fight\" Command in Code"
published: false
description: "Working out the logic behind an RPG's \"Fight\" command in code. Starting from a damage formula and a minimum-damage rule, I implement skills like a power strike, a big defense boost, status effects, evasion, and skill sealing by splitting the battle into phases, much like Yu-Gi-Oh!"
tags: gamedev, javascript, node, rpg
canonical_url: https://0rga.org/en/blog/rpg-attack-logic
cover_image: https://0rga.org/images/og/en/rpg-attack-logic.png
---

The games I've made, "The Brave and the Upside-Down Tower", "Battle Machine", and "Demon's Dungeon", are all RPGs.

And when you think RPG, you think of the "Fight" command. Let's work out the logic behind it.

## The logic of a plain slugfest

Say we have a hero and a goblin like these.

```js
const hero = { // Hero
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30, // Attack
  def: 10 // Defense
}

const goblin = { // Goblin
  maxHp: 100,
  hp: 100,
  maxMp: 0,
  mp: 0,
  atk: 20, // Attack
  def: 5 // Defense
}
```

Let's have these two trade blows.
For the damage formula, I'll use the great [Arterios formula](https://dic.nicovideo.jp/a/%E3%82%A2%E3%83%AB%E3%83%86%E3%83%AA%E3%82%AA%E3%82%B9%E8%A8%88%E7%AE%97%E5%BC%8F), which is simply attack minus defense (the linked page is in Japanese).

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 10,
}

const goblin = {
  maxHp: 100,
  hp: 100,
  maxMp: 0,
  mp: 0,
  atk: 20,
  def: 5,
}

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtkDamage = hero.atk - goblin.def
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  if (goblin.hp > 0) {
    const goblinAtkDamage = goblin.atk - hero.def
    hero.hp -= goblinAtkDamage
    console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

```console
Hero HP: 100  Goblin HP: 100
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 90  Goblin HP: 75
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 80  Goblin HP: 50
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 70  Goblin HP: 25
The hero attacks! 25 damage to the goblin!
The hero wins!
```

The hero wins with 70 HP left. But this leaves a lot out. Let's think it through further.

## When both sides are rock-hard, the fight goes on forever

What happens if the hero and the goblin both go all in on defense?

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 999, // Rock-hard
}

const goblin = {
  maxHp: 100,
  hp: 100,
  maxMp: 0,
  mp: 0,
  atk: 20,
  def: 999, // Rock-hard
}

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtkDamage = hero.atk - goblin.def
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  if (goblin.hp > 0) {
    const goblinAtkDamage = goblin.atk - hero.def
    hero.hp -= goblinAtkDamage
    console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

The answer is simple: it loops forever. The damage on both sides goes negative, so neither HP ever drops to 0 or below.

As it stands, the moment an enemy shows up with more defense than the hero has attack, you've got a bug. There are plenty of ways to deal with this, but here I'll go with a minimum guaranteed damage system. It means exactly what it says.

```js
const hero = { ...omitted }

const goblin = { ...omitted }

const damageCalculator = (offense, defense) => {
  const damage = offense - defense // attack - defense
  const least = Math.round(offense / 10) // minimum guaranteed damage (1/10 of attack)
  if (damage < least) {
    return least
  }
  return damage
}

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtkDamage = damageCalculator(hero.atk, goblin.def)
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  if (goblin.hp > 0) {
    const goblinAtkDamage = damageCalculator(goblin.atk, hero.def)
    hero.hp -= goblinAtkDamage
    console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

```console
Hero HP: 100  Goblin HP: 100
The hero attacks! 3 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 98  Goblin HP: 97
The hero attacks! 3 damage to the goblin!
The goblin attacks. 2 damage to the hero
:
:
(snip)
:
:
Hero HP: 36  Goblin HP: 4
The hero attacks! 3 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 34  Goblin HP: 1
The hero attacks! 3 damage to the goblin!
The hero wins!
```

Now at least 1/10 of the attack always gets through, so every fight eventually ends.

That said, if you have enemies like Dragon Quest's Liquid Metal Slime, this rule puts the monster at a huge disadvantage. In that case, it's a good idea to set the minimum guaranteed damage to 1.

With that, we have the bare minimum logic for two sides just hitting each other. Next, let's think about skills. With only this, the game just rewards whoever has the biggest muscles.

## The theory that monsters get more varied skills than heroes

First, let's think about skills in general. "Skills" covers a lot of ground.

- Healing skills that restore HP (active)
- Power-strike skills that hit the enemy hard (active)
- Special skills that inflict status effects like poison (active)
- Skills that dodge enemy attacks some of the time (passive)
- Skills that take hits for an ally (passive)
- Skills that raise or lower ally or enemy stats just by being in the party (passive)
- Skills that nullify the skills of everyone on both sides (passive)

And so on. There's no end to skills. Let's think about how to turn them into logic. The problem is that skills vary so much in what they do and when they trigger.

If you were implementing skills, how would you do it?

## Leave it to Yu-Gi-Oh!

In my case, after a lot of thought, I decided to split "Fight" into phases like these.

- Start phase (the very first skills trigger here)
- Set phase (skills that trigger when the battle begins)
- Attack phase (the attacker's skills trigger)
- Defense phase (the defender's skills trigger)
- Damage calculation phase (the actual damage is calculated)
- Attack-after phase (the attacker's skills trigger after damage is calculated)
- Defense-after phase (the defender's skills trigger after damage is calculated)
- Damage phase (the damage worked out through the steps above is taken off HP)

With about this many phases, I was able to implement the logic for fairly complex skills. I only noticed afterward, but this is almost the same as how a turn goes in Yu-Gi-Oh! I'd racked my brain to come up with it on my own, but leave it to Yu-Gi-Oh!

Let's turn this into actual logic.

### Implementing a power strike

For example, let's implement a typical power-strike skill: `spend 5 MP to boost your attack by 250% for one hit`. The skill triggers automatically.

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 10,
  skill: { // new: skills
    attack: {
      name: 'Power Strike',
      info: 'Spend 5 MP to boost your attack by 250% for one hit',
      cost: 5 // MP cost
    }
  }
}

const goblin = {
  maxHp: 300, // <- a little tougher
  hp: 300,
  maxMp: 0,
  mp: 0,
  atk: 20,
  def: 5,
}

const damageCalculator = (offense, defense) => { ...omitted }

const executeAttackPhase = (hero) => {
  if (hero.skill.attack) { // if the hero has an attack skill
    if (hero.mp >= hero.skill.attack.cost) { // and enough MP
      hero.mp -= hero.skill.attack.cost // spend the MP
      return hero.atk * 3.5 // return the hero's attack with the skill
    }
  }
  return hero.atk // return the hero's normal attack
}

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtk = executeAttackPhase(hero) // run the attack phase
  const heroAtkDamage = damageCalculator(heroAtk, goblin.def)
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  if (goblin.hp > 0) {
    const goblinAtkDamage = damageCalculator(goblin.atk, hero.def)
    hero.hp -= goblinAtkDamage
    console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

```console
Hero HP: 100  Goblin HP: 300
The hero attacks! 100 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 90  Goblin HP: 200
The hero attacks! 100 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 80  Goblin HP: 100
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 70  Goblin HP: 75
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 60  Goblin HP: 50
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 50  Goblin HP: 25
The hero attacks! 25 damage to the goblin!
The hero wins!
```

The power strike triggered twice, and the hero won. Power-strike skills are just plain strong, so tuning how much they add and how many times they can be used matters a lot. Good luck with the balancing.

Let's keep going.

### Big defense boost

Next, let's think about `spend 1 MP to double your defense for one hit`. It's similar to the last one, but it triggers at a different time.

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 10,
  skill: {
    attack: {
      name: 'Power Strike',
      info: 'Spend 5 MP to boost your attack by 250% for one hit',
      cost: 5
    },
    defense: { // new skill
      name: 'Iron Guard',
      info: 'Spend 1 MP to double your defense for one hit',
      cost: 1 // MP cost
    }
  }
}

const goblin = { ...omitted }

const damageCalculator = (offense, defense) => { ...omitted }

const executeAttackPhase = (hero) => { ...omitted }

const executeDefensePhase = (hero) => {
  if (hero.skill.defense) { // if the hero has a defense skill
    if (hero.mp >= hero.skill.defense.cost) { // and enough MP
      hero.mp -= hero.skill.defense.cost // spend the MP
      return hero.def * 2 // return the hero's defense with the skill
    }
  }
  return hero.def // return the hero's normal defense
}

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtk = executeAttackPhase(hero)
  const heroAtkDamage = damageCalculator(heroAtk, goblin.def)
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  if (goblin.hp > 0) {
    const heroDefense = executeDefensePhase(hero) // run the defense phase
    const goblinAtkDamage = damageCalculator(goblin.atk, heroDefense)
    hero.hp -= goblinAtkDamage
    console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

```console
Hero HP: 100  Goblin HP: 300
The hero attacks! 100 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 98  Goblin HP: 200
The hero attacks! 25 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 96  Goblin HP: 175
The hero attacks! 25 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 94  Goblin HP: 150
The hero attacks! 25 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 92  Goblin HP: 125
The hero attacks! 25 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 90  Goblin HP: 100
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 80  Goblin HP: 75
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 70  Goblin HP: 50
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 60  Goblin HP: 25
The hero attacks! 25 damage to the goblin!
The hero wins!
```

Now the hero can cut down the damage from enemy attacks with Iron Guard too. If you make it an active skill, timing it against an enemy's big move gives the player a really satisfying moment. On we go.

### Stat boost

Let's think about `multiply the party's attack by 1.2 at the start of battle`. No cost, and it buffs just by being there. A seriously strong character.

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 10,
  skill: {
    attack: {
      name: 'Power Strike',
      info: 'Spend 5 MP to boost your attack by 250% for one hit',
      cost: 5
    },
    defense: {
      name: 'Iron Guard',
      info: 'Spend 1 MP to double your defense for one hit',
      cost: 1
    },
    set: { // new skill
      name: 'Stat Boost',
      info: "Multiply the party's attack by 1.2 at the start of battle",
      cost: 0
    },
  }
}

const goblin = { ...omitted }

const damageCalculator = (offense, defense) => { ...omitted }

const executeAttackPhase = (hero) => { ...omitted }

const executeDefensePhase = (hero) => { ...omitted }

const executeSetPhase = (hero) => {
  if (hero.skill.set) { // if the hero has a set skill
    hero.atk = hero.atk * 1.2 // multiply attack by 1.2
  }
}

executeSetPhase(hero) // run the set phase

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtk = executeAttackPhase(hero)
  const heroAtkDamage = damageCalculator(heroAtk, goblin.def)
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  if (goblin.hp > 0) {
    const heroDefense = executeDefensePhase(hero)
    const goblinAtkDamage = damageCalculator(goblin.atk, heroDefense)
    hero.hp -= goblinAtkDamage
    console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

```console
Hero HP: 100  Goblin HP: 300
The hero attacks! 121 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 98  Goblin HP: 179
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 96  Goblin HP: 148
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 94  Goblin HP: 117
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 92  Goblin HP: 86
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
-------------------
Hero HP: 90  Goblin HP: 55
The hero attacks! 31 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 80  Goblin HP: 24
The hero attacks! 31 damage to the goblin!
The hero wins!
```

Stat boost skills really are strong. Pairing a stat boost with a power strike leads straight to broken balance, so be careful. Let's keep it moving.

### Status effects

Now let's think about `poison the enemy when attacking`. This time, say the poison always lands.

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 10,
  skill: {
    attack: {
      name: 'Power Strike',
      info: 'Spend 5 MP to boost your attack by 250% for one hit',
      cost: 5
    },
    defense: {
      name: 'Iron Guard',
      info: 'Spend 1 MP to double your defense for one hit',
      cost: 1
    },
    set: {
      name: 'Stat Boost',
      info: "Multiply the party's attack by 1.2 at the start of battle",
      cost: 0
    },
    attackAfter: { // new skill
      name: 'Venom Strike',
      info: 'Poison the enemy when attacking',
      cost: 0
    },
  }
}

const goblin = { ...omitted }

const damageCalculator = (offense, defense) => { ...omitted }

const executeAttackPhase = (hero) => { ...omitted }

const executeDefensePhase = (hero) => { ...omitted }

const executeSetPhase = (hero) => { ...omitted }

const executeAttackAfterPhase = (hero) => {
  if (hero.skill.attackAfter) { // if the hero has an attack-after skill
    goblin.status = 'poison' // Poison: damage equal to 1/10 of HP every turn
  }
}

executeSetPhase(hero)

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtk = executeAttackPhase(hero)
  const heroAtkDamage = damageCalculator(heroAtk, goblin.def)
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  executeAttackAfterPhase(hero) // run the attack-after phase
  if (goblin.hp > 0) {
    const heroDefense = executeDefensePhase(hero)
    const goblinAtkDamage = damageCalculator(goblin.atk, heroDefense)
    hero.hp -= goblinAtkDamage
    console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    // status effect phase
    if (goblin.status === 'poison') {
      const poisonDamage = Math.round(goblin.hp / 10)
      goblin.hp -= poisonDamage
      console.log(`The goblin takes ${poisonDamage} poison damage!`)
    }
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

```console
Hero HP: 100  Goblin HP: 300
The hero attacks! 121 damage to the goblin!
The goblin attacks. 2 damage to the hero
The goblin takes 18 poison damage!
-------------------
Hero HP: 98  Goblin HP: 161
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
The goblin takes 13 poison damage!
-------------------
Hero HP: 96  Goblin HP: 117
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
The goblin takes 9 poison damage!
-------------------
Hero HP: 94  Goblin HP: 77
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
The goblin takes 5 poison damage!
-------------------
Hero HP: 92  Goblin HP: 41
The hero attacks! 31 damage to the goblin!
The goblin attacks. 2 damage to the hero
The goblin takes 1 poison damage!
-------------------
Hero HP: 90  Goblin HP: 9
The hero attacks! 31 damage to the goblin!
The hero wins!
```

The poison is applied in the attack-after phase. Guaranteed poison is too strong, so in a real game I think it's better to make it a chance. The hero is getting pretty beefy! But there's more.

## Evasion

Next, let's implement a skill that `dodges attacks 50% of the time`. Ninjas and thieves tend to have this one.

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 10,
  skill: {
    attack: {
      name: 'Power Strike',
      info: 'Spend 5 MP to boost your attack by 250% for one hit',
      cost: 5
    },
    defense: {
      name: 'Iron Guard',
      info: 'Spend 1 MP to double your defense for one hit',
      cost: 1
    },
    set: {
      name: 'Stat Boost',
      info: "Multiply the party's attack by 1.2 at the start of battle",
      cost: 0
    },
    attackAfter: {
      name: 'Venom Strike',
      info: 'Poison the enemy when attacking',
      cost: 0
    },
    defenseAfter: { // new skill
      name: 'Evade',
      info: 'Dodge attacks 50% of the time',
      cost: 0
    }
  }
}

const goblin = { ...omitted }

const damageCalculator = (offense, defense) => { ...omitted }

const executeAttackPhase = (hero) => { ...omitted }

const executeDefensePhase = (hero) => { ...omitted }

const executeSetPhase = (hero) => { ...omitted }

const executeAttackAfterPhase = (hero) => { ...omitted }

const executeDefenseAfterPhase = (hero) => {
  if (hero.skill.defenseAfter) { // if the hero has a defense-after skill
    if (Math.random() > 0.5) {
      return true // evasion check
    }
  }
  return false // evasion check
}

executeSetPhase(hero)

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtk = executeAttackPhase(hero)
  const heroAtkDamage = damageCalculator(heroAtk, goblin.def)
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  executeAttackAfterPhase(hero)
  if (goblin.hp > 0) {
    const heroDefense = executeDefensePhase(hero)
    const goblinAtkDamage = damageCalculator(goblin.atk, heroDefense)
    const avoidanceFlg = executeDefenseAfterPhase(hero) // run the defense-after phase
    if (!avoidanceFlg) {
      hero.hp -= goblinAtkDamage
      console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    } else {
      console.log(`The hero dodged the goblin's attack!`)
    }

    if (goblin.status === 'poison') {
      const poisonDamage = Math.round(goblin.hp / 10)
      goblin.hp -= poisonDamage
      console.log(`The goblin takes ${poisonDamage} poison damage!`)
    }
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

Now the hero dodges enemy attacks 50% of the time. An even beefier hero. Let's make the next one the last.

## A skill that seals every skill

Let's implement a skill where `no one on either side can use skills`. A catastrophe of a skill. Since the monster has no skills set, it's all downside.

```js
const hero = {
  maxHp: 100,
  hp: 100,
  maxMp: 10,
  mp: 10,
  atk: 30,
  def: 10,
  skill: {
    attack: {
      name: 'Power Strike',
      info: 'Spend 5 MP to boost your attack by 250% for one hit',
      cost: 5
    },
    defense: {
      name: 'Iron Guard',
      info: 'Spend 1 MP to double your defense for one hit',
      cost: 1
    },
    set: {
      name: 'Stat Boost',
      info: "Multiply the party's attack by 1.2 at the start of battle",
      cost: 0
    },
    attackAfter: {
      name: 'Venom Strike',
      info: 'Poison the enemy when attacking',
      cost: 0
    },
    defenseAfter: {
      name: 'Evade',
      info: 'Dodge attacks 50% of the time',
      cost: 0
    },
    start: { // new skill
      name: 'Skill Seal',
      info: 'No one on either side can use skills',
      cost: 0
    },
  }
}

const goblin = { ...omitted }

const damageCalculator = (offense, defense) => { ...omitted }

const executeAttackPhase = (hero) => { ...omitted }

const executeDefensePhase = (hero) => { ...omitted }

const executeSetPhase = (hero) => { ...omitted }

const executeAttackAfterPhase = (hero) => { ...omitted }

const executeDefenseAfterPhase = (hero) => { ...omitted }

const executeStartPhase = (hero) => {
  if (hero.skill.start) { // if the hero has a start skill
    hero.skill = {}
    console.log("Everyone's skills are sealed!")
  }
}

executeStartPhase(hero) // run the start phase

executeSetPhase(hero)

while (hero.hp > 0 && goblin.hp > 0) {
  console.log(`Hero HP: ${hero.hp}  Goblin HP: ${goblin.hp}`)
  const heroAtk = executeAttackPhase(hero)
  const heroAtkDamage = damageCalculator(heroAtk, goblin.def)
  goblin.hp -= heroAtkDamage
  console.log(`The hero attacks! ${heroAtkDamage} damage to the goblin!`)
  executeAttackAfterPhase(hero)
  if (goblin.hp > 0) {
    const heroDefense = executeDefensePhase(hero)
    const goblinAtkDamage = damageCalculator(goblin.atk, heroDefense)
    const avoidanceFlg = executeDefenseAfterPhase(hero)
    if (!avoidanceFlg) {
      hero.hp -= goblinAtkDamage
      console.log(`The goblin attacks. ${goblinAtkDamage} damage to the hero`)
    } else {
      console.log(`The hero dodged the goblin's attack!`)
    }

    if (goblin.status === 'poison') {
      const poisonDamage = Math.round(goblin.hp / 10)
      goblin.hp -= poisonDamage
      console.log(`The goblin takes ${poisonDamage} poison damage!`)
    }
    console.log('-------------------')
  }
}

if (hero.hp) {
  console.log('The hero wins!')
} else {
  console.log('The goblin wins!')
}
```

```console
Everyone's skills are sealed!
Hero HP: 100  Goblin HP: 300
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 90  Goblin HP: 275
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 80  Goblin HP: 250
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 70  Goblin HP: 225
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 60  Goblin HP: 200
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 50  Goblin HP: 175
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 40  Goblin HP: 150
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 30  Goblin HP: 125
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 20  Goblin HP: 100
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
Hero HP: 10  Goblin HP: 75
The hero attacks! 25 damage to the goblin!
The goblin attacks. 10 damage to the hero
-------------------
The goblin wins!
```

This is exactly what the start phase is for. All of the hero's skills were sealed, and our illegally juiced-up hero lost to a goblin.

And they all lived happily ever after.

## Wrapping up

The "Fight" command is something you use without a second thought when you play games, but once you work out the logic yourself and put it into code, you notice all sorts of things. If it sounds fun, give it a try. It's good training for logical thinking, too.

---

**Related post**

- [The prompts I used to get GPT-4 to build a Tetris-style puzzle game](https://0rga.org/en/blog/gpt4-tetris-prompt)
