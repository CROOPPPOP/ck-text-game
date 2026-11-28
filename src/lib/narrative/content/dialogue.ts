import { Fragment, Grammar } from '../engine';

/**
 * NPC 알현·대화 조각 (초안).
 *
 * 변수: name(인물 이름), role(역할), ruler(플레이어 이름), title(플레이어 칭호)
 * 태그: trait, opinion(hostile|cold|neutral|warm|devoted), register, intent, season
 *
 * 호감도 변동은 문장 속 단어가 아니라 호감도 구간(opinion)에서 정해집니다(composeDialogueResult의 sentiment).
 * 그래서 `line` 조각은 반드시 opinion 구간을 지정해야 하고, 한 조각의 구간들은 같은 태도(긍정/중립/부정)여야 합니다.
 * 문구 변주는 {~가|나|다} 표기를 씁니다(보기 안에는 변수를 쓰지 않습니다). 규칙은 tests/narrative.test.ts가 검사합니다.
 */

const POSITIVE = ['warm', 'devoted'];
const NEUTRAL = ['neutral'];
const NEGATIVE = ['cold', 'hostile'];

const scene: Fragment[] = [
  { id: 'dlg.scene.winter', when: { season: ['winter'] }, text: '겨울의 한기가 스며드는 알현실, 화로의 불이 낮게 타오르는 가운데 {name|이/가}({role}) 들어섰습니다.' },
  { id: 'dlg.scene.spring', when: { season: ['spring'] }, text: '열린 창으로 봄바람이 드나드는 알현실에서 {name|이/가}({role}) 고개를 숙였습니다.' },
  { id: 'dlg.scene.summer', when: { season: ['summer'] }, text: '한여름의 열기가 돌벽에 고여 있는 알현실에 {name|이/가}({role}) 모습을 드러냈습니다.' },
  { id: 'dlg.scene.autumn', when: { season: ['autumn'] }, text: '낙엽 냄새가 복도를 타고 들어오는 오후, {name|이/가}({role}) 알현을 청했습니다.' },
  { id: 'dlg.scene.candle', text: '알현실의 촛불이 조용히 흔들리는 가운데 {name|이/가}({role}) 앞으로 나섰습니다.' },
  { id: 'dlg.scene.door', text: '시종이 문을 열자 {name|이/가}({role}) 천천히 걸어 들어왔습니다.' },
  { id: 'dlg.scene.summoned', text: '군주의 부름을 받은 {name|이/가}({role}) 자리에 섰습니다.' },
  { id: 'dlg.scene.dusk', text: '해 질 녘의 긴 그림자가 바닥에 드리운 방에서 {name|이/가}({role}) 기다리고 있었습니다.' },
  { id: 'dlg.scene.quiet', text: '궁정의 소음이 잦아든 뒤, {name|이/가}({role}) 조용히 다가섰습니다.' },
  { id: 'dlg.scene.gallery', text: '회랑의 발소리가 멎고, {name|이/가}({role}) 군주 앞에 섰습니다.' },
  { id: 'dlg.scene.rain', text: '창밖에서 빗소리가 잦아드는 사이, {name|이/가}({role}) 젖은 망토를 털며 들어섰습니다.' },
  { id: 'dlg.scene.torch', text: '횃불이 긴 그림자를 늘어뜨린 복도를 지나 {name|이/가}({role}) 접견실에 닿았습니다.' },
  { id: 'dlg.scene.morning', text: '이른 아침 햇살이 {~채색 유리|높은 창}을 넘어오는 시각, {name|이/가}({role}) 문턱을 넘었습니다.' },
  { id: 'dlg.scene.banquet', text: '연회의 소란이 한 차례 지나간 뒤, {name|이/가}({role}) 조용히 군주 곁으로 다가왔습니다.' },
  { id: 'dlg.scene.garden', text: '회랑을 거닐던 군주 앞에 {name|이/가}({role}) 걸음을 멈추고 섰습니다.' },
  { id: 'dlg.scene.waiting', text: '{name|이/가}({role}) 한참을 기다린 끝에 마침내 알현을 허락받았습니다.' },
];

