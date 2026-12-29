import { type ReactNode, useMemo, useRef, useState } from 'react'
import { statusText } from '#/lib/buff-de-buff/describe'
import { US } from '#/lib/buff-de-buff/engine'
import type { SavedGame } from '#/lib/buff-de-buff/save'
import { amountText, type StatusId, statuses } from '#/lib/buff-de-buff/statuses'
import {
  ASPIRANTS,
  aspirants,
  BATTLES,
  FOUNDERS,
  foeAt,
  headFor,
  healing,
  hold,
  LINE,
  maxHp,
  muster,
  newTrek,
  openLanes,
  RELIC_EVERY,
  type Relic,
  readTrek,
  recruit,
  recruits,
  relicOffers,
  relicsOf,
  rewardAhead,
  settle,
  type Trek,
  takeRelic,
  trekMap,
  trekStage,
  trekStep,
  wayAhead,
  writeTrek
} from '#/lib/buff-de-buff/trek'
import { getUnit, type Role, roles, type Unit } from '#/lib/buff-de-buff/units'
import { BattleScreen } from './battle'
import { Health, Natures } from './battle-field'
import { Icon, StatusIcon } from './icon'
import { activeStatuses, UnitDetail } from './parts'
import { Candidate, type RoleTab, RoleTabs } from './roster'
import { FoePortrait, Sprite } from './sprite'
import { type Place, RewardMark, samePlace, TrekMap } from './trek-map'
import type { TrekBattle } from './use-battle'
import { FoeInfo, Sheet, Window } from './windows'

/** 出撃, from the way in to the way out. Each step waits behind the curtain. */
export function TrekScreen({
  save,
  update,
  leave,
  cross
}: SavedGame & { leave: () => void; cross: (swap: () => void) => void }) {
  const [paused] = useState(readTrek)
  /** The step on the screen. The record runs ahead of it while a battle is being played. */
  const [trek, setTrek] = useState<Trek>()
  const latest = useRef<Trek>(undefined)
  function commit(next: Trek) {
    latest.current = next
    writeTrek(next)
  }
  function advance(next: Trek) {
    commit(next)
    cross(() => setTrek(next))
  }
  const depart = () => advance(newTrek(Math.floor(Math.random() * 2 ** 32)))

  if (!trek) return <Gate paused={paused} depart={depart} resume={advance} leave={leave} />
  const step = trekStep(trek)
  const key = `${trek.seed}/${trek.won}/${step}`
  if (step === 'fight')
    return (
      <TrekFight
        key={key}
        trek={trek}
        latest={() => latest.current ?? trek}
        commit={commit}
        advance={advance}
        save={save}
        update={update}
        leave={leave}
      />
    )
  if (step === 'cleared' || step === 'lost')
    return <Ending trek={trek} depart={depart} leave={leave} />
  if (step === 'route') return <Route key={key} trek={trek} advance={advance} leave={leave} />
  return <Choice key={key} trek={trek} step={step} advance={advance} leave={leave} />
}

function TrekFight({
  trek,
  latest,
  commit,
  advance,
  save,
  update,
  leave
}: SavedGame & {
  trek: Trek
  latest: () => Trek
  commit: (next: Trek) => void
  advance: (next: Trek) => void
  leave: () => void
}) {
  // A new stage would rebuild the scene.
  const [stage] = useState(() => trekStage(trek))
  const [shown, setShown] = useState(trek)
  const won = shown.won > trek.won
  const battle: TrekBattle = {
    past: trek.past,
    spoils: (hp) => spoils(trek, hp),
    command: won ? '進む' : trekStep(shown) === 'lost' ? '結果へ' : undefined,
    arrange: (order) => commit({ ...latest(), order }),
    hold: () => commit(hold(latest())),
    settle: (result) => commit(settle(latest(), result)),
    reveal: () => setShown(latest()),
    next: () => advance(latest())
  }
  return (
    <BattleScreen
      stage={stage}
      initial={trek.order}
      save={save}
      update={update}
      leave={leave}
      go={leave}
      trek={battle}
    />
  )
}

/** Beating the last enemy brings nothing more than the end. */
function spoils(trek: Trek, hp: number) {
  const reward = rewardAhead(trek)
  const healed = healing(trek, hp)
  return [
    reward === 'ally' && '仲間が1人加わる',
    healed ? `HPが${healed}回復した` : reward === 'rest' && 'HPは減っていない',
    reward && (trek.won + 1) % RELIC_EVERY === 0 && '形見を1つ選べる'
  ].filter((text) => typeof text === 'string')
}

