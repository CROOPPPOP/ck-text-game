import { Fragment, Grammar } from '../engine';

/**
 * 외교 서한 조각 (초안).
 *
 * 변수: sender, senderRealm, recipient, recipientRealm, actionName, actionDesc, casusBelli
 * 태그: tone(war|amity|peace|neutral), casus(yes|no)
 */

const seal: Fragment[] = [
  { id: 'ltr.seal.red', text: '붉은 밀랍 인장으로 봉인된 공식 서한이 {recipientRealm}의 궁정에 당도했습니다.' },
  { id: 'ltr.seal.courier', text: '전령이 먼지 묻은 외투를 털며 {recipientRealm}의 알현실에 서한을 바쳤습니다.' },
  { id: 'ltr.seal.night', text: '밤새 달려온 전령이 {recipient}에게 {senderRealm}의 서신을 전했습니다.' },
  { id: 'ltr.seal.crest', text: '{senderRealm}의 문장이 선명히 찍힌 양피지 두루마리가 {recipientRealm}의 궁정 문을 넘었습니다.' },
  { id: 'ltr.seal.war', when: { tone: ['war'] }, text: '검은 끈으로 묶인 서한이 {recipientRealm}의 성문 앞에서 조용히 인도되었습니다.' },
  { id: 'ltr.seal.amity', when: { tone: ['amity', 'peace'] }, text: '흰 리본으로 맨 서한이 {recipientRealm}의 궁정에 정중히 전달되었습니다.' },
];

const header: Fragment[] = [
  { id: 'ltr.header.sender', text: '발신인: {sender} ({senderRealm})' },
  { id: 'ltr.header.signed', text: '서한의 서명: {sender}, {senderRealm}의 주인' },
];

const salutation: Fragment[] = [
  { id: 'ltr.salute.war.1', when: { tone: ['war'] }, text: '“{recipient}에게 고한다. 말로 풀 수 있는 때는 지났다.”' },
  { id: 'ltr.salute.war.2', when: { tone: ['war'] }, text: '“{recipientRealm}의 주인에게 알린다. 본인은 더 이상 침묵하지 않겠다.”' },
  { id: 'ltr.salute.amity.1', when: { tone: ['amity'] }, text: '“{recipient}에게 평안을 기원하며 이 글월을 올린다.”' },
  { id: 'ltr.salute.amity.2', when: { tone: ['amity'] }, text: '“{recipientRealm}의 이웃으로서 {recipient}에게 안부를 전한다.”' },
  { id: 'ltr.salute.peace.1', when: { tone: ['peace'] }, text: '“{recipient}에게. 피로 얼룩진 날들을 끝낼 길을 찾고자 이 글을 쓴다.”' },
  { id: 'ltr.salute.peace.2', when: { tone: ['peace'] }, text: '“{recipient}에게 전한다. 칼을 거두고 말로 매듭짓자는 청이다.”' },
  { id: 'ltr.salute.neutral.1', when: { tone: ['neutral'] }, text: '“{recipient}에게 삼가 이 서한을 올린다.”' },
  { id: 'ltr.salute.neutral.2', when: { tone: ['neutral'] }, text: '“{recipientRealm}의 {recipient}에게 {senderRealm}의 이름으로 글을 보낸다.”' },
];

const body: Fragment[] = [
  { id: 'ltr.body.war.1', when: { tone: ['war'] }, text: '“서한의 용건은 다음과 같다. {actionName}. {actionDesc}. 이는 더 이상 협상의 대상이 아니다.”' },
  { id: 'ltr.body.war.2', when: { tone: ['war'] }, text: '“본인은 {senderRealm}의 이름으로 {actionName}의 뜻을 통고한다. {actionDesc}.”' },
  { id: 'ltr.body.amity.1', when: { tone: ['amity'] }, text: '“본인은 {senderRealm}의 이름으로 {actionName}의 뜻을 전한다. {actionDesc}. 양측 모두에 이로운 길이라 믿는다.”' },
  { id: 'ltr.body.amity.2', when: { tone: ['amity'] }, text: '“서한의 용건은 다음과 같다. {actionName}. {actionDesc}. 귀하의 현명한 답을 기다리겠다.”' },
  { id: 'ltr.body.peace.1', when: { tone: ['peace'] }, text: '“{actionName}. {actionDesc}. 더 이상 병사들의 피로 땅을 적시지 말자.”' },
  { id: 'ltr.body.peace.2', when: { tone: ['peace'] }, text: '“서한의 용건은 다음과 같다. {actionName}. {actionDesc}. 오래 끌수록 양측의 손실만 커질 뿐이다.”' },
  { id: 'ltr.body.neutral.1', when: { tone: ['neutral'] }, text: '“서한의 용건은 다음과 같다. {actionName}. {actionDesc}.”' },
  { id: 'ltr.body.neutral.2', when: { tone: ['neutral'] }, text: '“{actionName}의 건으로 글을 올린다. {actionDesc}.”' },
];