const reaction: Fragment[] = [
  { id: 'dlg.reaction.devoted', when: { opinion: ['devoted'] }, text: '{name|은/는} 두 손을 앞으로 모으고 깊이 고개를 숙였습니다.' },
  { id: 'dlg.reaction.devoted2', when: { opinion: ['devoted'] }, text: '{name|은/는} 군주를 보자마자 한쪽 무릎을 굽혔습니다.' },
  { id: 'dlg.reaction.warm', when: { opinion: ['warm'] }, text: '{name|은/는} 밝아진 얼굴로 한 걸음 다가섰습니다.' },
  { id: 'dlg.reaction.warm2', when: { opinion: ['warm'] }, text: '{name|은/는} 익숙한 듯 가볍게 목례하고 입을 열었습니다.' },
  { id: 'dlg.reaction.neutral', when: { opinion: ['neutral'] }, text: '{name|은/는} 표정을 감춘 채 예를 갖추었습니다.' },
  { id: 'dlg.reaction.neutral2', when: { opinion: ['neutral'] }, text: '{name|은/는} 할 말을 고르는 듯 잠시 숨을 가다듬었습니다.' },
  { id: 'dlg.reaction.cold', when: { opinion: ['cold'] }, text: '{name|은/는} 인사만 간신히 마친 채 시선을 돌렸습니다.' },
  { id: 'dlg.reaction.cold2', when: { opinion: ['cold'] }, text: '{name|은/는} 팔짱을 풀지 않고 짧게 고개만 끄덕였습니다.' },
  { id: 'dlg.reaction.hostile', when: { opinion: ['hostile'] }, text: '{name|은/는} 굳은 얼굴로 인사조차 짧게 끝냈습니다.' },
  { id: 'dlg.reaction.hostile2', when: { opinion: ['hostile'] }, text: '{name|은/는} 눈을 마주치지 않은 채 입술을 굳게 다물었습니다.' },
  { id: 'dlg.reaction.cleric', when: { register: ['cleric'] }, text: '{name|은/는} 성호를 긋고 조용히 입을 열었습니다.' },
  { id: 'dlg.reaction.merchant', when: { register: ['merchant'] }, text: '{name|은/는} 두 손을 맞잡고 먼저 정중히 목례했습니다.' },
  { id: 'dlg.reaction.martial', when: { register: ['martial'] }, text: '{name|은/는} 군례를 올리고 곧게 섰습니다.' },
  { id: 'dlg.reaction.scholar', when: { register: ['scholar'] }, text: '{name|은/는} 두루마리를 품에 안은 채 허리를 숙였습니다.' },
  { id: 'dlg.reaction.courtier', when: { register: ['courtier'] }, text: '{name|은/는} 궁정의 예법에 맞춰 능숙하게 무릎을 굽혔습니다.' },
  { id: 'dlg.reaction.devoted3', when: { opinion: ['devoted'] }, text: '{name|은/는} 군주를 올려다보며 {~숨을 고르고|가슴에 손을 얹고} 입을 열었습니다.' },
  { id: 'dlg.reaction.warm3', when: { opinion: ['warm'] }, text: '{name|은/는} 입가에 옅은 미소를 {~띠며|머금고} 인사를 건넸습니다.' },
  { id: 'dlg.reaction.neutral3', when: { opinion: ['neutral'] }, text: '{name|은/는} 정중하되 거리를 둔 태도로 {~목례했습니다|예를 올렸습니다}.' },
  { id: 'dlg.reaction.cold3', when: { opinion: ['cold'] }, text: '{name|은/는} 한 박자 늦게 고개를 숙이고 {~곧장|말없이} 시선을 내렸습니다.' },
  { id: 'dlg.reaction.hostile3', when: { opinion: ['hostile'] }, text: '{name|은/는} {~턱을 굳게 다문 채|주먹을 말아 쥔 채} 마지못해 예를 갖추었습니다.' },
  { id: 'dlg.reaction.cleric2', when: { register: ['cleric'] }, text: '{name|은/는} 두 손을 모으고 짧은 기도를 올린 뒤 말문을 열었습니다.' },
  { id: 'dlg.reaction.merchant2', when: { register: ['merchant'] }, text: '{name|은/는} 소매를 여미고 값이라도 매기듯 잠시 말을 고르더니 입을 열었습니다.' },
  { id: 'dlg.reaction.martial2', when: { register: ['martial'] }, text: '{name|은/는} 뒤꿈치를 맞붙이고 꼿꼿이 서서 {~보고하듯|명을 기다리듯} 입을 열었습니다.' },
  { id: 'dlg.reaction.scholar2', when: { register: ['scholar'] }, text: '{name|은/는} 안고 있던 서책을 조심스레 내려놓고 허리를 숙였습니다.' },
];

