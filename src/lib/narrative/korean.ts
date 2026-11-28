/**
 * 한국어 조사 보정과 템플릿 치환.
 *
 * 템플릿 문법:
 *   {name}        변수 값을 그대로 넣습니다.
 *   {name|이/가}  변수 값 뒤에, 마지막 글자의 받침에 맞는 조사를 붙입니다.
 *   {~가|나|다}   보기 중 하나를 난수로 고릅니다(문구 변주). 보기 안에는 변수를 쓰지 않습니다.
 *
 * 지원하는 조사 쌍: 이/가, 은/는, 을/를, 과/와, 으로/로
 */

type Batchim = 'none' | 'rieul' | 'other';

// 숫자를 한글로 읽었을 때의 받침: 영 일 이 삼 사 오 육 칠 팔 구
const DIGIT_BATCHIM: Batchim[] = ['other', 'rieul', 'none', 'other', 'none', 'none', 'other', 'rieul', 'rieul', 'none'];

const HANGUL_BASE = 0xac00;
const HANGUL_END = 0xd7a3;
const RIEUL_JONG = 8;

/** 끝의 괄호 주석(예: "윌리엄 (William)")과 문장부호를 떼어 냅니다. */
function stripTrailing(text: string): string {
  let current = text.trim();
  let previous: string;
  do {
    previous = current;
    current = current
      .replace(/\s*[(（[][^)）\]]*[)）\]]\s*$/, '')
      .replace(/[\s'"“”‘’「」『』.,!?…~·-]+$/, '');
  } while (current !== previous);
  return current;
}

export function lastBatchim(text: string): Batchim {
  const core = stripTrailing(text);
  if (!core) return 'none';
  const ch = core[core.length - 1];
  const code = ch.charCodeAt(0);

  if (code >= HANGUL_BASE && code <= HANGUL_END) {
    const jong = (code - HANGUL_BASE) % 28;
    if (jong === 0) return 'none';
    return jong === RIEUL_JONG ? 'rieul' : 'other';
  }
  if (ch >= '0' && ch <= '9') return DIGIT_BATCHIM[Number(ch)];
  if (/[lL]/.test(ch)) return 'rieul';
  if (/[mMnN]/.test(ch)) return 'other';
  return 'none';
}

const JOSA_PAIRS = new Set(['이/가', '은/는', '을/를', '과/와', '으로/로']);

/** 단어 뒤에 붙일 조사를 고릅니다. 알 수 없는 쌍이면 빈 문자열을 돌려줍니다. */
export function josa(word: string, pair: string): string {
  if (!JOSA_PAIRS.has(pair)) return '';
  const [withBatchim, withoutBatchim] = pair.split('/');
  const batchim = lastBatchim(word);
  if (pair === '으로/로') {
    return batchim === 'other' ? withBatchim : withoutBatchim;
  }
  return batchim === 'none' ? withoutBatchim : withBatchim;
}

export type TemplateVars = Record<string, string | number | undefined | null>;

const PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9_]*)(?:\|([^}]+))?\}/g;

/** 템플릿에 쓰인 변수 이름 목록 (중복 제거). 콘텐츠 검증용입니다. */
export function extractVars(template: string): string[] {
  const names = new Set<string>();
  for (const match of template.matchAll(PLACEHOLDER)) names.add(match[1]);
  return [...names];
}

const SPIN = /\{~([^{}]+)\}/g;

/** 문구 변주 표기 {~가|나|다}의 보기 목록. 콘텐츠 검증용입니다. */
export function extractSpins(template: string): string[][] {
  return [...template.matchAll(SPIN)].map(match => match[1].split('|'));
}

/**
 * 변수를 치환합니다. 값이 없는 변수는 빈 문자열이 되고 조사도 붙지 않습니다.
 * `rng`를 주면 {~a|b} 보기 중 하나를 고르고, 주지 않으면 첫 번째 보기를 씁니다.
 */
export function fillTemplate(template: string, vars: TemplateVars, rng?: () => number): string {
  const spun = template.replace(SPIN, (_, options: string) => {
    const choices = options.split('|');
    return choices[rng ? Math.floor(rng() * choices.length) : 0];
  });
  return spun.replace(PLACEHOLDER, (_, name: string, pair?: string) => {
    const raw = vars[name];
    const value = raw === undefined || raw === null ? '' : String(raw);
    if (!value) return '';
    return pair ? value + josa(value, pair) : value;
  });
}
