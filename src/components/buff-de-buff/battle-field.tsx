import type { StatusValue } from '#/lib/buff-de-buff/describe'
import { type Battle, type EnemyForm, FOE, natureNames, US } from '#/lib/buff-de-buff/engine'
import type { Hud } from '#/lib/buff-de-buff/playback'
import type { Save, SavedGame } from '#/lib/buff-de-buff/save'
import { muteSound, playLevelUp, playTap, wakeSound } from '#/lib/buff-de-buff/sound'
import { Icon } from './icon'
import { activeStatuses, HealthBar, StatusChips } from './parts'
import { FoeSprite, Sprite } from './sprite'
import type { BattleProps } from './use-battle'
import type { FieldRefs } from './use-battle-scene'

export function SoundToggle({ save, update }: SavedGame) {
  return (
    <button
      type="button"
      className="bdb-tool"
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

/** What the party has grown to on a 出撃. */
export const Level = ({ level }: { level: number }) => (
  <span className="bdb-level">
    Lv<b>{level}</b>
  </span>
)

/** The level just reached. A gleam carries the number up from the one before. */
export const LevelUp = ({ level }: { level: number }) => (
  <span className="bdb-level">
    Lv
    <span className="bdb-climb">
      <b aria-hidden="true">{level - 1}</b>
      <b onAnimationStart={playLevelUp}>{level}</b>
      <i aria-hidden="true" />
    </span>
  </span>
)

/** What the party has left for the battles ahead. */
export function Health({ hp, max }: { hp: number; max: number }) {
  return (
    <span className="bdb-health" role="img" aria-label={`味方のHP ${max}のうち${hp}`}>
      <Icon name="heart" />
      <b>{hp}</b>/{max}
    </span>
  )
}

export function BattleBar({
  stage,
  save,
  update,
  leave,
  trek,
  openRelics
}: Pick<BattleProps, 'stage' | 'save' | 'update' | 'leave' | 'trek'> & { openRelics: () => void }) {
  const nextSpeed: Save['speed'] = save.speed === 4 ? 1 : save.speed * 2
  return (
    <header className="bdb-top">
      <button
        type="button"
        className="bdb-tool bdb-back"
        aria-label={trek ? '出撃を中断' : '面を選ぶ'}
        onClick={leave}
      >
        <Icon name="back" />
      </button>
      <h1>
        <span>{stage.id}</span>
        {/* The gauge already says the name when the stage is called after its enemy. */}
        <span className={stage.name === stage.battle.forms[0].name ? 'sr-only' : undefined}>
          {stage.name}
        </span>
      </h1>
      <div className="bdb-top__tools">
        {!!trek?.run.relics.length && (
          <button
            type="button"
            className="bdb-tool"
            aria-label={`形見 ${trek.run.relics.length}個`}
            onClick={openRelics}
          >
            <Icon name="relic" />
            <span>
              <b>{trek.run.relics.length}</b>
            </span>
          </button>
        )}
        <button
          type="button"
          className="bdb-tool"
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
export function Natures({ form }: { form: Pick<EnemyForm, 'weak' | 'resist'> }) {
  if (!form.weak && !form.resist) return null
  return (
    <span className="bdb-natures">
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
  level,
  hud,
  order,
  fallback,
  onFoe,
  onPick
}: {
  refs: FieldRefs
  battle: Battle
  level?: number
  hud: Hud
  order: string[]
  fallback: boolean
  onFoe: () => void
  onPick: (status: StatusValue) => void
}) {
  const current = battle.forms[hud.form]
  return (
    <>
      <div className="bdb-fx" ref={refs.fx} aria-hidden="true" />
      <canvas className="bdb-stage" ref={refs.canvas} aria-hidden="true" tabIndex={-1} />
      <div className="bdb-field">
        <div className="bdb-field__enemy">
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
            className="bdb-fallback"
            style={{ '--per-row': Math.ceil(Math.sqrt(order.length * 1.6)) } as React.CSSProperties}
          >
            {order.map((id) => (
              <Sprite key={id} id={id} />
            ))}
          </div>
        )}
        <div className="bdb-field__pops" ref={refs.overlay} aria-hidden="true" />
      </div>
      <div className="bdb-gauge is-foe" ref={refs.foeHud}>
        <div className="bdb-gauge__head">
          <button type="button" className="bdb-gauge__name" aria-haspopup="dialog" onClick={onFoe}>
            {current.name}
          </button>
          {battle.forms.length > 1 ? (
            <span
              className="bdb-forms"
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
        <StatusChips
          active={activeStatuses(FOE, hud.statuses[FOE], hud.stacks?.[FOE])}
          onPick={onPick}
        />
      </div>
      <div className="bdb-gauge is-party" ref={refs.partyHud}>
        <div className="bdb-gauge__head">
          <span className="bdb-gauge__name">味方</span>
          {level && <Level level={level} />}
        </div>
        <HealthBar value={hud.hp[US]} max={battle.hp} label="味方のHP" />
        <StatusChips
          active={activeStatuses(US, hud.statuses[US], hud.stacks?.[US])}
          onPick={onPick}
        />
      </div>
    </>
  )
}