const line: Fragment[] = [
  // ── 호감도 구간별 기본 대사 ──
  { id: 'dlg.line.devoted.1', when: { opinion: ['devoted'] }, text: '“각하의 뜻이라면 소신은 어디든 따르겠습니다. 이 목숨까지도 기꺼이 바치겠습니다.”' },
  { id: 'dlg.line.devoted.2', when: { opinion: ['devoted'] }, text: '“하문해 주시니 감사할 따름입니다. 소신의 충성은 변함이 없습니다.”' },
  { id: 'dlg.line.warm.1', when: { opinion: ['warm'] }, text: '“분부 받들겠습니다. 각하의 뜻에 기꺼이 동의하며 성심을 다하겠습니다.”' },
  { id: 'dlg.line.warm.2', when: { opinion: ['warm'] }, text: '“각하의 신임에 감사드립니다. 맡기신 일은 소신이 책임지고 해내겠습니다.”' },
  { id: 'dlg.line.neutral.1', when: { opinion: NEUTRAL }, text: '“말씀은 잘 들었습니다. 사정을 헤아려 본 뒤 신중히 답을 드리겠습니다.”' },
  { id: 'dlg.line.neutral.2', when: { opinion: NEUTRAL }, text: '“쉽게 답할 일은 아닙니다만, 각하의 뜻은 분명히 새겨 두었습니다.”' },
  { id: 'dlg.line.neutral.3', when: { opinion: NEUTRAL }, text: '“소신의 소임 안에서 할 수 있는 일을 찾아보겠습니다. 시간을 주십시오.”' },
  { id: 'dlg.line.cold.1', when: { opinion: ['cold'] }, text: '“솔직히 말씀드리면 마음이 편치 않습니다. 이번 일은 거절하고 싶은 심정입니다.”' },
  { id: 'dlg.line.cold.2', when: { opinion: ['cold'] }, text: '“각하께서 소신을 어찌 보시는지 의구심이 들 때가 있습니다. 그래도 들은 바는 새겨 두겠습니다.”' },
  { id: 'dlg.line.hostile.1', when: { opinion: ['hostile'] }, text: '“그런 말씀을 하시다니 불쾌하기 짝이 없습니다. 소신은 따를 뜻이 없습니다.”' },
  { id: 'dlg.line.hostile.2', when: { opinion: ['hostile'] }, text: '“각하의 명이라 해도 거절하겠습니다. 더는 소신에게 기대하지 마십시오.”' },

  // ── 의도(intent)별 대사 ──
  { id: 'dlg.line.request.pos', when: { intent: ['request'], opinion: POSITIVE }, text: '“맡겨 주신다면 기꺼이 나서겠습니다. 필요한 사람과 물자만 내려 주십시오.”' },
  { id: 'dlg.line.request.neu', when: { intent: ['request'], opinion: NEUTRAL }, text: '“청하신 일은 비용과 시일을 따져 보아야 합니다. 며칠 말미를 주십시오.”' },
  { id: 'dlg.line.request.cold', when: { intent: ['request'], opinion: ['cold'] }, text: '“그 일을 청하시기 전에 먼저 해 주셨어야 할 일이 있습니다. 지금은 거절하겠습니다.”' },
  { id: 'dlg.line.request.hostile', when: { intent: ['request'], opinion: ['hostile'] }, text: '“청이라 하시나 사실은 명령이 아닙니까. 불쾌하여 응할 수 없습니다.”' },

  { id: 'dlg.line.threat.pos', when: { intent: ['threat'], opinion: POSITIVE }, text: '“엄히 다스리시려는 뜻에 동의합니다. 다만 충성스러운 이들까지 다치지 않도록 살펴 주십시오.”' },
  { id: 'dlg.line.threat.neu', when: { intent: ['threat'], opinion: NEUTRAL }, text: '“엄한 말씀이시군요. 그것이 각하의 뜻이라면 소신은 입을 다물고 지켜보겠습니다.”' },
  { id: 'dlg.line.threat.cold', when: { intent: ['threat'], opinion: ['cold'] }, text: '“겁을 주어 소신을 움직이려 하십니까. 그런 방식은 의구심만 키울 뿐입니다.”' },
  { id: 'dlg.line.threat.hostile', when: { intent: ['threat'], opinion: ['hostile'] }, text: '“소신을 위협하시는 겁니까. 이런 모욕은 오래 기억하겠습니다.”' },

  { id: 'dlg.line.gift.pos', when: { intent: ['gift'], opinion: POSITIVE }, text: '“이토록 귀한 하사품에 감사드립니다. 각하의 은혜에 충성으로 보답하겠습니다.”' },
  { id: 'dlg.line.gift.neu', when: { intent: ['gift'], opinion: NEUTRAL }, text: '“후한 선물을 받으니 마음이 가볍지만은 않습니다. 일단 받아 두겠습니다.”' },
  { id: 'dlg.line.gift.cold', when: { intent: ['gift'], opinion: ['cold'] }, text: '“선물로 마음을 사려 하십니까. 받기는 하겠으나 의구심까지 사라지지는 않습니다.”' },
  { id: 'dlg.line.gift.hostile', when: { intent: ['gift'], opinion: ['hostile'] }, text: '“그 선물은 거절하겠습니다. 재물로 소신을 살 수 있다 여기신다면 불쾌합니다.”' },

  { id: 'dlg.line.proposal.pos', when: { intent: ['proposal'], opinion: POSITIVE }, text: '“혼인의 말씀은 가문의 영광입니다. 기꺼이 동의하며 감사한 마음을 감출 수 없습니다.”' },
  { id: 'dlg.line.proposal.neu', when: { intent: ['proposal'], opinion: NEUTRAL }, text: '“혼사는 가문 어른들과 의논해야 할 일입니다. 서두르지 않으셨으면 합니다.”' },
  { id: 'dlg.line.proposal.cold', when: { intent: ['proposal'], opinion: ['cold'] }, text: '“혼사 이야기는 아직 이릅니다. 지금은 거절하는 편이 서로에게 낫겠습니다.”' },
  { id: 'dlg.line.proposal.hostile', when: { intent: ['proposal'], opinion: ['hostile'] }, text: '“그런 혼담을 꺼내시다니 불쾌합니다. 단호히 거절하겠습니다.”' },

  { id: 'dlg.line.inquiry.pos', when: { intent: ['inquiry'], opinion: POSITIVE }, text: '“하문하시니 아는 바를 숨김없이 아뢰겠습니다. 각하께 도움이 된다면 기쁨입니다.”' },
  { id: 'dlg.line.inquiry.neu', when: { intent: ['inquiry'], opinion: NEUTRAL }, text: '“아는 바를 말씀드리겠으나, 확인되지 않은 소문이 섞여 있음을 감안해 주십시오.”' },
  { id: 'dlg.line.inquiry.cold', when: { intent: ['inquiry'], opinion: ['cold'] }, text: '“무엇을 캐내려 하시는지 의구심이 듭니다. 필요한 만큼만 말씀드리겠습니다.”' },
  { id: 'dlg.line.inquiry.hostile', when: { intent: ['inquiry'], opinion: ['hostile'] }, text: '“그 질문에는 답하지 않겠습니다. 소신을 심문하듯 대하시니 불쾌합니다.”' },

  { id: 'dlg.line.praise.pos', when: { intent: ['praise'], opinion: POSITIVE }, text: '“과분한 칭찬에 감사드립니다. 각하께서 알아봐 주시니 기쁨이 큽니다.”' },
  { id: 'dlg.line.praise.neu', when: { intent: ['praise'], opinion: NEUTRAL }, text: '“칭찬은 고맙습니다만, 아직 이룬 것이 많지 않습니다.”' },
  { id: 'dlg.line.praise.cold', when: { intent: ['praise'], opinion: ['cold'] }, text: '“칭찬이 진심에서 나온 것이면 좋겠습니다만, 의구심이 앞섭니다.”' },
  { id: 'dlg.line.praise.hostile', when: { intent: ['praise'], opinion: ['hostile'] }, text: '“듣기 좋은 말로 달래려 하시는군요. 불쾌하니 거두어 주십시오.”' },

  // ── 특성(trait)별 대사 ──
  { id: 'dlg.line.ambitious.pos', when: { trait: ['ambitious'], opinion: POSITIVE }, text: '“각하 곁에서 더 큰 일을 이루는 것이 소신의 바람입니다. 기꺼이 앞장서겠습니다.”' },
  { id: 'dlg.line.ambitious.neu', when: { trait: ['ambitious'], opinion: NEUTRAL }, text: '“공을 세울 자리가 있다면 말씀해 주십시오. 그 대가가 마땅한지 먼저 따져 보겠습니다.”' },
  { id: 'dlg.line.ambitious.neg', when: { trait: ['ambitious'], opinion: NEGATIVE }, text: '“소신을 언제까지 이 자리에 묶어 두실 작정이십니까. 이런 대우라면 거절하는 편이 낫겠습니다.”' },

  { id: 'dlg.line.craven.pos', when: { trait: ['craven'], opinion: POSITIVE }, text: '“따르겠습니다. 다만 위험이 크다면 소신의 충성을 믿고 뒤를 든든히 받쳐 주십시오.”' },
  { id: 'dlg.line.craven.neu', when: { trait: ['craven'], opinion: NEUTRAL }, text: '“위험한 일은 아닌지 먼저 알고 싶습니다. 소신은 무모한 짓을 좋아하지 않습니다.”' },
  { id: 'dlg.line.craven.neg', when: { trait: ['craven'], opinion: NEGATIVE }, text: '“그런 위험한 일에 소신을 내세우시다니 의구심이 듭니다. 거절하고 싶습니다.”' },

  { id: 'dlg.line.pious.pos', when: { trait: ['pious'], opinion: POSITIVE }, text: '“정도를 걷는 일이라면 신께서도 굽어보실 것입니다. 기꺼이 따르며 각하께 감사드립니다.”' },
  { id: 'dlg.line.pious.neu', when: { trait: ['pious'], opinion: NEUTRAL }, text: '“기도로 뜻을 구한 뒤에 답하겠습니다. 신의 뜻에 어긋나서는 안 됩니다.”' },
  { id: 'dlg.line.pious.neg', when: { trait: ['pious'], opinion: NEGATIVE }, text: '“신께서 보시기에 부끄러운 일이라면 거절하겠습니다. 각하께서도 경계하시기 바랍니다.”' },

  { id: 'dlg.line.greedy.pos', when: { trait: ['greedy'], opinion: POSITIVE }, text: '“보상이 따른다면 충성을 다하겠습니다. 각하의 은혜에 감사드립니다.”' },
  { id: 'dlg.line.greedy.neu', when: { trait: ['greedy'], opinion: NEUTRAL }, text: '“수고에 합당한 몫이 있다면 이야기가 쉬워지겠지요. 조건을 들려주십시오.”' },
  { id: 'dlg.line.greedy.neg', when: { trait: ['greedy'], opinion: NEGATIVE }, text: '“대가 없이는 움직이지 않겠습니다. 빈말로 소신을 부리려 하신다면 거절합니다.”' },

  { id: 'dlg.line.proud.pos', when: { trait: ['proud'], opinion: POSITIVE }, text: '“소신의 이름을 걸고 책임지겠습니다. 각하께서 알아주시니 기꺼이 나서겠습니다.”' },
  { id: 'dlg.line.proud.neu', when: { trait: ['proud'], opinion: NEUTRAL }, text: '“소신에게도 체면이 있습니다. 예를 갖추어 청하신다면 생각해 보겠습니다.”' },
  { id: 'dlg.line.proud.neg', when: { trait: ['proud'], opinion: NEGATIVE }, text: '“소신을 아랫사람 부리듯 하시니 모욕으로 느껴집니다. 이 자리에서 거절하겠습니다.”' },

  { id: 'dlg.line.cunning.pos', when: { trait: ['cunning'], opinion: POSITIVE }, text: '“좋은 판을 짜 두셨군요. 소신이 뒤에서 기꺼이 거들겠습니다.”' },
  { id: 'dlg.line.cunning.neu', when: { trait: ['cunning'], opinion: NEUTRAL }, text: '“판이 어디까지 짜여 있는지 먼저 알고 싶습니다. 패를 보고 나서 움직이겠습니다.”' },
  { id: 'dlg.line.cunning.neg', when: { trait: ['cunning'], opinion: NEGATIVE }, text: '“소신을 말로 이용하려 하신다는 의구심이 듭니다. 쉽게 넘어가지는 않겠습니다.”' },

  { id: 'dlg.line.honest.pos', when: { trait: ['honest'], opinion: POSITIVE }, text: '“숨김없이 말씀드리면 이 일에 기꺼이 동의합니다. 정도를 지키신다면 충성을 다하겠습니다.”' },
  { id: 'dlg.line.honest.neu', when: { trait: ['honest'], opinion: NEUTRAL }, text: '“소신은 거짓을 말하지 못합니다. 이 일이 떳떳한지부터 따져 보겠습니다.”' },
  { id: 'dlg.line.honest.neg', when: { trait: ['honest'], opinion: NEGATIVE }, text: '“떳떳하지 못한 일에는 소신을 쓰지 마십시오. 단호히 거절하겠습니다.”' },

  { id: 'dlg.line.cruel.pos', when: { trait: ['cruel'], opinion: POSITIVE }, text: '“약한 자에게 베푸는 자비는 사치입니다. 각하의 뜻에 기꺼이 동의합니다.”' },
  { id: 'dlg.line.cruel.neu', when: { trait: ['cruel'], opinion: NEUTRAL }, text: '“피를 보아야 한다면 소신은 망설이지 않습니다. 다만 꼭 필요한 일인지는 묻고 싶습니다.”' },
  { id: 'dlg.line.cruel.neg', when: { trait: ['cruel'], opinion: NEGATIVE }, text: '“달래려 하신들 소용없습니다. 그 말씀에는 불쾌함만 남습니다. 거절하겠습니다.”' },

  { id: 'dlg.line.kind.pos', when: { trait: ['kind'], opinion: POSITIVE }, text: '“백성이 상하지 않는다면 기꺼이 돕겠습니다. 각하께 감사드립니다.”' },
  { id: 'dlg.line.kind.neu', when: { trait: ['kind'], opinion: NEUTRAL }, text: '“누군가 해를 입는 일은 아닌지 먼저 살펴보겠습니다.”' },
  { id: 'dlg.line.kind.neg', when: { trait: ['kind'], opinion: NEGATIVE }, text: '“약한 이들이 다칠 일이라면 거절하겠습니다. 이번만큼은 의구심을 거둘 수 없습니다.”' },

  { id: 'dlg.line.brave.pos', when: { trait: ['brave'], opinion: POSITIVE }, text: '“싸울 일이 있다면 소신이 먼저 나서겠습니다. 기꺼이 선봉에 서겠습니다.”' },
  { id: 'dlg.line.brave.neu', when: { trait: ['brave'], opinion: NEUTRAL }, text: '“위험은 두렵지 않습니다. 다만 헛되이 죽을 자리는 아니기를 바랍니다.”' },
  { id: 'dlg.line.brave.neg', when: { trait: ['brave'], opinion: NEGATIVE }, text: '“소신을 방패막이로 쓰려 하십니까. 모욕으로 들립니다. 거절하겠습니다.”' },
  { id: 'dlg.line.devoted.3', when: { opinion: ['devoted'] }, text: '“각하께서 부르신다면 한밤중이라도 달려오겠습니다. 소신의 충성은 시험할 필요조차 없습니다.”' },
  { id: 'dlg.line.devoted.4', when: { opinion: ['devoted'] }, text: '“이 자리에 서게 해 주신 은혜에 감사드립니다. 각하의 뜻이 곧 소신의 뜻입니다.”' },
  { id: 'dlg.line.warm.3', when: { opinion: ['warm'] }, text: '“말씀하신 바에 동의합니다. 소신이 할 수 있는 일이라면 기꺼이 하겠습니다.”' },
  { id: 'dlg.line.warm.4', when: { opinion: ['warm'] }, text: '“각하의 판단을 존중합니다. 필요하시면 언제든 다시 불러 주십시오.”' },
  { id: 'dlg.line.neutral.4', when: { opinion: NEUTRAL }, text: '“사안이 가볍지 않으니 한 번 더 살펴보고 말씀드리겠습니다.”' },
  { id: 'dlg.line.neutral.5', when: { opinion: NEUTRAL }, text: '“지금 단정해 말씀드리기는 어렵습니다. 몇 가지를 확인해야겠습니다.”' },
  { id: 'dlg.line.cold.3', when: { opinion: ['cold'] }, text: '“그 일에 소신을 쓰시려거든 쌓인 불만부터 들어 주셔야 합니다. 지금은 거절하겠습니다.”' },
  { id: 'dlg.line.cold.4', when: { opinion: ['cold'] }, text: '“말씀이 달콤할수록 의구심도 커집니다. 한동안 지켜보겠습니다.”' },
  { id: 'dlg.line.hostile.3', when: { opinion: ['hostile'] }, text: '“더 들을 가치가 없는 말씀입니다. 불쾌하니 이 자리를 물러가겠습니다.”' },
  { id: 'dlg.line.hostile.4', when: { opinion: ['hostile'] }, text: '“소신을 이렇게 대하시고도 순종을 바라십니까. 모욕은 잊지 않겠습니다.”' },
  { id: 'dlg.line.advice.pos', when: { intent: ['advice'], opinion: POSITIVE }, text: '“감히 한 말씀 올리자면, 서두르지 마시고 먼저 민심을 살피십시오. 하문해 주시니 기쁩니다.”' },
  { id: 'dlg.line.advice.neu', when: { intent: ['advice'], opinion: NEUTRAL }, text: '“길은 두 가지입니다. 각각의 이로움과 해로움을 따져 본 뒤 말씀드리겠습니다.”' },
  { id: 'dlg.line.advice.cold', when: { intent: ['advice'], opinion: ['cold'] }, text: '“의견을 구하시면서도 정작 따르신 적은 드물지 않았습니까. 말씀드려도 소용없을 듯합니다.”' },
  { id: 'dlg.line.advice.hostile', when: { intent: ['advice'], opinion: ['hostile'] }, text: '“조언을 구하시는 것이 아니라 책임을 나누려는 것으로 들립니다. 불쾌하니 응하지 않겠습니다.”' },
  { id: 'dlg.line.greeting.pos', when: { intent: ['greeting'], opinion: POSITIVE }, text: '“문안해 주시니 기쁩니다. 오늘도 평안하시기를 빕니다.”' },
  { id: 'dlg.line.greeting.neu', when: { intent: ['greeting'], opinion: NEUTRAL }, text: '“각하도 무탈하신지요. 소신은 맡은 일을 하며 지내고 있습니다.”' },
  { id: 'dlg.line.greeting.cold', when: { intent: ['greeting'], opinion: ['cold'] }, text: '“안부를 물으실 만큼 한가하신 줄은 몰랐습니다. 소신은 그럭저럭 지냅니다.”' },
  { id: 'dlg.line.greeting.hostile', when: { intent: ['greeting'], opinion: ['hostile'] }, text: '“인사치레라면 사양하겠습니다. 용건만 말씀하십시오.”' },
  { id: 'dlg.line.secret.pos', when: { intent: ['secret'], opinion: POSITIVE }, text: '“은밀한 말씀을 소신에게 맡겨 주시니 감사합니다. 이 일은 무덤까지 가져가겠습니다.”' },
  { id: 'dlg.line.secret.neu', when: { intent: ['secret'], opinion: NEUTRAL }, text: '“비밀은 아는 사람이 적을수록 좋지요. 누구에게 어디까지 알릴지 먼저 정해 주십시오.”' },
  { id: 'dlg.line.secret.cold', when: { intent: ['secret'], opinion: ['cold'] }, text: '“그런 이야기를 소신에게 하시다니 의구심이 듭니다. 듣고 나서도 입을 다물지는 장담하지 못합니다.”' },
  { id: 'dlg.line.secret.hostile', when: { intent: ['secret'], opinion: ['hostile'] }, text: '“소신을 공범으로 끌어들이려 하십니까. 불쾌합니다. 듣지 않은 것으로 하겠습니다.”' },
  { id: 'dlg.line.request.pos2', when: { intent: ['request'], opinion: POSITIVE }, text: '“분부대로 하겠습니다. 일이 끝나는 대로 소신이 직접 보고드리겠습니다.”' },
  { id: 'dlg.line.request.neu2', when: { intent: ['request'], opinion: NEUTRAL }, text: '“맡을 수는 있습니다만 인원과 기한을 분명히 해 주셔야 합니다.”' },
  { id: 'dlg.line.request.cold2', when: { intent: ['request'], opinion: ['cold'] }, text: '“청이 늘 소신에게만 돌아오는군요. 이번에는 다른 사람을 찾아보시지요. 거절하겠습니다.”' },
  { id: 'dlg.line.threat.pos2', when: { intent: ['threat'], opinion: POSITIVE }, text: '“각하의 엄한 뜻을 받들겠습니다. 소신은 충성을 다해 그 명을 따르겠습니다.”' },
  { id: 'dlg.line.gift.pos2', when: { intent: ['gift'], opinion: POSITIVE }, text: '“과분한 선물입니다. 각하의 마음에 감사드리며 기꺼이 받겠습니다.”' },
  { id: 'dlg.line.gift.neu2', when: { intent: ['gift'], opinion: NEUTRAL }, text: '“선물은 고맙습니다. 다만 그 값만큼 무엇을 바라시는지는 아직 모르겠습니다.”' },
  { id: 'dlg.line.proposal.pos2', when: { intent: ['proposal'], opinion: POSITIVE }, text: '“청혼의 뜻을 받들겠습니다. 두 가문이 하나가 된다면 소신은 기쁩니다.”' },
  { id: 'dlg.line.inquiry.pos2', when: { intent: ['inquiry'], opinion: POSITIVE }, text: '“소신을 믿고 물으시니 감사합니다. 아는 바를 모두 말씀드리겠습니다.”' },
  { id: 'dlg.line.ambitious.pos2', when: { trait: ['ambitious'], opinion: POSITIVE }, text: '“이 일이 소신의 앞길을 열어 준다면 기꺼이 하겠습니다. 각하와 함께 높이 오르고 싶습니다.”' },
  { id: 'dlg.line.pious.neu2', when: { trait: ['pious'], opinion: NEUTRAL }, text: '“성인의 날과 금식 절기만 피한다면 문제없을 것입니다. 날짜를 정해 주십시오.”' },
  { id: 'dlg.line.proud.pos2', when: { trait: ['proud'], opinion: POSITIVE }, text: '“가문의 이름에 걸맞은 일이군요. 기꺼이 맡겠으며 결코 부끄럽게 하지 않겠습니다.”' },
  { id: 'dlg.line.cunning.neg2', when: { trait: ['cunning'], opinion: NEGATIVE }, text: '“말씀 뒤에 숨은 뜻을 소신이 모를 줄 아십니까. 의구심이 풀리기 전에는 움직이지 않겠습니다.”' },
  { id: 'dlg.line.brave.pos2', when: { trait: ['brave'], opinion: POSITIVE }, text: '“위험이 크다니 오히려 반갑습니다. 앞장서는 일이라면 기꺼이 맡겠습니다.”' },
  { id: 'dlg.line.kind.pos2', when: { trait: ['kind'], opinion: POSITIVE }, text: '“굶주린 이들을 돕는 일이라면 언제든 기꺼이 나서겠습니다. 감사합니다.”' },
];

