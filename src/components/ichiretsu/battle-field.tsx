import type { StatusValue } from '#/lib/ichiretsu/describe'
import { type Battle, FOE, US } from '#/lib/ichiretsu/engine'
import type { Hud } from '#/lib/ichiretsu/playback'
import { muteSound, wakeSound } from '#/lib/ichiretsu/sound'
import { Icon } from './icon'
import { activeStatuses, HealthBar, StatusChips } from './parts'
import { FoeSprite, Sprite } from './sprite'
import type { BattleProps, FieldRefs } from './use-battle'

export function BattleBar({
  stage,
  save,
  update,
  leave
}: Pick<BattleProps, 'stage' | 'save' | 'update' | 'leave'>) {
  const nextSpeed = save.speed === 4 ? 1 : save.speed * 2
  return (
    <header className="hi-bar">
      <button type="button" className="hi-tool" aria-label="面を選ぶ" onClick={leave}>
        <Icon name="back" />
      </button>
      <h1>
        <small>{stage.id}</small> {stage.name}
      </h1>
      <div className="hi-bar__tools">
        <button
          type="button"
          className="hi-tool"
          aria-label={`戦闘速度 ${save.speed}倍。次は${nextSpeed}倍`}
          onClick={() => update({ speed: nextSpeed })}
        >
          <Icon name="speed" />
          {save.speed}倍
        </button>
        <button
          type="button"
          className="hi-tool"
          aria-label="効果音"
          aria-pressed={save.sound}
          onClick={() => {
            if (save.sound) muteSound()
            else wakeSound()
            update({ sound: !save.sound })
          }}
        >
          <Icon name={save.sound ? 'sound' : 'mute'} />
        </button>
      </div>
    </header>
  )
}

export function BattleField({
  refs,
  battle,
  hud,
  order,
  fallback,
  onFoe,
  onPick
}: {
  refs: FieldRefs
  battle: Battle
  hud: Hud
  order: string[]
  fallback: boolean
  onFoe: () => void
  onPick: (status: StatusValue) => void
}) {
  const current = battle.forms[hud.form]
  return (
    <>
      <div className="hi-fx" ref={refs.fx} aria-hidden="true" />
      <canvas className="hi-stage" ref={refs.canvas} aria-hidden="true" tabIndex={-1} />
      <div className="hi-field">
        <div className="hi-field__enemy">
          <button
            type="button"
            ref={refs.foeTarget}
            aria-label={`${current.name}の情報`}
            aria-haspopup="dialog"
            onClick={onFoe}
          >
            {fallback && <FoeSprite art={current.art} />}
          </button>
        </div>
        {fallback && (
          <div className="hi-fallback">
            {order.map((id) => (
              <Sprite key={id} id={id} />
            ))}
          </div>
        )}
        <div className="hi-field__pops" ref={refs.overlay} aria-hidden="true" />
        <div className="hi-plate is-foe" ref={refs.foeHud}>
          <StatusChips active={activeStatuses(FOE, hud.statuses[FOE])} onPick={onPick} />
          <button type="button" className="hi-plate__name" aria-haspopup="dialog" onClick={onFoe}>
            {current.name} ›
            {battle.forms.length > 1 ? (
              <span
                className="hi-forms"
                role="img"
                aria-label={`全${battle.forms.length}形態のうち第${hud.form + 1}形態`}
              >
                {battle.forms.map((form, i) => (
                  <i
                    key={form.name}
                    data-state={i < hud.form ? 'gone' : i === hud.form ? 'now' : ''}
                  />
                ))}
              </span>
            ) : null}
          </button>
          <HealthBar value={hud.hp[FOE]} max={current.hp} label="敵のHP" />
        </div>
        <div className="hi-plate is-party" ref={refs.partyHud}>
          <span className="hi-plate__name">味方</span>
          <HealthBar value={hud.hp[US]} max={battle.hp} label="味方のHP" />
          <StatusChips active={activeStatuses(US, hud.statuses[US])} onPick={onPick} />
        </div>
      </div>
    </>
  )
}
