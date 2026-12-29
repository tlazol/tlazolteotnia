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
ws...ss...ss`,
  vigor: `
.....ww.....
..m..mm..m..
...g.gg.g...
..ggg..ggg..
.gwwggggggg.
.gwgggggggG.
.ggggggggGG.
..ggggggGG..
...ggggGG...
....ggGG....
.....GG.....
............`,
  hunt: `
....rrrr....
..rrR..Rrr..
.r..r..r..r.
.r...rr...r.
r.rr....rr.r
r..r.ww.r..r
r..r.ww.r..r
r.rr....rr.r
.r...rr...r.
.r..r..r..r.
..rrR..Rrr..
....rrrr....`,
  opening: `
.ss.........
.wwwwwwwwy..
.swyrrooyyy.
.swrrooyyyYY
.syrooyyyYY.
.syoyyyYY...
.syyyyY.....
.syyY.......
.sS.........
.sS.........
.sS.........
SSSS........`,
  cadence: `
.........vv.
......pppwP.
...pppwwppP.
...wwwpP..P.
...pPP....P.
...p......P.
...p....yyP.
...p...ywyY.
..yp...yyY..
.ywy....Y...
.yyY........
..Y.........`,
  ambition: `
.....yy.....
.w...ww...w.
yyy.yyyY.yyy
.y.yyyyyy.y.
.yyyyyyyyyY.
.yYyyyyyyYY.
.yYyrrrYyYY.
.yYYrwrYYyY.
.yYyrrryYYy.
.OOOOOOOOOO.
.ywwyyyyyyY.
.YYYYYYYYYO.`,
  vendetta: `
.y........y.
.yy......yy.
..yy....yy..
..roorrOOr..
.rrrrrrrrrr.
rwrrrrrrrrwr
rkwrrrRrrwkr
rwkkrrrrkkwr
.rrwwrrwwrR.
..RrrrrrrR..
...RRrrRR...
.....RR.....`,
  precision: `
.....yy.....
.....yy.....
.....ww.....
....wyyw....
...wyyyyw...
..wyywwyyw..
..wyywwyyw..
...wyyyyw...
....wyyw....
.....ww.....
.....yY.....
.....YY.....`,
  barrage: `
..wo.wo.wo..
..oo.oo.oo..
.ww..w..ww..
.oo..o..oo..
.w...w...w..
.oo..o..oo..
w.w.ww..w.w.
w.wwwww.wwww
owwwowwwoowO
.oyyyoooyyO.
..OoyyoyoO..
...OOOOOO...`,
  echo: `
....y.......
.....y..o...
......y..o..
...y..y..o..
....y..y..o.
.ww.y..y..o.
.ww.y..y..o.
....y..y..o.
...y..y..o..
......y..o..
.....y..o...
....y.......`,
  resonance: `
.y..c..c..y.
y..cw..cw..y
y..cw..cw..y
y..cw..cw..y
.y.cw..cw.y.
...cw..cw...
...cwwwwC...
....cccC....
.....cC.....
.....cC.....
.....cC.....
.....CC.....`,
  prism: `
.....w......
....wsw.....
....wsw...rr
...wssSw.roo
...wssSwroyy
wwwwsSSwwygg
..wssSSSwgcc
..wssSSSwcbb
.wssSSSSSwvv
.wssSSSSSw..
wwwwwwwwwww.
............`,
  holyblade: `
.....ww.....
....wyyw....
.y..wyyw..y.
....wyyw....
....wyyw....
..y.wyyw.y..
....wyYw....
.y..wyYw..y.
.yyyswwsyyy.
.YYYYccYYYY.
.....sS.....
.....yy.....`,
  darkblade: `
..v.....V.v.
..vv.....v..
..wvv....V..
..wvvv...V..
..wVvvv.....
...wVvvv....
....wVVvv..p
.....wVVv.pp
......wVVpp.
.......ppp..
......pp.pv.
.....p....VV`,
  ember: `
.....yy.....
.....oyy....
..y..yoyo...
.oy.yyooy.o.
.yy.yy.oy.oo
.yy.y...y.yo
.ooy.wwy.ooO
.oo.ywwy.ooO
..o.yyyy.oo.
..Oo.yy.ooO.
...OoooooO..
.....OOO....`,
  sleet: `
....ccccc...
..ccwwwwc...
.cwwwwwwwc..
cwwwwwwwwwc.
cwwssssssssc
.CCCCCCCCCC.
...w...w....
..cc..cc..w.
..CC..CC.cc.
.w...w...CC.
cc..cc......
CC..CC......`,
  spark: `