function Gate({
  paused,
  depart,
  resume,
  leave
}: {
  paused?: Trek
  depart: () => void
  resume: (trek: Trek) => void
  leave: () => void
}) {
  return (
    <main className="bdb-trek" data-chapter={4}>
      <div className="bdb-scenery" />
      <TrekTop leave={leave} />
      <section className="bdb-trek__gate">
        <h1>
          出撃<small>（β版）</small>
        </h1>
        <ul>
          <li>
            <b>{BATTLES}</b>
            戦を続けて勝ち抜く。地図を見て、次に戦う敵を選びながら進む。
          </li>
          <li>減ったHPは次の戦いに持ち越す。なくなると、そこで終わり。</li>
          <li>
            勝つと、敵ごとに決まった報酬がある。
            <RewardMark reward="ally" />
            なら1人が加わり、
            <RewardMark reward="rest" />
            なら最大HPの半分が戻る。
            {RELIC_EVERY}戦勝つごとに形見も1つ選ぶ。
          </li>
          <li>
            {ASPIRANTS}人から{FOUNDERS}人を選んで出発する。戦えるのは{LINE}人まで。
          </li>
          <li>
            全員が動いても敵が残っていれば「重い一撃」を受け、編成と行動順を変えて次の周へ進む。周に限りはないが、進むたびに敵の攻撃が1発ずつ増える。
          </li>
        </ul>
      </section>
      {paused && (
        <div className="bdb-commands">
          <button type="button" className="bdb-tool" onClick={depart}>
            <Icon name="reset" /> 最初から
          </button>
        </div>
      )}
      <button
        type="button"
        className="bdb-button bdb-go"
        onClick={() => (paused ? resume(paused) : depart())}
      >
        {paused ? '続きから' : '出発'}
      </button>
    </main>
  )
}

function TrekTop({ trek, leave }: { trek?: Trek; leave: () => void }) {
  return (
    <header className="bdb-top">
      <button type="button" className="bdb-tool bdb-back" onClick={leave}>
        <Icon name="back" />
        タイトル
      </button>
      {trek && (
        <>
          <ol className="bdb-stride" aria-label={`${BATTLES}戦のうち${trek.won}戦を突破`}>
            {Array.from({ length: BATTLES }, (_, i) => (
              <li key={i} data-state={i < trek.won ? 'won' : i === trek.won ? 'next' : undefined} />
            ))}
          </ol>
          <Health hp={maxHp(trek) - trek.hurt} max={maxHp(trek)} />
        </>
      )}
    </header>
  )
}

/** Whoever the party can go to next, large enough to be known again on the map. It is there that one
 * of them is chosen, so here they can only be looked at. */
function FoesAhead({ trek, look }: { trek: Trek; look: (place: Place) => void }) {
  const row = trek.won
  const lanes = wayAhead(trek)[row]
  const fork = lanes.length > 1
  return (
    <section className="bdb-choice__foes" aria-label="次の敵" data-fork={fork || undefined}>
      {fork && <p>次はどちらかと戦う</p>}
      {lanes.map((lane) => {
        const [form] = foeAt(trek, row, lane).forms
        const { reward } = trekMap(trek.seed)[row][lane]
        return (
          <button
            key={lane}
            type="button"
            className="bdb-choice__foe"
            aria-haspopup="dialog"
            onClick={() => look({ row, lane })}
          >
            <span className="bdb-choice__art" aria-hidden="true">
              <i className="bdb-sun" />
              <FoePortrait art={form.art} />
            </span>
            <span className="bdb-choice__name">
              {form.name}
              <Natures form={form} />
              {reward && (
                <small className="bdb-choice__reward">
                  勝つと
                  <RewardMark reward={reward} />
                </small>
              )}
            </span>
          </button>
        )
      })}
    </section>
  )
}

/** The way on, over the whole screen. With two to choose from nothing is chosen yet: a tap too many
 * would decide it. */
