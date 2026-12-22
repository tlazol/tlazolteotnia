import type { Locale } from '#/lib/locale'

export const townText = {
  ja: {
    island: '記事の住人がいる島',
    resident: (title: string) => `${title}（住人に話しかける）`,
    residentHint: 'クリックで話しかける・ドラッグで移動',
    post: '記事',
    loading: '記事を読み込んでいます…',
    sailing: '島へ向かっています',
    editor: '島クリエイト',
    closeEditor: '島クリエイトを終える',
    returnToMap: '島の地図に戻る',
    residentView: '住民の視点',
    map: '島の地図',
    panHint: '島の地図。ドラッグか矢印キーで地図を移動します。',
    mapHint:
      '島の地図。左右にドラッグすると回転します。上にドラッグすると海に潜って島を見上げ、下にドラッグすると真上から見下ろせます。2本指のスワイプか矢印キーで移動、ピンチか + と − で拡大・縮小できます。0 で最初の位置に戻ります。',
    residentViewHint: (title: string) =>
      `「${title}」の住民の視点。他の住民を選ぶと、その住民の視点に切り替わります。WASD・矢印キーまたは方向ボタンで移動し、操作を離すと4秒で自動移動に戻ります。ドラッグで周囲を見渡し、ピンチで拡大・縮小できます。`,
    editingHint: (land: boolean) =>
      `島の編集。矢印キーでマスを選び、Enterで${land ? '土地を足す・塗り替えます' : '選んだツールを使います'}。未選択のときは、最初のEnterで画面中央のマスを選びます。`,
    applied: (count: number) => `${count}マス反映しました`,
    rejected: '編集できませんでした',
    checking: '島を確認しています'
  },
  en: {
    island: 'An island whose residents are blog posts',
    resident: (title: string) => `${title} (talk to the resident)`,
    residentHint: 'Click to talk, drag to move',
    post: 'Post',
    loading: 'Loading the post…',
    sailing: 'Sailing to the island',
    editor: 'Edit island',
    closeEditor: 'Finish editing the island',
    returnToMap: 'Back to the map',
    residentView: 'Resident’s view',
    map: 'Island map',
    panHint: 'Island map. Drag or use the arrow keys to pan.',
    mapHint:
      'Island map. Drag left or right to rotate. Drag up to dive and look up at the island, or down for an overhead view. Swipe with two fingers or use the arrow keys to pan. Pinch or use + and − to zoom. Press 0 to return to the starting point.',
    residentViewHint: (title: string) =>
      `View from the resident of “${title}”. Select another resident to see through their eyes. Move with WASD, the arrow keys, or the direction buttons. Automatic walking resumes after four seconds. Drag to look around and pinch to zoom.`,
    editingHint: (land: boolean) =>
      `Island editor. Use the arrow keys to select a tile and press Enter to ${land ? 'add or repaint land' : 'apply the selected tool'}. If no tile is selected, Enter selects the center tile first.`,
    applied: (count: number) => `Updated ${count} ${count === 1 ? 'tile' : 'tiles'}`,
    rejected: 'Could not apply the edit',
    checking: 'Checking the island'
  }
} satisfies Record<Locale, unknown>