const aside: Fragment[] = [
  { id: 'dlg.aside.craven', when: { trait: ['craven'] }, text: '{name|은/는} 말하는 내내 문 쪽을 흘끗거렸습니다.' },
  { id: 'dlg.aside.ambitious', when: { trait: ['ambitious'] }, text: '{name}의 눈빛에 계산하는 기색이 스쳐 지나갔습니다.' },
  { id: 'dlg.aside.proud', when: { trait: ['proud'] }, text: '{name|은/는} 턱을 살짝 치켜든 채 말을 이었습니다.' },
  { id: 'dlg.aside.pious', when: { trait: ['pious'] }, text: '{name|은/는} 말끝마다 손을 가슴께로 가져갔습니다.' },
  { id: 'dlg.aside.greedy', when: { trait: ['greedy'] }, text: '{name|은/는} 소매 속에서 손가락으로 무언가를 헤아리는 듯했습니다.' },
  { id: 'dlg.aside.cunning', when: { trait: ['cunning'] }, text: '{name}의 입가에 뜻을 알 수 없는 미소가 걸렸다 사라졌습니다.' },
  { id: 'dlg.aside.brave', when: { trait: ['brave'] }, text: '{name|은/는} 허리의 검자루에 손을 얹은 채 가슴을 폈습니다.' },
  { id: 'dlg.aside.honest', when: { trait: ['honest'] }, text: '{name|은/는} 군주의 눈을 똑바로 바라보며 말했습니다.' },
  { id: 'dlg.aside.martial', when: { register: ['martial'] }, text: '갑옷의 이음매가 낮게 삐걱이는 소리가 났습니다.' },
  { id: 'dlg.aside.cleric', when: { register: ['cleric'] }, text: '묵주 알이 손가락 사이에서 조용히 굴렀습니다.' },
  { id: 'dlg.aside.merchant', when: { register: ['merchant'] }, text: '{name|은/는} 장부를 덮고 숨을 골랐습니다.' },
  { id: 'dlg.aside.scholar', when: { register: ['scholar'] }, text: '{name|은/는} 양피지 모서리를 만지작거렸습니다.' },
  { id: 'dlg.aside.fire', text: '벽난로의 불꽃이 잠시 크게 일렁였습니다.' },
  { id: 'dlg.aside.hooves', text: '창밖에서 말발굽 소리가 멀어져 갔습니다.' },
  { id: 'dlg.aside.pen', text: '구석의 서기가 깃펜을 멈추었다가 다시 움직였습니다.' },
  { id: 'dlg.aside.cough', text: '{name|은/는} {~헛기침을 하고|목청을 가다듬고} 말을 이었습니다.' },
  { id: 'dlg.aside.steps', text: '문밖에서 시종들의 발소리가 {~스쳐 지나갔습니다|잠시 멈췄다가 멀어졌습니다}.' },
  { id: 'dlg.aside.wax', text: '촛농이 {~한 방울|느리게} 흘러내렸습니다.' },
  { id: 'dlg.aside.banner', text: '창가의 깃발이 바람에 {~크게|느릿하게} 펄럭였습니다.' },
  { id: 'dlg.aside.bell', text: '멀리서 성당의 종이 {~한 번|두 번} 울렸습니다.' },
  { id: 'dlg.aside.craven2', when: { trait: ['craven'] }, text: '{name|은/는} 손바닥의 땀을 소매에 닦았습니다.' },
  { id: 'dlg.aside.proud2', when: { trait: ['proud'] }, text: '{name|은/는} 어깨를 펴고 방 안을 천천히 둘러보았습니다.' },
  { id: 'dlg.aside.kind', when: { trait: ['kind'] }, text: '{name}의 목소리에 {~온기가|부드러움이} 배어 있었습니다.' },
  { id: 'dlg.aside.cruel', when: { trait: ['cruel'] }, text: '{name}의 눈이 {~차갑게|무심하게} 빛났습니다.' },
];