function Route({
  trek,
  advance,
  leave
}: {
  trek: Trek
  advance: (next: Trek) => void
  leave: () => void
}) {
  const lanes = openLanes(trek)
  const row = trek.won
  const [picked, setPicked] = useState<Place | undefined>(
    lanes.length > 1 ? undefined : { row, lane: lanes[0] }
  )
  const [sheet, setSheet] = useState<'foe' | 'party'>()
  const [detail, setDetail] = useState<Unit>()
  const foe = picked && foeAt(trek, picked.row, picked.lane)
  const reward = picked && trekMap(trek.seed)[picked.row][picked.lane].reward
  const way = lanes.find((lane) => samePlace(picked, { row, lane }))
  return (
    <main className="bdb-trek bdb-route" data-chapter={foeAt(trek, row, lanes[0]).chapter + 1}>
      <h1 className="sr-only">次に戦う敵を選ぶ</h1>
      <TrekMap trek={trek} picked={picked} pick={setPicked} />
      <TrekTop trek={trek} leave={leave} />
      {foe && (
        <button
          type="button"
          key={foe.forms[0].art}
          className="bdb-route__foe"
          aria-haspopup="dialog"
          onClick={() => setSheet('foe')}
        >
          <FoePortrait art={foe.forms[0].art} />
          <span>
            {foe.forms[0].name}
            <Natures form={foe.forms[0]} />
            {reward && (
              <small>
                勝つと
                <RewardMark reward={reward} />
              </small>
            )}
          </span>
        </button>
      )}
      <div className="bdb-commands">
        <button type="button" className="bdb-tool" onClick={() => setSheet('party')}>
          <Icon name="party" /> 今の仲間
        </button>
      </div>
      <button
        type="button"
        className="bdb-button bdb-go"
        disabled={way === undefined}
        onClick={() => way !== undefined && advance(headFor(trek, way))}
      >
        進む
      </button>
      {sheet === 'foe' && foe && (
        <FoeInfo
          stage={{ battle: foe }}
          initial={0}
          back="戻る"
          close={() => setSheet(undefined)}
        />
      )}
      {sheet === 'party' && (
        <Company trek={trek} inspect={setDetail} close={() => setSheet(undefined)} />
      )}
      {detail && (
        <Window title="技の詳細" close={() => setDetail(undefined)}>
          <UnitDetail unit={detail} />
        </Window>
      )}
    </main>
  )
}

const choices = {
  muster: { title: '最初の仲間を選ぶ', many: FOUNDERS, decide: '決定' },
  recruit: { title: '仲間に加える1人を選ぶ', many: 1, decide: '加える' },
  relic: { title: '持っていく形見を選ぶ', many: 1, decide: '持つ' }
}

/** A few to choose from, with whoever may come next in sight: that is what the choice is for. The
 * first three are chosen on their own merits, before there is anything to see of the way. */
