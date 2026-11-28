import { Fragment, Grammar } from '../engine';

/**
 * 전투 상보 조각 (초안).
 *
 * 변수: provinceName, terrain, attackerName, attackerCommander, attackerTroops,
 *       defenderName, defenderCommander, defenderTroops, victorName, victoryType, casualties
 * 태그: outcome(decisive|narrow|rout|retreat), terrain(평야|구릉|산악|산림|습지|해안|사막), casualties(yes|no), commanders(yes|no)
 *
 * outcome 의미: decisive/narrow = 공격군 승리, rout/retreat = 공격군 패배(수비군 승리).
 * victoryType 값은 militaryEngine이 정합니다: 압도적 승리 | 신승 | 처참한 패배 | 명예로운 후퇴
 */

const opening: Fragment[] = [
  { id: 'btl.open.plain', when: { terrain: ['평야'] }, text: '{provinceName}의 드넓은 평야 위로 두 군대의 깃발이 마주 섰습니다.' },
  { id: 'btl.open.hill', when: { terrain: ['구릉'] }, text: '{provinceName}의 구릉 능선을 사이에 두고 양군이 대치했습니다.' },
  { id: 'btl.open.mountain', when: { terrain: ['산악'] }, text: '{provinceName}의 험준한 산길에서 양군이 좁은 길목을 두고 맞붙었습니다.' },
  { id: 'btl.open.forest', when: { terrain: ['산림'] }, text: '{provinceName}의 울창한 숲 속, 나뭇가지 사이로 창끝이 번뜩였습니다.' },
  { id: 'btl.open.marsh', when: { terrain: ['습지'] }, text: '{provinceName}의 질척한 습지에서 병사들의 발이 진흙에 빠졌습니다.' },
  { id: 'btl.open.coast', when: { terrain: ['해안'] }, text: '{provinceName}의 해안 모래밭 위로 파도 소리가 북소리에 섞여 들었습니다.' },
  { id: 'btl.open.desert', when: { terrain: ['사막'] }, text: '{provinceName}의 사막 열기 속에서 병사들의 갑옷이 달아올랐습니다.' },
  { id: 'btl.open.generic', text: '{provinceName}의 {terrain} 벌판 위로 흙먼지가 자욱하게 피어올랐습니다.' },
];

const forces: Fragment[] = [
  { id: 'btl.forces.1', text: '{attackerName}의 군단({attackerTroops}명)과 {defenderName}의 수비대({defenderTroops}명)가 정면으로 충돌했습니다.' },
  { id: 'btl.forces.2', when: { commanders: ['yes'] }, text: '{attackerCommander|이/가} 이끄는 {attackerTroops}명이 {defenderCommander|이/가} 지키는 {defenderTroops}명의 진영으로 돌진했습니다.' },
  { id: 'btl.forces.3', text: '나팔이 울리자 {attackerName}의 {attackerTroops}명이 전진했고, {defenderName}의 {defenderTroops}명이 방패를 맞대어 막아섰습니다.' },
];

const clash: Fragment[] = [
  { id: 'btl.clash.melee', text: '백병전의 함성과 군마의 비명이 대지를 뒤흔들었습니다.' },
  { id: 'btl.clash.arrows', text: '화살 비가 하늘을 덮었다가 방패 위로 쏟아졌고, 전열이 출렁였습니다.' },
  { id: 'btl.clash.shields', text: '창과 방패가 부딪치는 둔탁한 소리가 쉼 없이 이어졌습니다.' },
  { id: 'btl.clash.mountain', when: { terrain: ['산악'] }, text: '바위 사이로 굴러떨어지는 돌과 비명이 뒤섞였습니다.' },
  { id: 'btl.clash.marsh', when: { terrain: ['습지'] }, text: '진흙에 발이 묶인 기병이 속절없이 쓰러졌습니다.' },
  { id: 'btl.clash.forest', when: { terrain: ['산림'] }, text: '나무 사이를 오가는 기습에 전열이 여러 번 끊겼습니다.' },
  { id: 'btl.clash.plain', when: { terrain: ['평야'] }, text: '평원을 가르는 기병 돌격이 연이어 대열을 뒤흔들었습니다.' },
  { id: 'btl.clash.hill', when: { terrain: ['구릉'] }, text: '능선을 차지하려는 양측의 돌격이 번갈아 되풀이되었습니다.' },
  { id: 'btl.clash.coast', when: { terrain: ['해안'] }, text: '밀려오는 파도 속에서 병사들이 발을 딛고 버티며 싸웠습니다.' },
  { id: 'btl.clash.desert', when: { terrain: ['사막'] }, text: '모래바람이 시야를 가리는 가운데 전열이 흩어졌다 다시 모였습니다.' },
];