const closing: Fragment[] = [
  { id: 'dlg.closing.record', text: '두 사람 사이에 오간 말은 궁정 서기의 일지에 짧게 적혔습니다.' },
  { id: 'dlg.closing.silence', text: '대화가 끝나자 알현실에 잠시 정적이 내려앉았습니다.' },
  { id: 'dlg.closing.bow', text: '{name|은/는} 다시 한 번 허리를 숙이고 물러났습니다.' },
  { id: 'dlg.closing.candle', text: '촛불이 한 번 더 흔들렸고, 시종이 조용히 문을 열었습니다.' },
  { id: 'dlg.closing.thought', text: '{name}의 뒷모습이 문 너머로 사라질 때까지 {title|은/는} 말이 없었습니다.' },
  { id: 'dlg.closing.winter', when: { season: ['winter'] }, text: '문틈으로 스며든 찬 바람에 촛불이 낮게 기울었습니다.' },
  { id: 'dlg.closing.summer', when: { season: ['summer'] }, text: '창밖의 매미 소리가 말없는 방 안을 가득 채웠습니다.' },
  { id: 'dlg.closing.autumn', when: { season: ['autumn'] }, text: '마른 낙엽이 창턱에 부딪혀 건조한 소리를 냈습니다.' },
  { id: 'dlg.closing.spring', when: { season: ['spring'] }, text: '창밖에서 들려오는 새소리가 방 안의 긴장을 조금 풀어 주었습니다.' },
  { id: 'dlg.closing.leave', text: '{name|은/는} 마지막 인사를 남기고 {~조용히|서둘러} 자리를 떴습니다.' },
  { id: 'dlg.closing.echo', text: '문이 닫히자 알현실에는 {~촛불 타는 소리만|발소리의 여운만} 남았습니다.' },
  { id: 'dlg.closing.memo', text: '서기가 {name}의 이름 옆에 짧은 메모를 덧붙였습니다.' },
  { id: 'dlg.closing.ponder', text: '{title|은/는} 한동안 {name}의 말을 곱씹었습니다.' },
  { id: 'dlg.closing.pause', text: '이야기를 마친 두 사람 사이에 {~긴 침묵이|짧은 침묵이} 흘렀습니다.' },
  { id: 'dlg.closing.gift', when: { intent: ['gift'] }, text: '하사품은 시종이 받아 별실로 옮겼습니다.' },
  { id: 'dlg.closing.threat', when: { intent: ['threat'] }, text: '방 안에는 팽팽한 공기가 오래 남았습니다.' },
  { id: 'dlg.closing.proposal', when: { intent: ['proposal'] }, text: '혼담이 오갔다는 소문은 곧 궁정에 퍼질 것입니다.' },
  { id: 'dlg.closing.secret', when: { intent: ['secret'] }, text: '서기는 아무것도 듣지 못한 듯 깃펜을 내려놓았습니다.' },
];

export const DIALOGUE_GRAMMAR: Grammar = {
  id: 'dialogue',
  slots: { scene, reaction, line, aside, closing },
  recipes: [
    { steps: [{ slot: 'scene' }, { slot: 'reaction' }, { slot: 'line' }, { slot: 'closing', chance: 0.7 }] },
    { steps: [{ slot: 'scene' }, { slot: 'line' }, { slot: 'aside', chance: 0.7 }, { slot: 'closing', chance: 0.5 }] },
    { steps: [{ slot: 'reaction' }, { slot: 'line' }, { slot: 'aside' }] },
    { steps: [{ slot: 'scene' }, { slot: 'aside', chance: 0.6 }, { slot: 'reaction' }, { slot: 'line' }, { slot: 'closing' }] },
  ],
};

export const DIALOGUE_VARS = ['name', 'role', 'ruler', 'title'] as const;
export const DIALOGUE_POSITIVE_OPINIONS = POSITIVE;
export const DIALOGUE_NEGATIVE_OPINIONS = NEGATIVE;