const casus: Fragment[] = [
  { id: 'ltr.casus.war.1', when: { casus: ['yes'], tone: ['war'] }, text: '“본인의 주장은 {casusBelli}에 기반한 것이며, 이는 누구도 부인할 수 없는 정당한 권리이다.”' },
  { id: 'ltr.casus.war.2', when: { casus: ['yes'], tone: ['war'] }, text: '“명분은 분명하다. {casusBelli}. 이를 외면하는 자는 스스로 불의를 택하는 것이다.”' },
  { id: 'ltr.casus.other', when: { casus: ['yes'] }, text: '“참고로 밝히니, 본인의 입장은 {casusBelli}에 근거한다.”' },
];

const closing: Fragment[] = [
  { id: 'ltr.close.war.1', when: { tone: ['war'] }, text: '“하늘이 이 다툼의 시비를 가려 주기를 바란다. — {sender}”' },
  { id: 'ltr.close.war.2', when: { tone: ['war'] }, text: '“답은 사흘 안에 듣겠다. 늦는 답은 칼이 대신할 것이다. — {sender}”' },
  { id: 'ltr.close.amity.1', when: { tone: ['amity'] }, text: '“귀하의 건강과 영지의 풍요를 빌며. — {sender}”' },
  { id: 'ltr.close.amity.2', when: { tone: ['amity'] }, text: '“좋은 소식을 기다리겠다. — {sender}”' },
  { id: 'ltr.close.peace', when: { tone: ['peace'] }, text: '“피 흘리지 않는 아침이 오기를 바라며. — {sender}”' },
  { id: 'ltr.close.neutral.1', when: { tone: ['neutral'] }, text: '“삼가 회신을 청하며. — {sender}”' },
  { id: 'ltr.close.neutral.2', when: { tone: ['neutral'] }, text: '“신중한 검토를 바란다. — {sender}”' },
];

const reaction: Fragment[] = [
  { id: 'ltr.react.war.1', when: { tone: ['war'] }, text: '전령이 서한을 낭독하자 궁정 귀족들의 웅성거림이 전당을 가득 메웠습니다.' },
  { id: 'ltr.react.war.2', when: { tone: ['war'] }, text: '낭독이 끝나자 누군가 검 손잡이를 움켜쥐는 소리가 들렸고, 알현실이 싸늘하게 식었습니다.' },
  { id: 'ltr.react.war.3', when: { tone: ['war'] }, text: '서한을 받아 든 {recipient}의 손끝이 한동안 움직이지 않았습니다.' },
  { id: 'ltr.react.amity.1', when: { tone: ['amity'] }, text: '서한이 낭독되자 궁정에는 안도 섞인 속삭임이 퍼졌습니다.' },
  { id: 'ltr.react.amity.2', when: { tone: ['amity'] }, text: '시종장이 서한을 조심스레 접어 {recipient}에게 건넸습니다.' },
  { id: 'ltr.react.peace.1', when: { tone: ['peace'] }, text: '낭독이 끝나자 오랜 전쟁에 지친 신하들 사이에서 낮은 한숨이 새어 나왔습니다.' },
  { id: 'ltr.react.peace.2', when: { tone: ['peace'] }, text: '{recipient|은/는} 오랫동안 서한을 내려다보다가 서기를 불렀습니다.' },
  { id: 'ltr.react.neutral', when: { tone: ['neutral'] }, text: '서한은 서기의 손을 거쳐 조용히 기록되었습니다.' },
];

export const LETTER_GRAMMAR: Grammar = {
  id: 'letter',
  slots: { seal, header, salutation, body, casus, closing, reaction },
  recipes: [
    {
      steps: [
        { slot: 'seal' }, { slot: 'header' }, { slot: 'salutation' }, { slot: 'body' },
        { slot: 'casus' }, { slot: 'closing' }, { slot: 'reaction' },
      ],
    },
    {
      steps: [
        { slot: 'seal' }, { slot: 'header' }, { slot: 'body' },
        { slot: 'casus' }, { slot: 'closing' }, { slot: 'reaction', chance: 0.6 },
      ],
    },
  ],
};

export const LETTER_VARS = ['sender', 'senderRealm', 'recipient', 'recipientRealm', 'actionName', 'actionDesc', 'casusBelli'] as const;
