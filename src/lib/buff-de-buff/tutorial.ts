import { attacks } from './engine.ts'
import { getUnit } from './units.ts'

type Order = readonly string[]
export type TutorialStep = {
  id:
    | 'intro'
    | 'goal'
    | 'move'
    | 'effects'
    | 'fight'
    | 'charge'
    | 'boost'
    | 'unit'
    | 'enemy'
    | 'shield'
    | 'foe'
    | 'hint'
    | 'poison'
    | 'roster'
    | 'members'
    | 'round'
  /** The part between ** stands out, for those who only glance at the bubble. */
  text: string | ((order: Order) => string)
  /** Whom to drag, and onto whom. A hand shows it. */
  drag?: (order: Order) => [from: string, onto: string]
  /** The bubble has no OK button and stays until the order gets there. */
  until?: (order: Order) => boolean
}

const spells: Record<string, string> = {
  priest: '僧侶のバフ（強化）',
  wizard: '魔法使いのデバフ（弱体化）'
}
/** On 1-1, whatever is cast after the warrior has no attack left to help. */
const wasted = (order: Order) =>
  order
    .slice(order.indexOf('warrior') + 1)
    .map((id) => spells[id])
    .join('と')

const last = (order: Order) => order[order.length - 1]

/** On 1-2, whoever attacks before the priest misses the boost. Every win has both after it. */
const unboosted = (order: Order) =>
  order
    .slice(0, order.indexOf('priest'))
    .filter((id) => id !== 'mentor')
    .map((id) => getUnit(id).name)

/** On 1-2, the mentor moved where the bubble says. Before the weaker attacker counts too: the next
 * bubble has the player compare the two. */
export const chargesAttack = (order: Order) => {
  const next = order.includes('mentor') && order[order.indexOf('mentor') + 1]
  return !!next && attacks(getUnit(next).ops)
}

/** Each step explains one control or rule on the first stage that has it.
 * Only 1-1 gives its answer away. 1-2 says how to choose whom to charge, but not the name.
 * 1-4 explains no rule. It lets the player go, and shows where the hint is. */
export const tutorials: Record<string, TutorialStep[]> = {
  '1-1': [
    {
      id: 'intro',
      text: '味方の行動順を決めて戦おう。\n**行動順ですべてが決まる！**\n攻撃の前に、味方を強く、\n敵を弱くしまくろう！'
    },
    {
      id: 'goal',
      text: 'この「とどめの一撃」の前に、\n**敵のHPを0にすれば勝ち！**'
    },
    {
      id: 'move',
      text: (order) =>
        `戦士が先に攻撃すると、${wasted(order)}が効かない。\n**戦士をドラッグで\n${getUnit(last(order)).name}に重ねて\n順番を入れ替えよう！**`,
      drag: (order) => ['warrior', last(order)],
      until: (order) => !wasted(order)
    },
    {
      // In the opening order the warrior has no face underneath yet.
      id: 'effects',
      text: 'かかっているバフとデバフは\n**カードの下に出る！**\n緑の枠はバフ、紫はデバフ。\n顔は、それをかけた人。'
    },
    {
      id: 'fight',
      text: 'バフで2倍、デバフでさらに2倍。\n戦士の12ダメージが48になる！\n**「戦う」を押そう！**',
      // Winning clears the stage, which ends the tutorial.
      until: () => false
    }
  ],
  '1-2': [
    {
      id: 'charge',
      text: '老師の「ためる」は、次に攻撃する1人だけダメージが3倍。一番ダメージを出せる味方の直前に動かそう。'
    },
    {
      id: 'unit',
      text: '味方をタップすると、技の威力と効果の範囲がわかる。戦士と剣士を比べてみよう。'
    },
    {
      id: 'boost',
      text: (order) => {
        const missed = unboosted(order)
        const waste =
          missed.length > 1
            ? '僧侶もこの位置だと、「戦神の恩寵」の意味がない。'
            : `僧侶がこの位置だと、${missed[0]}に「戦神の恩寵」が効かない。`
        return `${waste}\n${missed.join('と')}より前に動かそう。`
      },
      until: (order) => !unboosted(order).length
    }
  ],
  '1-3': [
    {
      id: 'enemy',
      text: '赤いカードは敵の番。「こん棒」は26ダメージ、味方のHPは24。その前に守ろう。'
    },
    {
      id: 'shield',
      text: '盾兵をタップして、技を見てみよう。障壁があれば、「こん棒」を1回耐えられる。'
    },
    { id: 'foe', text: '敵をタップすると、HPや技の詳細がわかる。' }
  ],
  '1-4': [
    {
      id: 'hint',
      text: 'ここからは自由に戦おう。\n**味方の技を知り尽くし、\n勝てる順番を探り出せ！**\n行き詰まったら、ここを押すとヒントが見られる。'
    }
  ],
  '1-5': [
    {
      id: 'poison',
      text: '毒と猛毒は、次のターンから\n**毎ターンダメージ！**\n毒は1ずつ減り、\n猛毒は1ずつ増える。'
    }
  ],
  '3-1': [
    { id: 'roster', text: 'この面からは、戦う味方を自分で選ぶ。「編成」を開いてみよう。' },
    {
      id: 'members',
      text: '「外す」で枠を空けて、「追加」で入れる。味方をタップすると、技の詳細がわかる。'
    }
  ],
  '3-5': [
    {
      id: 'foe',
      text: 'この面の敵は3匹。倒すと次が現れる。敵のデバフは消えるが、味方のバフは残る。'
    }
  ],
  '3-7': [{ id: 'round', text: 'この面は、同じ順番で2周する。ここを押すと、2周目の予定がわかる。' }]
}

/** Players may use the controls in any order, so skip the steps they already did. */
export function nextStep(stage: string, done: ReadonlySet<TutorialStep['id']>, order: Order) {
  const step = tutorials[stage]?.find(({ id, until }) => !(until ? until(order) : done.has(id)))
  if (!step) return
  const { id, text, drag, until } = step
  return {
    id,
    text: typeof text === 'string' ? text : text(order),
    drag: drag?.(order),
    waits: !!until
  }
}

/** A stranger to the genre cannot tell from the turn limit alone what went wrong on 1-1. */
export function defeatLesson(stage: string, order: Order) {
  const late = stage === '1-1' && wasted(order)
  return late ? `戦士が先に攻撃したので、${late}が効かなかった。` : undefined
}

/** Losing at once would be a newcomer's first impression, so 1-1 starts only in an order that wins. */
export const holdsBattle = (stage: string, order: Order) => stage === '1-1' && !!wasted(order)
