import { Pixels, rgb } from './pixels.ts'
import type { StatusId } from './statuses.ts'

// Each pair is a lit pixel and its shadow. Dots leave the navy ground visible.
const palette = {
  k: rgb('09152c'),
  w: rgb('fffef4'),
  s: rgb('bad9f4'),
  S: rgb('6686af'),
  r: rgb('ff5e5d'),
  R: rgb('c42e52'),
  o: rgb('ff9b4a'),
  O: rgb('e3592c'),
  y: rgb('ffdf58'),
  Y: rgb('f39e32'),
  g: rgb('b9ef57'),
  G: rgb('51b84f'),
  m: rgb('65f8bf'),
  M: rgb('17b794'),
  c: rgb('79ecff'),
  C: rgb('239fee'),
  b: rgb('65acff'),
  B: rgb('415aca'),
  v: rgb('cd9aff'),
  V: rgb('894ada'),
  p: rgb('ff93c4'),
  P: rgb('eb4588')
}

const designs: Record<StatusId, string> = {
  might: `
.........www
........wwcs
.......wwcsS
......wwcsS.
.....wwcsS..
.yy.wwcsS...
.wyywcsS....
..yyySS.....
..RryyY.....
.Rr..yY.....
yR..........
Yy..........`,
  arcana: `
.......pp...
.......pw...
..c...pwwp..
.cwc.pwwwwp.
..cppwwwwppp
....VpwpppV.
.....VpppV..
....yy.pp..v
...vY..VV...
..vY......c.
.vY.........
YY..........`,
  strength: `
..wwww......
..yyyyy.....
..yyYoy.....
.yyo........
.yyo..yyyy..
.yyo.yyyyyy.
yyyooyyYoyyy
yyyoyyyoooyy
yyyyyyoooooO
oyyyyyooooOO
.ooooooooOO.
...OOOOOO...`,
  charge: `
.....yy.....
.oo..yy..oo.
..y......y..
.....ww.....
....ywwY....
y..ywwwyY..y
y..Yywwwy..y
....Ywwy....
.....ww.....
..y......y..
.oo..yy..oo.
.....yy.....`,
  crit: `
.....o....ww
.o...yo..wwy
.yy..yo.ywy.
..yYyyoywy.o
..oyyywwwyy.
.ryyywwwyy..
ooyywwwyyyoO
..yywwyyy...
.ywwyoyyyo..
yywy.o.yyY..
.w...r...o..
w...........`,
  multi: `
.....w..w..w
....wr.wr.wr
...wwrwwrwwr
...wr.wr.wr.
..wwrwwrwwr.
..wr.wr.wr..
.wwrwwrwwr..
.wr.wr.wr...
.yr.yr.yr...
.y..y..y....
r..r..r.....
............`,
  pierce: `
.....ss.....
.....ws.....
.....ws..y..
.....SS..yy.
o....kk..yYy
.yywwwwwwwwy
.YyyyYYYYYyY
o....kk..yY.
.....ss..Y..
.....ws.....
.....sS.....
.....SS.....`,
  truesight: `
.....mm.....
.....Mm.....
...wwwwww...
..wwcbbcww..
.wwckkkkCww.
wwcckwkkCcww
wwcckkkmCcww
.wwCkkkkCww.
..wwCbbCww..
...ssssss...
.....mM.....
.....mm.....`,
  desperation: `
............
.rrrr..SSSS.
rpprrrSs..SS
pprrrrS....s
prrrrr.....S
rrrrrr.....S
.Rrrrr....S.
..Rrrr...S..
...Rrr..S...
....Rr.S....
.....RS.....
............`,
  momentum: `
.....ww.....
....wmmw....
...wmmmmw...
..wmmGGmmw..
.wmmG..Gmmw.
.mmG....Gmm.
.....ww.....
....wggw....
...wggggw...
..wggGGggw..
.wggG..Gggw.
.ggG....Ggg.`,
  drain: `
.rrrrrrrrrr.
rrpppRRppprr
RRRRRrrRRRRR
.wwwsssswww.
.wwS....SwS.
.wsS....SwS.
..s.....ss..
..s..r..s...
....rpR.....
....prr.....
....rrR.....
.....R......`,
  toxic: `
......g...gg
..g......wgg
........wggG
...g...wggG.
......wggG..
.g...wggGg..
.vv.wggG.g..
.VvvggG.....
..SVvv...g..
.sS.Vv..ggg.
vS......ggG.
V........G..`,
  combo: `
.......yyyy.
......ywwwyY
.....yw...yY
....yw....yY
....w..s..Y.
...ss.sS.yY.
..sw.SS.YY..
.ss..S..Y...
sw....ss....
sw...ss.....
Ssssss......
.SSSS.......`,
  fireblade: `
...o.....yyy
..or..o.ywoo
.oor..oywoOr
.yoR.oywoOr.
oyo.oywoOr..
o....woOr...
rww.yoOr..o.
.swwOOr..ro.
..swwr..ryy.
.vV.sw..ro..
sV...s..r...
w...........`,
  iceblade: `
..c......www
c.c.c...wwcc
.wcw...wwccC
ccwcc.wwccC.
.wcw.wwccC..
c.c.wwccC...
.vv.wccC..c.
.vvvccC..cwc
..VvvC..ccwc
.bB.Vv...cwc
sB...V....c.
w...........`,
  boltblade: `
....yy....yy
...yy....wyy
..yy....wyYy
.yyyy..wyYy.
....y.wyYy..
...y.wyYy...
.cc.wyYy..y.
.cccyYy..y..
..Cccy..yyyy
.vV.Cc...yy.
cV...C..yy..
w......y....`,
  guard: `
....wwww....
..wwwwwwss..
wwwcccbCCsss
wwcwwbCCCCss
wwcwbCCCCBss
wsccbCCCCBsS
.ssbbCCCBss.
.ssbCCCBBSS.
..ssCCBBSS..
...ssBBSS...
....ssSS....
.....sS.....`,
  ward: `
.....v......
....vwv.....
..vvvwwvvv..
.vpv.ww..vV.
.v..vvvv..V.
vp...vv....V
vv.vvwwvv..V
vv...vv...vV
Vvv..vv..vvV
vvVV....VVvv
.vvvvvvvvvv.
...VVVVVV...`,
  barrier: `
yyy..yy..yyy
ooo..oo..ooo
ooO..oO..ooO
yyyOkyyyOkyy
oooOkoooOkoO
OOOOOOOOOOOO
yykyyyyOkyyy
oOkooooOkooO
OOOOOOOOOOOO
yyyOkyyyOkyy
oooOkoooOkoO
OOOOOOOOOOOO`,
  evade: `
.....www....
....wm.mm...
....m..mm...
.wwwwmmmM...
..MMMMM..mm.
........m.mm
wwwwmmmmmmMM
..MMMMMMMMM.
....wwmmm...
..mmMMMmmM..
.....m..mM..
......mmM...`,
  reflect: `
......yyyy..
.....ywcccy.
....ywccwwcY
....yccwwcbY
....ycwwcbbY
....ywwcbbBY
....YccbbBYO
....YYYyyYO.
...yY.OOO...
..yY........
.yyO........
.YO.........`,
  thorns: `
.....w......
.....ws.....
.....ws.....
w...wwsS...w
ws..wwsS..ws
.wS.wwsS.ws.
.wwSwwsSwss.
.wwSwwsSwss.
..wSswsSwS..
oorrorrorrro
rrRrrRrrRrRr
.RRRRRRRRRR.`,
  cap: `
............
..wyyyyyyy..
.wwYyyyyYyy.
wwyYYyyYYyyy
wwwwwwyyyyyy
.YYoYYYYoYY.
..YoYYYYoY..
...YoYYoY...
....YooY....
.....oo.....
.....OO.....
............`,
  endure: `
...yyyyyy...
.yyooooooyy.
.yooooooooy.
yokooooookoO
yookkookkooO
yooooooooooO
yokkkkkkkkoO
ykwwswwswwkO
ykSSSSSSSSkO
okwwswwswwko
.okkkkkkkkO.
...OOOOOO...`,
  regen: `
............
.ggg....ggg.
gmmmg..ggggG
gmgggggggggG
gggggwwggggG
gggwwwwwwggG
GggwwwwwwggG
.GgggwwgggG.
..GggggggG..
...GggggG...
....GggG....
.....GG.....`,
  immunity: `
....yyyy....
..ywyyyyyy..
..Yy....yY..
...YYYYYY...
w..........w
ww........ww
wwww....wwww
.swww..wwws.
wwwwwwwwwwww
..swwsswws..
.wwss..ssww.
..ss....ss..`,
  rage: `
...oo..oo...
...or..or...
...or..or...
ooorr..orrrr
rrrrR..rrrrR
............
............
oooor..oooor
rrror..orrrR
...or..or...
...or..or...
...rr..rr...`,
  link: `
..pppp......
.pP..pp.....
pP....pP....
pP....pP....
pP....pP....
pP...cpPccc.
.pP.ccpP..cC
..pppp....cC
....cC....cC
....cC....cC
.....cc..cC.
......ccCC..`,
  haste: `
ww..........
.wwww.yyyy..
..wwwwyyyO..
.wwwssrooR..
..sswwrooR..
.wwwwsrooR..
...ss.roooO.
.....wrooooO
.....roooyyO
.....ryyyyyO
.....OOOOOOO
............`,
  berserk: `
y..........y
yy........yy
.yY..rr..yY.
.yY.roor.yY.
.yYrroorrrY.
..rrrrrrrR..
..rorkkrrR..
..rkrrrRkR..
..rkyrrykR..
..rrkRRkRR..
..rRkRRkRR..
..r..RR..R..`,
  stop: `
.yyyyyyyyyy.
.YYYYYYYYYO.
..w......s..
..wccccccs..
...wccccs...
....wccs....
....w.cs....
...w..c.s...
..w..ccc.s..
..wccccccs..
.yyyyyyyyyy.
.OOOOOOOOOO.`,
  weak: `
...........w
.oo......wss
..o..r..wssS
.......wsSS.
......wSS...
.y....S..r..
.yy.ws......
..yyss...oo.
..RryyY.....
.Rr..yY.....
yR..........
Yy..........`,
  blind: `
..........r.
.........rrr
...vvvvvrrR.
..vvVVVrrV..
.vvVkkrrVvv.
vvVVkrrkVVvv
vvVVrrkkVVvv
.vVrrkkkVVv.
..rrVVVVVv..
.rrvvvvvv...
rrR.........
.R..........`,
  vulnerable: `
....ww..s...
..wwsr..sss.
wwsrR...roSS
wrroR..rooRS
wrro..rrooRS
srr..rrroorS
.srrR..rorrS
.srr...rrrS.
..sr..rrrS..
...s..rrS...
....s.RS....
......S.....`,
  sunder: `
....ssss....
...swwwws...
..swwssssS..
.swsssSSSSS.
.sssSSyySSSS
..SS.yy.SSSS
....yy...SS.
...yy..o..S.
..yY...yy...
.yY..rr..yy.
yY......o...
Y.......r...`,
  expose: `
....pppp....
..pppppppp..
.pp......pP.
.p..yyyy..P.
pp.yyyyyy.PP
pp.yywwyy.PP
pp.yywwyy.PP
pp.yyyyyy.PP
.p..yyyy..P.
.pp......PP.
..pPPPPPPP..
....PPPP....`,
  wet: `
.....cc.....
.....cc.....
....wccc....
....wccC..c.
...wcccCC...
..wwcccCCC..
..wcccccCC..
.cccccccCCB.
.cwcccccCCB.
..cwcccCCB..
..CccCCBBB..
....BBBB....`,
  oil: `
...yyy......
..yy.yy..yyY
..y...y..oyY
.wwwwwwwoyy.
.yyyyyyyoyY.
.yyyykyyoo..
.yyykkkyo..y
.yyykkkyo..y
.yyyyyyyo.yy
.oooooooo.yy
.OOOOOOOO...
............`,
  mini: `
p..p....p..p
.p.p....p.p.
..pp....pp..
pppp....pppp
.....ww.....
.....ss.....
....yyyy....
...wyyyyw...
....oooo....
....s..s....
...ss..ss...
............`,
  poison: `
....yooO....
...wwwwss.v.
....wkkS....
....wkkS.v..
...wskkss...
..wsVvvVsS..
.wsvvVvvvvS.
.wwvvvvwvvS.
.swvvvvvvVS.
.svvvVvvVVS.
..sVVVVVVS..
...ssSSSS...`,
  venom: `
...gggggg...
..gwgggggg..
.gwgggggggG.
gggggggggggG
ggkkkggkkkgG
ggkkkggkkkgG
ggkkggggkkgG
.ggggkkgggG.
..GggggggG..
...gkgGkg...
...gkggkG...
...G.GG.G...`,
  burn: `
.....o......
.....oo.....
....oyoo....
...oyyyo.r..
...oyyyo.or.
.royyyyoyyor
.oyyywyyyyor
royywwwyyyor
royywwwwyyor
.roywwwyyOr.
..rooyyOOr..
...rrrrrr...`,
  bleed: `
.....rr.....
.....rr.....
....rrrr....
...rrrrrr...
...wrrrrr...
..rwrrrrrr..
.rrwrrrrrrR.
.rwwrrrrrrR.
.rrrrrrrrrR.
.rrrrrrrrRR.
..rrrrrrRR..
...RRRRRR...`,
  shock: `
......yyyo..
.....wyyY...
....wyyY..y.
.o.wyyY..yy.
..wyyy...y..
.wyyyyyyyyY.
.YYYyyyyyY..
....oyyyY...
..y.yyyY....
.yy.yyY.....
...yyY......
...y........`,
  leech: `
.......pppp.
.....pppPPpp
....pppP...P
....ppP....P
..ppppP.....
.ppppppP....
ppwwwwwpP...
pwkwkwkwP...
pwkkkkkwP...
pwkrkrkwP...
.ppwwwpP....
..PPPPP.....`,
  plague: `
.....gg.....
.gg..gG..gg.
.gG.gggg.gG.
..gggggggG..
..ggkkgggg..
ggggkkggGggG
gGgggggGGggG
..gggkgggG..
..ggkkggGG..
.gg.GggG.gg.
.gG..gG..gG.
.....gG.....`,
  bomb: `
.........o..
......s.ywyY
....ss.S.y..
...ssSSS....
..ssSSSSSs..
.swwSSSSSSS.
.swSSSSSSSS.
.sSSSSSSSSS.
.SSSSSSSSSS.
..SSSSSSSS..
..sSSSSSSS..
....ssss....`,
  doom: `
.........o..
.....wwwwws.
...wwwwwwssS
..wwssssoO..
.wws...oO...
.ws...oO....
ws...oO.....
w....oO.....
s...oO......
...oO.......
..oO........
..O.........`,
  noheal: `
....mmmm..rr
....mmmm.rrR
....mmm.rrR.
mmmmmm.rrR.m
mmmmm.rrR.mm
mmmm.rrR.mmm
mmm.rrR.mmmM
MM.rrR.mMMMM
..rrR.mm....
.rrR.mmm....
rrR.mmmM....
rR..MMMM....`,
  undead: `
...m.m......
...m.m..m...
.m.m.m..m...
.m.m.m..m...
.mmmmmmmm...
.mmmMmmmM..m
.mmmrrrmmMmM
..mMMrrrmMM.
..mmMMmmmM..
...mmmmMM...
...mrrrMM...
...rrRRRR...`,
  stun: `
.....yy.....
.....yy.....
....yyyy....
.yyyyyyyyyy.
..yyyyyyyy..
...yyyyyy...
.ccyyyYyycc.
cc.yy..YY.cc
c.........cC
.cccccccccC.
..y.CCCC.y..
.........y..`,
  freeze: `
...cccccccc.
..cwwwwwwwcC
.cwwcccccwcC
wwwwwwwwwccC
wccccccwccCC
wcwwcccwcCCC
wcwccccwCCCC
wccccccwCCCC
wcccccCwCCC.
wcccCCCwCC..
wccCCCCwC...
wwwwwwww....`,
  sleep: `
....yyy.....
..yyyy...c..
.yyyy...cwc.
.wyy.....c..
ywyy........
yyyy........
yyyy......o.
yYyyy......y
.yYyyyyyyyyY
.yyYyyyyyyY.
..yyyyyyyY..
....YYYY....`,
  paralyze: `
..y..oo....y
.yy.oooo..yy
.y..oooo..y.
yy...OO..yy.
yyy......yyy
.yy.oooo..yy
.y.oooooo.y.
y..ooOOoo.y.
...oo..ooy..
...oO..oO...
...oO..oO...
..oOO..oOO..`,
  petrify: `
...wwsssss..
..wssssssSS.
..ssssssSSS.
..ssSSssSSS.
..skksskkSS.
..ssssssSSS.
..sswssSSSS.
..sSkkkSSSS.
...ssssSSS..
....sSSSS...
..ssssssSSS.
.ssSSSSSSSSS`,
  confuse: `
...vvvvvv...
..vvvVVvvv..
.vv......vv.
vv..pppp..vV
vv.pp..pp.vV
vV.p.yy.pP.V
vV.p.YY.pP.V
vV.pp...pP.V
.V..ppppP.vV
..V......vv.
...V...vvvV.
.....vvvv...`,
  charm: `
............
..ppp..ppp..
.pppppppppp.
ppwwpppppppP
ppwppppppppP
pppppppppppP
.pppppppppP.
..pppppppP..
...pppppP...
....pppP....
.....PP.....
............`,
  silence: `
..wwwwwwww..
.wwwwwwwwww.
wwwrrwwrrwww
wwwrrrrrrwws
wwwwrrrrwwws
wwwwrrrrwwws
wwwrrrrrrwws
.wwrrwwrrws.
..wwwwwwss..
..wwwss.....
..wws.......
..s.........`,
  frog: `
..gg....gg..
.gwwg..gwwg.
gwkkwggwkkwg
gwkkwggwkkwg
ggwwggggwwgg
gggggGGggggG
gggggggggggG
gkkggggggkkG
.gkkkkkkkkG.
..gyyyyyyG..
...gyyyyG...
....GGGG....`,
  fear: `
....wwww....
..wwwwwwws..
..wwwwwwww..
.wwkkwwkkws.
.wwkkwwkkws.
.wwwwwwwwws.
.wwwwkkwwws.
.wwwkkkkwws.
.wwwkkkkwws.
wwwswwwwswss
www.ssws.sss
ws...ss...ss`
}

// One pixel of breathing room keeps the art clear of the buff/debuff frame.
export function paintStatus(id: StatusId) {
  const pixels = new Pixels(14, 14)
  pixels.stamp(1, 1, designs[id].trim().split('\n'), palette)
  return pixels
}

const images = new Map<StatusId, ImageData>()

/** Share the exact same pixels between the lineup and the battle overlay. */
export function drawStatus(canvas: HTMLCanvasElement, id: StatusId) {
  let image = images.get(id)
  if (!image) {
    const { data, width, height } = paintStatus(id)
    image = new ImageData(data, width, height)
    images.set(id, image)
  }
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d')?.putImageData(image, 0, 0)
}
