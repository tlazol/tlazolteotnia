import { useEffect, useState } from 'react'
import { loadDisplayFont } from '#/lib/ichiretsu/display-font'
import { decodeLine, emptySave, readSave, type Save, writeSave } from '#/lib/ichiretsu/save'
import { chapters, type Stage, stages } from '#/lib/ichiretsu/stages'
import { units } from '#/lib/ichiretsu/units'
import { BattleScreen } from './battle'
import { Codex } from './codex'
import { kanji } from './parts'
import { Sprite } from './sprite'

type View = { at: 'lobby' } | { at: 'codex' } | { at: 'stage'; stage: Stage; order: string[] }

export function IchiretsuGame() {
  const [view, setView] = useState<View>({ at: 'lobby' })
  const [save, setSave] = useState<Save>(emptySave)

  // The address keeps the stage, so the back button and shared links work.
  useEffect(() => {
    loadDisplayFont()
    const stored = readSave()
    setSave(stored)
    const follow = () => {
      if (location.hash === '#codex') return setView({ at: 'codex' })
      const link = decodeLine(location.hash)
      const stage = link && stages.find((item) => item.id === link.stage)
      if (!stage) return setView({ at: 'lobby' })
      setView({ at: 'stage', stage, order: startingOrder(stage, link.order, readSave().orders) })
    }
    follow()
    addEventListener('hashchange', follow)
    return () => removeEventListener('hashchange', follow)
  }, [])

  function update(change: Partial<Save>) {
    setSave((before) => {
      const next = { ...before, ...change }
      writeSave(next)
      return next
    })
  }
  const open = (hash: string) => {
    if (hash) location.hash = hash
    else {
      history.pushState(null, '', location.pathname)
      setView({ at: 'lobby' })
    }
  }

  return (
    <div className="hi" data-view={view.at}>
      {view.at === 'stage' ? (
        <BattleScreen
          key={view.stage.id + view.order.join()}
          stage={view.stage}
          initial={view.order}
          save={save}
          update={update}
          leave={() => open('')}
          go={(stage) => open(stage.id)}
        />
      ) : view.at === 'codex' ? (
        <Codex close={() => open('')} />
      ) : (
        <Lobby save={save} />
      )}
    </div>
  )
}

/** A shared line wins over the saved one; anything that no longer fits is dropped. */
function startingOrder(stage: Stage, shared: string[], saved: Save['orders']) {
  for (const wanted of [shared, saved[stage.id]]) {
    if (!Array.isArray(wanted)) continue
    const fit = [...new Set(wanted)].filter((id) => stage.pool.includes(id)).slice(0, stage.pick)
    const whole = stage.pool.length > stage.pick ? fit.length > 0 : fit.length === stage.pick
    if (whole) return fit
  }
  return stage.first
}

function Lobby({ save }: { save: Save }) {
  const cleared = stages.filter((stage) => save.best[stage.id]).length
  const upNext = stages.find((stage) => !save.best[stage.id])
  return (
    <main className="hi-lobby">
      <div className="hi-hero">
        <a className="hi-link hi-home" href="/">
          0rga.org
        </a>
        <div className="hi-hero__words">
          <h1>百人一列</h1>
          <p>
            攻撃力2倍、脆弱、毒、時止め、死の宣告。
            <br />
            あらゆるRPGの強化と弱体をもつ100人を、
            <br />
            一列に並べる。順番だけで勝つ戦闘パズル。
          </p>
          <div className="hi-hero__actions">
            {upNext ? (
              <a className="hi-button is-main" href={`#${upNext.id}`}>
                {cleared ? `つづきから　${upNext.id}` : 'はじめる'}
              </a>
            ) : null}
            <a className="hi-button is-quiet" href="#codex">
              図鑑ときまり
            </a>
          </div>
        </div>
        <div className="hi-parade" aria-hidden="true">
          <div>
            {[0, 1].map((copy) => (
              <span key={copy}>
                {units.map((unit) => (
                  <Sprite key={unit.id} id={unit.id} />
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>
      {chapters.map((chapter, i) => (
        <section className="hi-chapter" key={chapter.name}>
          <header>
            <h2>{chapter.name}</h2>
            <p>{chapter.text}</p>
          </header>
          <ul>
            {stages
              .filter((stage) => stage.chapter === i)
              .map((stage) => (
                <li key={stage.id}>
                  <a
                    className="hi-stage"
                    href={`#${stage.id}`}
                    data-cleared={!!save.best[stage.id] || undefined}
                  >
                    <span className="hi-stage__art">
                      <Sprite
                        kind="foe"
                        id={stage.battle.forms[stage.battle.forms.length - 1].art}
                      />
                    </span>
                    <span className="hi-stage__id">{stage.id}</span>
                    <b>{stage.name}</b>
                    <small>
                      {stage.pool.length > stage.pick
                        ? `${stage.pool.length}人から${stage.pick}人`
                        : `${stage.pick}人`}
                      {stage.battle.rounds > 1 ? `・${stage.battle.rounds}周` : ''}
                    </small>
                    {save.best[stage.id] ? (
                      <span className="hi-seal">
                        <span>{kanji(save.best[stage.id])}手</span>
                      </span>
                    ) : null}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <footer className="hi-foot">
        <p>
          {cleared}／{stages.length}面を突破。記録はこのブラウザに残る。
        </p>
      </footer>
    </main>
  )
}
