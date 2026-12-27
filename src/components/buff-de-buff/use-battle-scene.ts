import { createClientOnlyFn } from '@tanstack/react-start'
import { createRef, type RefObject, useEffect, useLayoutEffect, useState } from 'react'
import type { BattleScene, SceneParts, Speed } from '#/lib/buff-de-buff/scene.client'
import type { Stage } from '#/lib/buff-de-buff/stages'
import type { Unit } from '#/lib/buff-de-buff/units'

const loadScene = createClientOnlyFn(() => import('#/lib/buff-de-buff/scene.client'))

export type FieldRefs = ReturnType<typeof fieldRefs>

function fieldRefs() {
  return {
    screen: createRef<HTMLElement>(),
    canvas: createRef<HTMLCanvasElement>(),
    fx: createRef<HTMLDivElement>(),
    overlay: createRef<HTMLDivElement>(),
    foeHud: createRef<HTMLDivElement>(),
    partyHud: createRef<HTMLDivElement>(),
    foeTarget: createRef<HTMLButtonElement>()
  }
}

function mounted<T extends HTMLElement>({ current }: RefObject<T | null>): T {
  if (!current) throw new Error('Battle field is not mounted')
  return current
}

function sceneParts(refs: FieldRefs): SceneParts {
  return {
    screen: mounted(refs.screen),
    canvas: mounted(refs.canvas),
    fx: mounted(refs.fx),
    overlay: mounted(refs.overlay),
    foeHud: mounted(refs.foeHud),
    partyHud: mounted(refs.partyHud),
    foeTarget: mounted(refs.foeTarget)
  }
}

type Renderer =
  | { mode: 'loading' | 'fallback'; scene: null }
  | { mode: 'webgl'; scene: BattleScene }

/** One renderer per stage. Changes to speed and order must not recreate the WebGL context. */
export function useBattleScene(
  stage: Stage,
  form: number,
  units: readonly Unit[],
  speed: RefObject<Speed>
) {
  const [refs] = useState(fieldRefs)
  // Whoever stands there when the screen opens. From then on the playback changes the form.
  const [first] = useState(form)
  const [renderer, setRenderer] = useState<Renderer>({ mode: 'loading', scene: null })

  useEffect(() => {
    let gone = false
    let scene: BattleScene | undefined

    async function start() {
      try {
        const { createBattleScene } = await loadScene()
        if (gone) return
        scene = createBattleScene(sceneParts(refs), speed.current)
        scene.setTheme(stage.chapter)
        void scene.setFoe(stage.battle.forms[first].art)
        scene.preload(stage.battle.forms.map((form) => form.art))
        setRenderer({ mode: 'webgl', scene })
      } catch {
        if (gone) return
        scene?.dispose()
        scene = undefined
        setRenderer({ mode: 'fallback', scene: null })
      }
    }

    void start()
    return () => {
      gone = true
      scene?.dispose()
    }
  }, [stage, first, refs, speed])

  // The order can change during the download. Always install the committed line
  // before the first frame, and use the same path for later edits.
  useLayoutEffect(() => {
    if (!renderer.scene) return
    try {
      renderer.scene.setLine(units)
    } catch {
      renderer.scene.dispose()
      setRenderer({ mode: 'fallback', scene: null })
    }
  }, [renderer.scene, units])

  return { ...renderer, refs }
}