const outcome: Fragment[] = [
  { id: 'btl.out.decisive.1', when: { outcome: ['decisive'] }, text: '마침내 {victorName}의 군단이 {victoryType|을/를} 거두었습니다!' },
  { id: 'btl.out.decisive.2', when: { outcome: ['decisive'] }, text: '적의 전열이 한꺼번에 무너졌고, {victorName}의 군단이 {victoryType|을/를} 거두었습니다.' },
  { id: 'btl.out.narrow.1', when: { outcome: ['narrow'] }, text: '해가 기울 무렵에야 {victorName}의 군단이 간신히 {victoryType|을/를} 거두었습니다.' },
  { id: 'btl.out.narrow.2', when: { outcome: ['narrow'] }, text: '양측 모두 지쳐 쓰러지는 가운데 {victorName}의 군단이 아슬아슬하게 {victoryType|을/를} 거두었습니다.' },
  { id: 'btl.out.rout.1', when: { outcome: ['rout'] }, text: '공격군은 {victoryType|으로/로} 무너졌고, {victorName}의 군단이 전장을 지켜 냈습니다.' },
  { id: 'btl.out.rout.2', when: { outcome: ['rout'] }, text: '공격군의 대열이 산산이 흩어졌고, 싸움은 {victoryType|으로/로} 끝났습니다.' },
  { id: 'btl.out.retreat.1', when: { outcome: ['retreat'] }, text: '공격군은 질서를 유지한 채 물러났고, 싸움은 {victoryType|으로/로} 막을 내렸습니다.' },
  { id: 'btl.out.retreat.2', when: { outcome: ['retreat'] }, text: '북소리가 퇴각을 알렸고 싸움은 {victoryType|으로/로} 끝났습니다. {victorName}의 군단은 물러나는 적을 쫓지 않았습니다.' },
];

const report: Fragment[] = [
  { id: 'btl.report.decisive', when: { outcome: ['decisive'] }, text: '전령이 달려와 고했습니다.\n“전선의 승기가 우리 손에 들어왔습니다, 각하! 적들이 전열을 잃고 패주하고 있습니다!”' },
  { id: 'btl.report.narrow', when: { outcome: ['narrow'] }, text: '지휘관이 피 묻은 투구를 벗으며 고했습니다.\n“간신히 버텨 냈습니다, 각하. 이긴 것은 맞으나 다음 전투를 장담하기는 어렵습니다.”' },
  { id: 'btl.report.rout', when: { outcome: ['rout'] }, text: '살아남은 전령이 숨을 몰아쉬며 고했습니다.\n“전선이 무너졌습니다. 흩어진 병사들을 수습해 물러나야 합니다.”' },
  { id: 'btl.report.retreat', when: { outcome: ['retreat'] }, text: '지휘관이 고개를 숙이며 고했습니다.\n“더는 버틸 수 없어 물러납니다. 병사들을 살려 두는 것이 훗날을 위한 길입니다.”' },
];

const toll: Fragment[] = [
  { id: 'btl.toll.1', when: { casualties: ['yes'] }, text: '전장을 정리한 뒤 집계된 손실은 다음과 같습니다. {casualties}.' },
  { id: 'btl.toll.2', when: { casualties: ['yes'] }, text: '서기들이 시신을 세어 기록한 피해는 다음과 같았습니다. {casualties}.' },
];

export const BATTLE_GRAMMAR: Grammar = {
  id: 'battle',
  slots: { opening, forces, clash, outcome, report, toll },
  recipes: [
    { steps: [{ slot: 'opening' }, { slot: 'forces' }, { slot: 'clash' }, { slot: 'outcome' }, { slot: 'report' }, { slot: 'toll' }] },
    { steps: [{ slot: 'opening' }, { slot: 'clash' }, { slot: 'forces' }, { slot: 'outcome' }, { slot: 'toll', chance: 0.6 }, { slot: 'report' }] },
  ],
};

export const BATTLE_VARS = [
  'provinceName', 'terrain', 'attackerName', 'attackerCommander', 'attackerTroops',
  'defenderName', 'defenderCommander', 'defenderTroops', 'victorName', 'victoryType', 'casualties',
] as const;