...yy..yy...
...ww..ww...
...ss..ss...
..yyyyyyyy..
.yyykkkyyyY.
.yykkykyyyY.
.ykyyykkkyY.
.yyyykkyyyY.
.yyykkyyyYY.
.YYYkyyyyyY.
..yyyyyyyy..
...YYYYYY...`,
  radiance: `
.....yy.....
.y...ww...y.
..y.ywwy.y..
...y.ww.y...
..y.wwww.y..
ywwwwwwwwwwy
ywwwwwwwwwwy
..y.wwww.y..
...y.ww.y...
..y.ywwy.y..
.y...ww...y.
.....yy.....`,
  abyss: `
...vvvvvv...
..vpwwppvv..
.vvvVVVVppv.
.vV.....Vpv.
vV...pp..Vpv
vV..v..p.Vpv
vV..v..p.Vpv
vV..vvv..Vpv
.vV.....Vpv.
.vvVVVVVvvV.
..vvvvvvvV..
....VVVV....`,
  shred: `
....ww...ww.
...wcc..wcc.
...wc...wc..
..wc...wc...
.wc...wc...r
wc...wc...rr
c...wc...rr.
...wc...rr..
..wc...rr...
..c...rr....
.....rr.....
.....r......`,
  serration: `
..........ww
.........wws
.......wwss.
......wssSS.
....wwssS...
...wssSS....
.wwssS...rr.
wssSS....rr.
sS......rprr
........rprr
........rrrR
.........RR.`,
  bolster: `
......ww....
.....wccw...
....wwccww..
..wwwccccww.
..wcccccccw.
..wwwwwwwww.
.wwwwwwwwww.
.wcccwwcccw.
.wcccwwcccw.
..wccwwccw..
...wwwwww...
.....ww.....`,
  fervor: `
..o...o...o.
.o.o.o.o.o.o
.o.o.o.o.o.o
..o...o...o.
............
.oyyyyyyyy..
.oyyyyyyyoo.
.oyyywwyoyo.
.oyyyyyo.oO.
.OoooooOoO..
..OOOOO.....
..rrrrr.....`,
  armor: `
.wss....ssw.
wsssw..wsssw
wssSwwwwSssw
wssSSssSSssw
.swSSssSSws.
..wssSSssw..
..wssSSssw..
..wwwwwwww..
..wSSssSSw..
..wwwwwwww..
..wSSssSSw..
..ssSSSSss..`,
  parry: `
....w....ww.
...wy...wws.
..wyy..wwsS.
.wyyy.wwsS..
.wyyYwwsS...
.wyYwwsS....
.wYwwsS.....
..wsSS....yy
..SS...yyyyY
......yyYYY.
.....yYY....
....Y.......`,
  veil: `
.....pp.....
....pwwp....
...pvwwvp...
..pvvwwvvp..
.pvvvwwvvvp.
pvvvwwwwvvvp
pvvw....wvvp
pvw..yy..wvp
pw..yyyy..wp
w...yyyy...w
V....yy....V
V..........V`,
  shelter: `
.....mM.....
...mmmmm....
..mmwwmmm...
.mmmwmmmmM..
mmmmmwmmmmM.
mwwmmwmmwwmM
m..mwmmM..mM
....mM......
....mM......
....mM..w...
....mM.mm...
.....mmM....`,
  counter: `
....oo......
...ooo......
..ooo.......
.ooo........
owwwwwwwwo..
.ooo....ooo.
..oo.....oo.
...o.....oo.
.........oo.
..ooooooooo.
..oooooooO..
............`,
  grace: `
...yyyyyy...
..yy....yy..
...yyyyyy...
............
ww...mm...ww
www.mwwm.www
.swwmwwmwws.
.sssmmmmsss.
..ssmmmmss..
...ssmmss...
.....MM.....
............`,
  mending: `
..........ww
.........wmM
........wmM.
.......wmM..
......wmM...
..w..wmM....
..wwwwM..gg.
...wwM...gg.
..Mmww.ggggg
.Mm..w.ggggg
Mm.......gg.
M........gg.`,
  rampart: `
.ww..ww..ww.
.ss..ss..ss.
.ssssssssss.
.sSSssSSssS.
.wssswssswS.
.sssswsssSS.
.ssssssssss.
.wwsskksswS.
.ssSkkkkssS.
.ssSkkkkssS.
.ssSkkkkssS.
SSSSkkkkSSSS`,
  antidote: `
....yyyy....
....YYYY....
...wwsssw...
....ws.s....
....ws.s....
...ws...s...
..wsgggggs..
.wsggwggggs.
.wsgwwwwggs.
.wsggwgggGs.
..sgggggGG..
...ssssss...`,
  focus: `
