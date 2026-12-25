export type TutorialStep = {
  id: 'foe' | 'unit' | 'move' | 'enemy' | 'roster' | 'members' | 'round'
  text: string
}

/** Each step explains one control or rule on the first stage that has it. */
export const tutorials: Record<string, TutorialStep[]> = {
  '1-1': [
    { id: 'foe', text: '敵をタップすると、HPや弱点がわかる。' },
    { id: 'unit', text: '味方をタップすると、技の詳細と効果の範囲がわかる。' },
    {
      id: 'move',
      text: '味方をドラッグして別の味方に重ねると、順番が入れ替わる。隙間に置くと、そこに移る。'
    }
  ],
  '1-3': [{ id: 'enemy', text: '赤いカードは敵の番。タップすると、技の詳細がわかる。' }],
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
export function nextStep(stage: string, done: ReadonlySet<TutorialStep['id']>) {
  return tutorials[stage]?.find((step) => !done.has(step.id))
}