function Choice({
  trek,
  step,
  advance,
  leave
}: {
  trek: Trek
  step: keyof typeof choices
  advance: (next: Trek) => void
  leave: () => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [detail, setDetail] = useState<Unit>()
  const [sheet, setSheet] = useState<'party' | 'map'>()
  /** The enemy being looked at, whether from here or from the map. */
  const [place, setPlace] = useState<Place>()
  const [role, setRole] = useState<RoleTab>('all')
  const list = useRef<HTMLUListElement>(null)
  const { title, many, decide } = choices[step]
  const founding = step === 'muster'
  const offers = useMemo(() => relicOffers(trek), [trek])
  const strangers = useMemo(
    () => (founding ? aspirants(trek) : recruits(trek)).map(getUnit),
    [founding, trek]
  )
  const shown = strangers.filter((unit) => role === 'all' || role === unit.role)
  const full = picked.length === many

  function pick(id: string) {
    if (!founding) setPicked([id])
    else if (picked.includes(id)) setPicked(picked.filter((item) => item !== id))
    else if (!full) setPicked([...picked, id])
  }

  function settleOn() {
    const [first] = picked
    const relic = offers.find(({ id }) => id === first)
    if (!full) return
    if (founding) advance(muster(trek, picked))
    else if (step === 'recruit') advance(recruit(trek, first))
    else if (relic) advance(takeRelic(trek, relic))
  }

  return (
    <main
      className="bdb-trek bdb-choice"
      data-chapter={foeAt(trek, trek.won, wayAhead(trek)[trek.won][0]).chapter + 1}
    >
      <div className="bdb-scenery" />
      <TrekTop trek={trek} leave={leave} />
      {!founding && <FoesAhead trek={trek} look={setPlace} />}
      <h1>
        {title}
        {founding && (
          <small role="status">
            <b>{picked.length}</b>/{many}人
          </small>
        )}
      </h1>
      {founding ? (
        <Faces party={picked} label="選んだ仲間" />
      ) : (
        <Faces party={trek.party} label="今の仲間" />
      )}
      {founding && (
        <RoleTabs
          kinds={Object.keys(roles) as Role[]}
          shown={role}
          show={(tab) => {
            setRole(tab)
            list.current?.scrollTo(0, 0)
          }}
        />
      )}
      <ul className="bdb-draft__list" ref={list} data-pairs={step !== 'relic' || undefined}>
        {step !== 'relic'
          ? shown.map((unit) => (
              <li
                key={unit.id}
                data-in={picked.includes(unit.id) || undefined}
                style={{ '--role': roles[unit.role].color } as React.CSSProperties}
              >
                <Candidate
                  unit={unit}
                  pressed={picked.includes(unit.id)}
                  disabled={founding && full && !picked.includes(unit.id)}
                  inspect={({ id }) => pick(id)}
                />
                <button
                  type="button"
                  className="bdb-draft__toggle"
                  aria-label={`${unit.name}の技の詳細`}
                  onClick={() => setDetail(unit)}
                >
                  詳細
                </button>
              </li>
            ))
          : offers.map((relic) => (
              <li key={relic.id} data-in={picked.includes(relic.id) || undefined}>
                <button
                  type="button"
                  className="bdb-draft__unit"
                  aria-pressed={picked.includes(relic.id)}
                  onClick={() => pick(relic.id)}
                >
                  <RelicMark relic={relic} />
                  <RelicText relic={relic} />
                </button>
              </li>
            ))}
      </ul>
      {!founding && (
        <div className="bdb-commands">
          <button type="button" className="bdb-tool" onClick={() => setSheet('map')}>
            <Icon name="map" /> 地図
          </button>
          <button type="button" className="bdb-tool" onClick={() => setSheet('party')}>
            <Icon name="party" /> 今の仲間
          </button>
        </div>
      )}
      <button type="button" className="bdb-button bdb-go" disabled={!full} onClick={settleOn}>
        {decide}
      </button>
      {sheet === 'party' && (
        <Company trek={trek} inspect={setDetail} close={() => setSheet(undefined)} />
      )}
      {sheet === 'map' && (
        <Sheet
          title="地図"
          back="戻る"
          close={() => setSheet(undefined)}
          className="bdb-draft bdb-atlas"
        >
          <TrekMap trek={trek} picked={place} pick={setPlace} />
        </Sheet>
      )}
      {place && (
        <FoeInfo
          stage={{ battle: foeAt(trek, place.row, place.lane) }}
          initial={0}
          back="戻る"
          close={() => setPlace(undefined)}
        />
      )}
      {detail && (
        <Window title="技の詳細" close={() => setDetail(undefined)}>
          <UnitDetail unit={detail} />
        </Window>
      )}
    </main>
  )
}

function Faces({ party, label }: { party: string[]; label: string }) {
  return (
    <ul
      className="bdb-trek__party"
      aria-label={label}
      style={{ '--many': party.length } as React.CSSProperties}
    >
      {party.map((id) => (
        <li key={id}>
          <Sprite id={id} />
          <span className="sr-only">{getUnit(id).name}</span>
        </li>
      ))}
    </ul>
  )
}

/** Who is already here and what they carry, for judging what is still missing. */
function Company({
  trek,
  inspect,
  close
}: {
  trek: Trek
  inspect: (unit: Unit) => void
  close: () => void
}) {
  const carried = relicsOf(trek)
  return (
    <Sheet title="今の仲間" back="戻る" close={close} className="bdb-draft">
      <ul className="bdb-draft__list">
        {trek.party.map(getUnit).map((unit) => (
          <li key={unit.id} style={{ '--role': roles[unit.role].color } as React.CSSProperties}>
            <Candidate unit={unit} inspect={inspect} />
          </li>
        ))}
        {carried.map((relic) => (
          <li key={relic.id}>
            <span className="bdb-draft__unit">
              <RelicMark relic={relic} />
              <RelicText relic={relic} />
            </span>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}

const effectsOf = ({ start }: Relic) => activeStatuses(US, start)

function RelicMark({ relic }: { relic: Relic }) {
  const [status] = effectsOf(relic)
  return (
    <span className="bdb-bust bdb-relic" aria-hidden="true">
      {status ? <StatusIcon id={status.id} /> : <Icon name={relic.rest ? 'light' : 'heart'} />}
    </span>
  )
}

function RelicText({ relic }: { relic: Relic }) {
  const parts: ReactNode[] = effectsOf(relic).map(({ id, n }) => startText(id, n))
  if (relic.hp) parts.push(`味方の最大HPが${relic.hp}増える`)
  if (relic.rest) parts.push(`1戦勝つごとに、味方のHPが${relic.rest}回復する`)
  return (
    <span>
      <b>{relic.name}</b>
      {parts}
    </span>
  )
}

const startText = (id: StatusId, n: number) =>
  `開戦時に「${statuses[id].name}」（${amountText(id, n)}）が付く。${statusText({ id, team: US })}`

function Ending({ trek, depart, leave }: { trek: Trek; depart: () => void; leave: () => void }) {
  const cleared = trek.won >= BATTLES
  return (
    <main className="bdb-trek" data-chapter={cleared ? 1 : 4} data-end={cleared ? 'won' : 'lost'}>
      <div className="bdb-scenery" />
      <TrekTop trek={trek} leave={leave} />
      <section className="bdb-trek__gate">
        <h1>{cleared ? '出撃成功' : '出撃失敗'}</h1>
        <p>
          <b>{trek.won}</b>/{BATTLES}戦を突破
        </p>
        <Faces party={trek.party} label="ともに旅した仲間" />
        {trek.relics.length > 0 && (
          <p>{`形見：${relicsOf(trek)
            .map(({ name }) => name)
            .join('、')}`}</p>
        )}
      </section>
      <button type="button" className="bdb-button bdb-go" onClick={depart}>
        もう一度
      </button>
    </main>
  )
}