..w......w..
.w.y....y.w.
w.yy....yy.w
.y...ww...y.
....wyYw....
...wyyyYw...
...wyyYYw...
....wYYw....
.y...ww...y.
w.yy....yy.w
.w.y....y.w.
..w......w..`,
  spring: `
.cc..cc..cc.
c..ccwwcc..c
...c.ww.c...
...c.ww.c...
.c.c.ww.c.c.
.c...ww...c.
.....cc.....
swwwwwwwwwws
.sccwwccccs.
..sccccccs..
...SSssSS...
.....ss.....`,
  frostbite: `
....c..c....
.c..wccw..c.
..c..ww..c..
..cc.ww.cc..
.wwwcwccwww.
..cccccccc..
..wwwwwwww..
...cwwwwc...
...c.ww.c...
...C.ww.C...
.....cc.....
.....CC.....`,
  eclipse: `
.....oo.....
..oyyyyyyo..
.oyyyykkyyo.
.yykkkkkkky.
oyykkkkkkkyo
oykkkkkkkkyO
oykkkkkkkkyO
oykkkkkkkkyO
.ykkkkkkkky.
.OykkkkkkyO.
..OyyyyyyO..
....OOOO....`,
  judgment: `
.....yy.....
....yyyy....
....ywwy....
yyyyywwyyyyy
ywwwwwwwwwwy
yyyyywwyyyyy
....ywwy....
....ywwy....
..o.ywwy.o..
...oywwyo...
....yyyy....
.....YY.....`,
  conductor: `
..y...ss....
.y...wwyy...
.y....ss....
.y....yy....
.yyy..ss...y
..y...ss..y.
.y....ss.yy.
......ss..y.
.....ssss..y
....ssSSss..
...ss.SS.ss.
..ss..SS..ss`,
  brittle: `
.....ss.....
..wwws.sww..
.wwss..sssw.
.wss..ssssS.
wsss..ssssSS
wwsss..ss.ss
.ss.sss...SS
.ss..s..ssSS
.Sss...ssSS.
..Ss..ssSS..
...S.sSSS...
....SSS.....`,
  fracture: `
.ss..ww...s.
.wss..w...s.
..ss..ss.ww.
...s..s..s..
....o...o...
.yy.oooo..ss
..oyy..ooy..
....o.oyy.ss
..ws..s..s..
.ws...ww..s.
.s....ws..s.
s....ss...ss`,
  mark: `
.....rr.....
...r.rr.r...
..r..rr..r..
.r...rr...r.
....r..r....
rrrr.ww.rrrr
rrrr.ww.rrrr
....r..r....
.r...rr...r.
..r..rr..r..
...r.rr.r...
.....rr.....`,
  mine: `
......r.....
.....ror....
......r.....
..wwsssssS..
.wssskkkssS.
wwwsryyyrssS
wswwsssssssS
ssSSSSSSSSSS
.ssssssssss.
..SSSSSSSS..
............
............`,
  trap: `
.....vv.....
.v..v..v..v.
..vv....vv..
..vvvvvvvv..
..v.vwwv.v..
.v..wppw..v.
.v..wppw..v.
..v.vwwv.v..
..vvvvvvvv..
..vv....vv..
.v..v..v..v.
.....vv.....`,
  kindling: `
......yy....
.....yyyy...
....yywwyo..
....oywwyo..
.....oyyo...
......oo....
.o...sS...o.
..o..sS..o..
.....sS.....
.oo.sS..oo..
....sS......
....SS......`,
  shatter: `
.ww..cc..cw.
.wc..cw..cw.
.cC..cw..cc.
..c..c...C..
w..w...c...w
wc..ww...c.w
.cc..cc..cc.
..cc...cc...
..C....c..C.
....c..cc.C.
....cc..c...
.....C......`,
  static: `
...w....w...
..yy....yy..
.yy......yy.
yyyy....yyyy
..YY....YY..
..Y.y..y.Y..
.y.ywyywy.y.
..ywwwwwwy..
...ywwwwy...
..y.ywwy.y..
.y...yy...y.
.....Y......`,
  attrition: `
.rr......rr.
.rr......rr.
.rr......rr.
.rr......rr.
.rr......rr.
.rr..ww..rr.
rrr..ss..rrr
.rrr.ss.rrr.
..rr.ss.rr..
.....SS.....
....ssss....
...ssssss...`,
  haze: `
