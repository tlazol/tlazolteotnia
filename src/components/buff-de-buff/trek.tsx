import { Fragment, useMemo, useRef, useState } from 'react'
import { GROWS_EVERY } from '#/lib/buff-de-buff/engine'
import { isGrown } from '#/lib/buff-de-buff/growth'
import type { SavedGame } from '#/lib/buff-de-buff/save'
import {
  aspirants,
  foeAt,
  founders,
  GROWTH,
  headFor,
  hold,
  inspired,
  isKnown,
  isPrize,
  LEGS,
  landOf,
  learn,
  levelOf,
  lineAhead,
  maxHp,
  muster,
  newTrek,
  openLanes,
  type Part,
  parts,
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
  spotOf,
  type Trek,
  takeRelic,
  trekMap,
  trekStage,
  trekStep,
  wayAhead,
  welcomeHere,
  writeTrek
} from '#/lib/buff-de-buff/trek'
import { getUnit, roles, type Unit } from '#/lib/buff-de-buff/units'
import { BattleScreen } from './battle'
import { Health, Level, LevelUp, Natures } from './battle-field'
import { Icon } from './icon'
import { UnitDetail } from './parts'
import { CarriedRelics, RelicCard } from './relic'
import { Candidate } from './roster'
import { FoePortrait, Sprite } from './sprite'
import {
  type Place,
  paintOf,
  Sign,
  SpotMark,
  samePlace,
  spotKinds,
  TrekMap,
  WALK
} from './trek-map'
import { UnitName } from './unit-name'
import type { TrekBattle } from './use-battle'
import { FoeInfo, Sheet, Window } from './windows'

