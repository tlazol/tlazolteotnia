import type { StatusValue } from '#/lib/ichiretsu/describe'
import { type Battle, type EnemyForm, FOE, natureNames, US } from '#/lib/ichiretsu/engine'
import type { Hud } from '#/lib/ichiretsu/playback'
import type { Save } from '#/lib/ichiretsu/save'
import { muteSound, playTap, wakeSound } from '#/lib/ichiretsu/sound'
import { Icon } from './icon'
import { activeStatuses, HealthBar, StatusChips } from './parts'
import { FoeSprite, Sprite } from './sprite'
import type { BattleProps } from './use-battle'
import type { FieldRefs } from './use-battle-scene'

export function SoundToggle({ save, update }: Pick<BattleProps, 'save' | 'update'>) {
  return (
    <button
      type="button"
      className="hi-tool"
      aria-label="効果音"
      aria-pressed={save.sound}
      onClick={() => {
        if (save.sound) muteSound()
        else {
          wakeSound()
          playTap('pick')
        }
        update({ sound: !save.sound })
      }}
    >
      <Icon name={save.sound ? 'sound' : 'mute'} />
    </button>
  )
}

export function BattleBar({
  stage,
  save,
  update,
  leave
}: Pick<BattleProps, 'stage' | 'save' | 'update' | 'leave'>) {
  const nextSpeed: Save['speed'] = save.speed === 4 ? 1 : save.speed * 2
  return (
    <header className="hi-top">
      <button type="button" className="hi-tool hi-back" aria-label="面を選ぶ" onClick={leave}>
        <Icon name="back" />
      </button>
      <h1>
        <span>{stage.id}</span>
        {/* The gauge already says the name when the stage is called after its enemy. */}
        <span className={stage.name === stage.battle.forms[0].name ? 'sr-only' : undefined}>
          {stage.name}
        </span>
      </h1>
      <div className="hi-top__tools">
        <button
          type="button"
          className="hi-tool"
          aria-label={`戦闘速度 ${save.speed}倍。次は${nextSpeed}倍`}
          onClick={() => update({ speed: nextSpeed })}
        >
          <Icon name="speed" />
          <span>
            <b>{save.speed}</b>倍
          </span>
        </button>
        <SoundToggle save={save} update={update} />
      </div>
    </header>
  )
}

/** The one thing worth knowing about an enemy at a glance: what hurts it, and what does not. */
export function Natures({ form }: { form: EnemyForm }) {
  if (!form.weak && !form.resist) return null
  return (
    <span className="hi-natures">
      {form.weak && (
        <span>
          弱点<b>{form.weak.map((nature) => natureNames[nature]).join('・')}</b>
        </span>
      )}
      {form.resist && (
        <span className="is-resist">
          耐性<b>{form.resist.map((nature) => natureNames[nature]).join('・')}</b>
        </span>
      )}
    </span>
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
          <div
            className="hi-fallback"
            style={{ '--across': Math.ceil(Math.sqrt(order.length * 1.6)) } as React.CSSProperties}
          >
            {order.map((id) => (
              <Sprite key={id} id={id} />
            ))}
          </div>
        )}
        <div className="hi-field__pops" ref={refs.overlay} aria-hidden="true" />
      </div>
      <div className="hi-gauge is-foe" ref={refs.foeHud}>
        <div className="hi-gauge__head">
          <button type="button" className="hi-gauge__name" aria-haspopup="dialog" onClick={onFoe}>
            {current.name}
          </button>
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
          <Natures form={current} />
        </div>
        <HealthBar value={hud.hp[FOE]} max={current.hp} label="敵のHP" />
        <StatusChips active={activeStatuses(FOE, hud.statuses[FOE])} onPick={onPick} />
      </div>
      <div className="hi-gauge is-party" ref={refs.partyHud}>
        <div className="hi-gauge__head">
          <span className="hi-gauge__name">味方</span>
        </div>
        <HealthBar value={hud.hp[US]} max={battle.hp} label="味方のHP" />
        <StatusChips active={activeStatuses(US, hud.statuses[US])} onPick={onPick} />
      </div>
    </>
  )
}
