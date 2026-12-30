import { useMemo, useRef, useState } from 'react'
import { GROWS_EVERY } from '#/lib/buff-de-buff/engine'
import type { SavedGame } from '#/lib/buff-de-buff/save'
import {
  ACTS,
  actOf,
  aspirants,
  bossRow,
  FOUNDERS,
  foeAt,
  headFor,
  hold,
  isKnown,
  LEGS,
  landOf,
  maxHp,
  muster,
  newTrek,
  openLanes,
  RECRUITS,
  REST,
  ROWS,
  readTrek,
  recruit,
  recruits,
  relicOffers,
  relicsOf,
  restHere,
  restShare,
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
import { Icon } from './icon'
import { UnitDetail } from './parts'
import { CarriedRelics, RelicCard } from './relic'
import { Candidate, type RoleTab, RoleTabs } from './roster'
import { FoeFace, FoePortrait, Sprite } from './sprite'
import { type Place, SpotMark, samePlace, spotKinds, TrekMap, Weakness } from './trek-map'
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
  const key = `${trek.seed}/${trek.row}/${step}`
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
  const won = shown.row > trek.row
  const battle: TrekBattle = {
    relics: relicsOf(trek),
    past: trek.past,
    spoils: (hp) => spoils(trek.row, maxHp(trek) - hp - shown.hurt),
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
const spoils = (row: number, healed: number) =>
  row < ROWS - 1 ? [...(healed > 0 ? [`HPが${healed}回復した`] : []), '形見を1つ選べる'] : []

const percent = (share: number) => `${Math.round(share * 100)}%`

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
            <b>{ROWS}</b>段の道を、行き先を選びながら進む。{LEGS}段ごとにボスがいる。
          </li>
          <li>
            <SpotMark kind="fight" />
            に勝つと形見を1つ選べる。相手は着くまで弱点しかわからない。
          </li>
          <li>
            戦わずに済む場所もある。
            <SpotMark kind="rest" />
            では最大HPの{percent(REST)}が回復し、
            <SpotMark kind="scout" />
            では1人が加わる。
          </li>
          <li>減ったHPは次の戦いに持ち越す。なくなると、そこで終わり。</li>
          <li>
            敵を倒しきれないと「重い一撃」を受け、編成と行動順を変えて次の周へ進む。{GROWS_EVERY}
            周ごとに敵の攻撃が1発ずつ増える。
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

/** How far the party has come, up to each of the bosses. */
function TrekTop({ trek, leave }: { trek?: Trek; leave: () => void }) {
  const [boss, setBoss] = useState<number>()
  return (
    <>
      <header className="bdb-top">
        <button type="button" className="bdb-tool bdb-back" onClick={leave}>
          <Icon name="back" />
          タイトル
        </button>
        {trek && (
          <>
            <ol className="bdb-stride" aria-label={`${ROWS}段のうち${trek.row}段を通過`}>
              {Array.from({ length: ACTS }, (_, act) => {
                const end = bossRow(act)
                const [{ name, art }] = foeAt(trek, end).forms
                const done = Math.max(0, Math.min(1, trek.row / LEGS - act))
                return (
                  <li
                    key={end}
                    data-state={done === 1 ? 'won' : actOf(trek.row) === act ? 'next' : undefined}
                    style={{ '--done': done } as React.CSSProperties}
                  >
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={`${end + 1}段目のボス ${name}`}
                      onClick={() => setBoss(end)}
                    >
                      <FoeFace art={art} />
                    </button>
                  </li>
                )
              })}
            </ol>
            <Health hp={maxHp(trek) - trek.hurt} max={maxHp(trek)} />
          </>
        )}
      </header>
      {trek && boss !== undefined && (
        <FoeInfo
          stage={{ battle: foeAt(trek, boss) }}
          initial={0}
          back="戻る"
          close={() => setBoss(undefined)}
        />
      )}
    </>
  )
}

/** The boss the party is on the way to, and what can come before: that is what the choice is for. */
function Ahead({ trek, row, look }: { trek: Trek; row: number; look: (place: Place) => void }) {
  const end = bossRow(actOf(row))
  const [form] = foeAt(trek, end).forms
  const spots = trekMap(trek.seed)[row]
  return (
    <section className="bdb-choice__foes" aria-label="この先">
      <button
        type="button"
        className="bdb-choice__foe"
        aria-haspopup="dialog"
        onClick={() => look({ row: end, lane: 0 })}
      >
        <span className="bdb-choice__art" aria-hidden="true">
          <i className="bdb-sun" />
          <FoePortrait art={form.art} />
        </span>
        <span className="bdb-choice__name">
          <small>{row === end ? '次はボス' : `${end + 1}段目のボス`}</small>
          {form.name}
          <Natures form={form} />
        </span>
      </button>
      {row < end && (
        <p>
          次は
          {wayAhead(trek)[row].map((lane) => (
            <SpotMark key={lane} kind={spots[lane].kind} spot={spots[lane]} />
          ))}
        </p>
      )}
    </section>
  )
}

/** What there is to gain at a spot. Only where the party can go next is it known how much. */
function gain(trek: Trek, { row, lane }: Place) {
  if (row < trek.row) return
  const { kind } = trekMap(trek.seed)[row][lane]
  if (kind === 'scout') return `${RECRUITS}人から1人を選んで加える`
  if (kind === 'fight') return '勝つと形見を1つ選べる'
  if (kind === 'boss')
    return row < ROWS - 1 ? `勝つと形見＋HP${percent(REST)}回復` : 'ここを越えれば出撃成功'
  if (row > trek.row) return `最大HPの${percent(restShare(trek))}が回復する`
  return trek.hurt ? `HPが${restHere(trek)}回復する` : 'HPは減っていない'
}

/** The spot being looked at, at the foot of the map. Someone known has more to tell. */
function Picked({ trek, place, open }: { trek: Trek; place: Place; open: () => void }) {
  const { row, lane } = place
  const spot = trekMap(trek.seed)[row][lane]
  const what = gain(trek, place)
  const note = what && <small>{what}</small>
  if (isKnown(trek, row, lane)) {
    const [form] = foeAt(trek, row, lane).forms
    return (
      <button type="button" className="bdb-route__spot" aria-haspopup="dialog" onClick={open}>
        <FoePortrait art={form.art} />
        <span>
          {form.name}
          <Natures form={form} />
          {note}
        </span>
      </button>
    )
  }
  const { name, icon } = spotKinds[spot.kind]
  return (
    <div className="bdb-route__spot" role="status">
      <i className="bdb-map__token">
        <Icon name={icon} />
      </i>
      <span>
        {name}
        <Weakness spot={spot} />
        {note}
      </span>
    </div>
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
  const { row } = trek
  const [picked, setPicked] = useState<Place | undefined>(
    lanes.length > 1 ? undefined : { row, lane: lanes[0] }
  )
  const [sheet, setSheet] = useState<'foe' | 'party'>()
  const [detail, setDetail] = useState<Unit>()
  const way = lanes.find((lane) => samePlace(picked, { row, lane }))
  const resting = way !== undefined && trekMap(trek.seed)[row][way].kind === 'rest'
  return (
    <main className="bdb-trek bdb-route" data-chapter={landOf(row) + 1}>
      <h1 className="sr-only">次の行き先を選ぶ</h1>
      <TrekMap trek={trek} picked={picked} pick={setPicked} />
      <TrekTop trek={trek} leave={leave} />
      {picked && (
        <Picked
          key={`${picked.row}${picked.lane}`}
          trek={trek}
          place={picked}
          open={() => setSheet('foe')}
        />
      )}
      <div className="bdb-commands">
        <button type="button" className="bdb-tool" onClick={() => setSheet('party')}>
          <Icon name="party" /> 仲間と形見
        </button>
      </div>
      <button
        type="button"
        className="bdb-button bdb-go"
        disabled={way === undefined}
        onClick={() => way !== undefined && advance(headFor(trek, way))}
      >
        {resting ? '休む' : '進む'}
      </button>
      {sheet === 'foe' && picked && (
        <FoeInfo
          stage={{ battle: foeAt(trek, picked.row, picked.lane) }}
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

/** A few to choose from, with what lies ahead in sight. The first three are chosen on their own
 * merits, before there is anything to see of the way. */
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
  /** Someone joins where the party stands, but a relic is taken along from the row before. */
  const row = step === 'recruit' ? trek.row + 1 : trek.row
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
    <main className="bdb-trek bdb-choice" data-chapter={landOf(trek.row) + 1}>
      <div className="bdb-scenery" />
      <TrekTop trek={trek} leave={leave} />
      {!founding && <Ahead trek={trek} row={row} look={setPlace} />}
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
                  <RelicCard relic={relic} />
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
            <Icon name="party" /> 仲間と形見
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
          <TrekMap trek={trek} picked={place} pick={setPlace} onlyKnown />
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
  return (
    <Sheet title="仲間と形見" back="戻る" close={close} className="bdb-draft">
      <ul className="bdb-draft__list">
        {trek.party.map(getUnit).map((unit) => (
          <li key={unit.id} style={{ '--role': roles[unit.role].color } as React.CSSProperties}>
            <Candidate unit={unit} inspect={inspect} />
          </li>
        ))}
        <CarriedRelics relics={relicsOf(trek)} />
      </ul>
    </Sheet>
  )
}

function Ending({ trek, depart, leave }: { trek: Trek; depart: () => void; leave: () => void }) {
  const cleared = trek.row >= ROWS
  return (
    <main className="bdb-trek" data-chapter={cleared ? 1 : 4} data-end={cleared ? 'won' : 'lost'}>
      <div className="bdb-scenery" />
      <TrekTop trek={trek} leave={leave} />
      <section className="bdb-trek__gate">
        <h1>{cleared ? '出撃成功' : '出撃失敗'}</h1>
        <p>
          <b>{trek.row}</b>/{ROWS}段を突破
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