/** 出撃, from the way in to the way out. Each step waits behind the curtain. */
export function TrekScreen({
  save,
  update,
  leave,
  cross
}: SavedGame & {
  leave: () => void
  cross: (swap: () => void, options?: { wait: number }) => void
}) {
  const [paused] = useState(readTrek)
  /** The step on the screen. The record runs ahead of it while a battle is being played. */
  const [trek, setTrek] = useState<Trek>()
  const latest = useRef<Trek>(undefined)
  function commit(next: Trek) {
    latest.current = next
    writeTrek(next)
  }
  /** What was decided stands at once, even if the screen takes its time to follow. */
  function advance(next: Trek, wait = 0) {
    commit(next)
    cross(() => setTrek(next), { wait })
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
    run: trek,
    past: trek.past,
    spoils: (hp) => [...insights(trek, shown), ...spoils(trek, maxHp(trek) - hp - shown.hurt)],
    command: won ? '進む' : trekStep(shown) === 'lost' ? '結果へ' : undefined,
    arrange: (order) => commit({ ...latest(), order }),
    line: () => lineAhead(latest()),
    keep: (result) => {
      const ids = inspired(latest(), result)
      const wiser = learn(latest(), ids)
      commit(result.end === 'paused' ? hold(wiser) : settle(wiser, result))
      return ids
    },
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

/** Who had a flash of insight since the battle began. */
function insights(before: Trek, { party }: Trek) {
  const wiser = party.filter((id) => isGrown(id) && !before.party.includes(id))
  if (!wiser.length) return []
  const names = wiser.map((id, i) => (
    <Fragment key={id}>
      {i > 0 && '、'}
      <UnitName unit={getUnit(id)} />
    </Fragment>
  ))
  return [['ひらめいた仲間　', ...names]]
}

/** Beating the last enemy brings nothing more than the end. */
const spoils = (trek: Trek, healed: number) =>
  trek.row < ROWS - 1
    ? [
        <>
          <LevelUp level={levelOf(trek) + 1} />
          <span>に上がった（最大HP＋{GROWTH}）</span>
        </>,
        ...(healed > 0 ? [`HPが${healed}回復した`] : []),
        `${spotOf(trek)?.kind === 'elite' ? 'レアな' : ''}形見を1つ選べる`
      ]
    : []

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
            <b>{ROWS}</b>段の道を、行き先を選びながら進む。{LEGS}段ごとに
            <SpotMark kind="boss" />
            がいる。
          </li>
          <li>
            <SpotMark kind="fight" />
            に勝つとLvが1上がって最大HPが{GROWTH}増え、形見を1つ選べる。
            <SpotMark kind="elite" />
            ならレアな形見を選べる。相手は着くまで弱点しかわからない。
          </li>
          <li>
            戦わない
            <SpotMark kind="rest" />
            では最大HPの{percent(REST)}が回復し、
            <SpotMark kind="scout" />
            では1人が加わる。どの役割の仲間に会えるかは、地図の色でわかる。
          </li>
          <li>減ったHPは次の戦いに持ち越す。なくなると、そこで終わり。</li>
          <li>
            敵を倒しきれないと「重い一撃」を受け、編成と行動順を変えて次の周へ進む。{GROWS_EVERY}
            周ごとに敵の攻撃が1発ずつ増える。
          </li>
          <li>行動した仲間はまれにひらめき、出撃が終わるまで技が強くなる。</li>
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

/** How far the party has come is only told on the way. */
function TrekTop({
  trek,
  underway,
  leave
}: {
  trek?: Trek
  underway?: boolean
  leave: () => void
}) {
  return (
    <header className="bdb-top">
      <button type="button" className="bdb-tool bdb-back" onClick={leave}>
        <Icon name="back" />
        タイトル
      </button>
      {trek && underway && (
        <span className="bdb-stride" role="img" aria-label={`${ROWS}段のうち${trek.row}段を通過`}>
          <b>{trek.row}</b>/{ROWS}段
        </span>
      )}
      {trek && (
        <span className="bdb-shape">
          <Level level={levelOf(trek)} />
          <Health hp={maxHp(trek) - trek.hurt} max={maxHp(trek)} />
        </span>
      )}
    </header>
  )
}

/** What can come next: that is what the choice is for. */
function Ahead({ trek, row }: { trek: Trek; row: number }) {
  const spots = trekMap(trek.seed)[row]
  return (
    <p className="bdb-choice__ahead">
      次は
      {wayAhead(trek)[row].map((lane) => (
        <SpotMark key={lane} kind={spots[lane].kind} spot={spots[lane]} />
      ))}
    </p>
  )
}

/** The roles of those who ask to join, as the color on the map tells no more than the first. Beside
 * them there can be someone who strikes. */
function Asking({ part }: { part: Part }) {
  const names = parts[part].roles.map((role) => roles[role].name)
  return (
    <span className="bdb-natures">
      <span>
        {names.join('・')}
        {names.length < RECRUITS && 'など'}
      </span>
    </span>
  )
}

/** What there is to gain at a spot. Only where the party can go next is it known how much. */
function gain(trek: Trek, { row, lane }: Place) {
  if (row < trek.row) return
  const { kind } = trekMap(trek.seed)[row][lane]
  if (kind === 'scout') {
    // Of no use to know further ahead: more may be lost by then.
    const healed = row > trek.row ? 0 : welcomeHere(trek)
    return `${RECRUITS}人から1人を加える${healed ? `＋HP${healed}回復` : ''}`
  }
  // The line is short on a phone, and the screen of a victory tells what a level is worth.
  if (kind === 'fight') return 'Lv＋1、形見を1つ'
  if (kind === 'elite') return 'Lv＋1、レアな形見を1つ'
  if (kind === 'boss')
    return row < ROWS - 1 ? `Lv＋1、形見、HP${percent(REST)}回復` : 'ここを越えれば出撃成功'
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
      <i className="bdb-map__token" data-kind={spot.kind} style={paintOf(spot)}>
        <Icon name={icon} />
      </i>
      <span>
        {name}
        {spot.part ? <Asking part={spot.part} /> : <Sign spot={spot} />}
        {note}
      </span>
    </div>
  )
}

/** The way on, over the whole screen. With more than one to choose from nothing is chosen yet: a tap
 * too many would decide it. Once it is decided, the party walks there and nothing else can be done. */
function Route({
  trek,
  advance,
  leave
}: {
  trek: Trek
  advance: (next: Trek, wait: number) => void
  leave: () => void
}) {
  const lanes = openLanes(trek)
  const { row } = trek
  const [picked, setPicked] = useState<Place | undefined>(
    lanes.length > 1 ? undefined : { row, lane: lanes[0] }
  )
  const [walking, setWalking] = useState(false)
  const [sheet, setSheet] = useState<'foe' | 'party'>()
  const [detail, setDetail] = useState<Unit>()
  const way = lanes.find((lane) => samePlace(picked, { row, lane }))
  const resting = way !== undefined && trekMap(trek.seed)[row][way].kind === 'rest'

  function go() {
    // Enter still gets through to an inert button.
    if (way === undefined || walking) return
    setWalking(true)
    advance(headFor(trek, way), WALK)
  }

  return (
    <main className="bdb-trek bdb-route" data-chapter={landOf(row) + 1} inert={walking}>
      <h1 className="sr-only">次の行き先を選ぶ</h1>
      <TrekMap trek={trek} picked={picked} pick={setPicked} walking={walking} />
      <TrekTop trek={trek} underway leave={leave} />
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
      <button type="button" className="bdb-button bdb-go" disabled={way === undefined} onClick={go}>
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
  muster: { title: '最後のメンバーを選ぶ', decide: '決定' },
  recruit: { title: '合流する仲間を選ぶ', decide: '決定' },
  relic: { title: '持っていく形見を選ぶ', decide: '持つ' },
  prize: { title: 'レアな形見を選ぶ', decide: '持つ' }
}

/** A few to choose from, with what lies ahead in sight. At the start that is whoever sets out in any
 * case: there is nothing to see of the way yet. */
function Choice({
  trek,
  step,
  advance,
  leave
}: {
  trek: Trek
  step: 'muster' | 'recruit' | 'relic'
  advance: (next: Trek) => void
  leave: () => void
}) {
  const [picked, setPicked] = useState<string>()
  const [detail, setDetail] = useState<Unit>()
  const [sheet, setSheet] = useState<'party' | 'map'>()
  const { title, decide } = choices[step === 'relic' && isPrize(trek) ? 'prize' : step]
  const founding = step === 'muster'
  /** Someone joins where the party stands, but a relic is taken along from the row before. */
  const row = step === 'recruit' ? trek.row + 1 : trek.row
  const offers = useMemo(() => relicOffers(trek), [trek])
  const strangers = useMemo(
    () => (founding ? aspirants(trek) : recruits(trek)).map(getUnit),
    [founding, trek]
  )

  function settleOn() {
    const relic = offers.find(({ id }) => id === picked)
    if (!picked) return
    if (founding) advance(muster(trek, picked))
    else if (step === 'recruit') advance(recruit(trek, picked))
    else if (relic) advance(takeRelic(trek, relic))
  }

  return (
    <main className="bdb-trek bdb-choice" data-chapter={landOf(trek.row) + 1}>
      <div className="bdb-scenery" />
      <TrekTop trek={trek} underway={!founding} leave={leave} />
      {founding ? <Founders trek={trek} inspect={setDetail} /> : <Ahead trek={trek} row={row} />}
      <h1>{title}</h1>
      {!founding && <Faces party={trek.party} label="今の仲間" />}
      <ul className="bdb-draft__list" data-pairs={founding || undefined}>
        {step !== 'relic'
          ? strangers.map((unit) => (
              <li
                key={unit.id}
                data-in={picked === unit.id || undefined}
                style={{ '--role': roles[unit.role].color } as React.CSSProperties}
              >
                <Candidate
                  unit={unit}
                  pressed={picked === unit.id}
                  inspect={({ id }) => setPicked(id)}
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
              <li key={relic.id} data-in={picked === relic.id || undefined}>
                <button
                  type="button"
                  className="bdb-draft__unit"
                  aria-pressed={picked === relic.id}
                  onClick={() => setPicked(relic.id)}
                >
                  <RelicCard relic={relic} trek={trek} />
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
      <button type="button" className="bdb-button bdb-go" disabled={!picked} onClick={settleOn}>
        {decide}
      </button>
      {sheet === 'party' && (
        <Company trek={trek} inspect={setDetail} close={() => setSheet(undefined)} />
      )}
      {sheet === 'map' && <Atlas trek={trek} close={() => setSheet(undefined)} />}
      {detail && (
        <Window title="技の詳細" close={() => setDetail(undefined)}>
          <UnitDetail unit={detail} />
        </Window>
      )}
    </main>
  )
}

/** The map while there is something else to choose: to look at, not to go on. */
function Atlas({ trek, close }: { trek: Trek; close: () => void }) {
  const [picked, setPicked] = useState<Place>()
  const [meeting, setMeeting] = useState(false)
  return (
    <>
      <Sheet title="地図" back="戻る" close={close} className="bdb-draft bdb-atlas">
        <TrekMap trek={trek} picked={picked} pick={setPicked} />
        {picked && (
          <Picked
            key={`${picked.row}${picked.lane}`}
            trek={trek}
            place={picked}
            open={() => setMeeting(true)}
          />
        )}
      </Sheet>
      {meeting && picked && (
        <FoeInfo
          stage={{ battle: foeAt(trek, picked.row, picked.lane) }}
          initial={0}
          back="戻る"
          close={() => setMeeting(false)}
        />
      )}
    </>
  )
}

/** Nobody chose them, so whoever is to go with them has to make up for what they lack. */
function Founders({ trek, inspect }: { trek: Trek; inspect: (unit: Unit) => void }) {
  return (
    <section className="bdb-founders" aria-labelledby="bdb-founders">
      <h2 id="bdb-founders">今回の出撃メンバー</h2>
      <ul className="bdb-draft__list">
        <Allies party={founders(trek)} inspect={inspect} />
      </ul>
    </section>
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

/** Some allies, each to be looked at more closely. */
const Allies = ({ party, inspect }: { party: string[]; inspect: (unit: Unit) => void }) =>
  party.map(getUnit).map((unit) => (
    <li key={unit.id} style={{ '--role': roles[unit.role].color } as React.CSSProperties}>
      <Candidate unit={unit} inspect={inspect} />
    </li>
  ))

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
        <Allies party={trek.party} inspect={inspect} />
        <CarriedRelics trek={trek} />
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