....ppppp...
..vvwwwwpv..
.vwwvvvvvpv.
vwwvvVVVvvvV
.ppvpvvvvpv.
...vvvvvvv..
vvv......vvv
..vvvvvvv...
.......vvvvv
.vvvvvvv....
.....vvvvvvv
..vvvv......`,
  backfire: `
.....y......
....oyo.....
..y.ywy.y...
..yywwwyy...
.ooyyyyyo...
..oRrrRo....
...R.rR.....
...R.rR.....
.o.R.rR.o...
..orrRro....
...orrO.....
....OO......`,
  disarm: `
rr.......ww.
rrr.....wss.
.rrr...wssS.
..rrr.wssS..
...rrrssS...
..ywrrrS....
..yywrrr....
..yYY.rrr...
.syyYY.rrr..
ss..YY..rrr.
s........rrr
..........rr`,
  seal: `
rr...vv.....
rrr..vv.....
.rrrvwwv....
..rrrwwv....
.vvrrrwwvv..
vvv.rrr.vvv.
.vv..rrrvv..
..v..vrrr...
..v..vvrrr..
.....vv.rrr.
.....vv..rrr
..........rr`,
  curse: `
...pvvvvp...
..vp....pv..
.p..wwww..p.
v..wwwwww..v
v.wwkkkkww.v
v.wwrwwrww.v
v.wwwkkwww.v
v..wwwwww..v
p...wkwk...p
.v........v.
..vvv..vvv..
.....vv.....`,
  insomnia: `
..vv........
.vv.....p...
vv......pp..
v.........p.
v...pppp....
v.ppwwwwpp..
.ppwwkkwwpp.
ppwwkkkkwwpp
.ppwwkkwwpp.
..ppwwwwpp..
....pppp....
..v..vv..v..`,
  countdown: `
.ssssssssss.
.SwwwwwwwwS.
..srrrrrrs..
..s.rrrr.s..
...s.rr.s...
....srrs....
....srrs....
...s.r..s...
..s..rr..s..
..s.rrrr.s..
.SwwwwwwwwS.
.SSSSSSSSSS.`,
  rust: `
..wwwwwwww..
..sssoosss..
..sssoooso..
..sssssooo..
..soosssss..
..oOooosss..
..oOoossso..
..sooossoo..
...ssoooo...
...ssooos...
....oOoS....
.....OO.....`,
  rot: `
.....gg.....
.....gg.....
....gggg....
...gwwggg...
..gwgggggG..
..gwggggGG..
...ggggGG...
....GGGG....
......g.....
sss..gg..sss
SSssoGGossSS
..SSSSSSSS..`,
  infection: `
...ggg..gg..
..gwggg..g..
.gwggggG....
.ggggggG..gg
..ggggG..gwg
...GGG...ggG
gg...ggg..G.
gwg.gwggg...
ggG.gwgggG..
.G..gggggG..
.....gggG.gg
......GG..GG`,
  blight: `
.vv..vv..vv.
vwwvvwwvvwwv
.vvvvvvvvvv.
..vVVVVVVv..
.vVwwwwwwVv.
.vwkkwwkkwv.
.vwkkwwkkwv.
.vwwwkkwwwv.
..vwwwwwwv..
..vwvvvvwv..
.vv.v..v.vv.
.v..v..v..v.`,
  chill: `
.c...c...c..
..c...c...c.
..w...w...w.
.c...c...c..
.c...c...c..
..c...c...c.
..w...w...w.
.c...c...c..
.c...c...c..
..c...c...c.
..C...C...C.
.C...C...C..`,
  debt: `
.wwwwwwww...
wsssssssw...
.swwwwwws...
.swsssssS...
.swwwwwsS...
.swsssrss...
.swwwrrrs...
.sssrrprrs..
.sssrrwrrs..
.sssrrrrRs..
..sssrrRsss.
...SSSSSSSS.`,
  peril: `
.....yy.....
.....yy.....
....yyyy....
...yyrryy...
...yykkyy...
..yyykkyyy..
..yyykkyyy..
.yyyyrryyyy.
.yyyykkyyyy.
yyyyyyyyyyyy
YYYYYYYYYYYY
............`,
  thirst: `
..cc........
..cc..cc....
..C...cc..cc
......CC..cc
.w........C.
.ws......sw.
.wc......cw.
.sc......cS.
..cwwwwwwc..
..cccccccc..
..CCCCCCCC..
............`,
  mire: `
..o..o..o...
.oO.oO.oO...
....OO......
...oo...oo..
o...OO..oO..
oo..oo..OO.o
Ooooo..ooooO
ooOoOooOoooo
.OOOOOOOOOO.
..ss....ss..
....ssss....
............`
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
