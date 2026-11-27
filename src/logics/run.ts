import { SIGN_MAP, ELEMENT_OF, Elem } from '../data/signs';
import { combosAvailable, ComboDef } from '../data/combos';

export type NodeKind = 'battle' | 'door' | 'npc' | 'chest' | 'rescue' | 'encounter';

/** 局内成长加成（打完怪后三选一） */
export type BoonKind = 'heal' | 'attack' | 'elemAtk' | 'elemResist' | 'defense' | 'maxHp';

export interface RunBoons {
  atk: number; // 所有卡牌伤害 +
  elemAtk: number; // 克制倍率额外 +
  elemResist: number; // 被克倍率减免 +
  def: number; // 敌方伤害 -
  maxHp: number; // 生命上限 +
}

export const EMPTY_BOONS: RunBoons = { atk: 0, elemAtk: 0, elemResist: 0, def: 0, maxHp: 0 };

export const BOON_DEFS: { kind: BoonKind; label: { zh: string; en: string }; icon: string }[] = [
  { kind: 'heal', label: { zh: '回复 12 生命', en: 'Restore 12 HP' }, icon: '💖' },
  { kind: 'attack', label: { zh: '攻击力 +4（所有卡牌）', en: '+4 Attack (all cards)' }, icon: '⚔️' },
  { kind: 'elemAtk', label: { zh: '克制伤害加成（倍率 +0.25）', en: 'Elemental edge (multiplier +0.25)' }, icon: '⚡' },
  { kind: 'elemResist', label: { zh: '被克制伤害减免（倍率 +0.25）', en: 'Elemental ward (weakness +0.25)' }, icon: '🛡️' },
  { kind: 'defense', label: { zh: '防御上升（敌方伤害 -3）', en: 'Defense up (enemy dmg -3)' }, icon: '🏰' },
  { kind: 'maxHp', label: { zh: '生命上限 +10 并回复 10', en: '+10 Max HP, heal 10' }, icon: '🧡' },
];

export function rollBoonChoices() {
  // 不重复三选一
  return BOON_DEFS.sort(() => Math.random() - 0.5).slice(0, 3);
}

/** 奇遇类型 */
export type EncounterKind = 'healVillager' | 'talkVillager';

export interface RunNode {
  kind: NodeKind;
  /** 需要依次结印的词汇（保证全部来自本局卡组，确保可通关） */
  requires: string[];
  /** 组合技挑战（两个词均在本局卡组内才会生成） */
  combo?: ComboDef;
  enemy?: { zh: string; en: string; tint: number; element: Elem };
  npcLine?: { zh: string; en: string };
  /** NPC 事件的可选回应（正确项 + 干扰项） */
  options?: string[];
  correct?: string;
  /** 奇遇类型与效果 */
  encounter?: { type: EncounterKind };
  rewardXp: number;
}

export interface DeckCard {
  signId: string;
}

/** 生成整局抽卡池：所有已学词汇，今日练习过的优先排前，往日词按掌握度加权混洗（薄弱词更易出现） */
export function drawPool(unlocked: string[], mastery: Record<string, { score: number; last?: number }> = {}): string[] {
  const isToday = (id: string) => {
    const last = mastery[id]?.last;
    if (!last) return false;
    const d = new Date(last);
    const n = new Date();
    return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  };
  const todays = unlocked.filter((id) => isToday(id));
  const older = unlocked.filter((id) => !todays.includes(id));

  // 往日词按掌握度加权（低掌握度权重更高）
  const weighted: string[] = [];
  for (const id of older) {
    const score = mastery[id]?.score ?? 0;
    const w = score >= 70 ? 1 : score >= 40 ? 2 : 3;
    for (let i = 0; i < w; i++) weighted.push(id);
  }
  for (let i = weighted.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [weighted[i], weighted[j]] = [weighted[j], weighted[i]];
  }
  const out: string[] = [];
  for (const id of [...todays, ...weighted]) {
    if (!out.includes(id)) out.push(id);
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const ENEMIES = [
  { id: { zh: '符文守卫', en: 'Rune Guardian' }, tint: 0x3f6fb5 },
  { id: { zh: '暗影魔像', en: 'Shadow Golem' }, tint: 0x5a3a8a },
  { id: { zh: '荆棘之灵', en: 'Bramble Spirit' }, tint: 0x2e7d54 },
  { id: { zh: '遗迹傀儡', en: 'Ruin Sentinel' }, tint: 0x9a6a2f },
];
const ENEMY_ELEM: Elem[] = ['water', 'grass', 'fire', 'water'];

function sample<T>(arr: T[], n: number): T[] {
  const p = [...arr];
  const out: T[] = [];
  while (out.length < n && p.length) {
    out.push(p.splice(Math.floor(Math.random() * p.length), 1)[0]);
  }
  return out;
}

const NPC_LINES: { line: { zh: string; en: string }; correctType: string }[] = [
  { line: { zh: '（旅人抬手比出「迷路」的意思，向你求助）', en: '(A traveler gestures for help — they are lost)' }, correctType: 'hello' },
  { line: { zh: '（守门人指了指自己，掌心向上，似乎在等你介绍自己）', en: '(The gatekeeper points at you, palm up — introduce yourself)' }, correctType: 'hello' },
  { line: { zh: '（孩子递给你一颗发光的果实，眼巴巴望着你）', en: '(A child hands you a glowing fruit, hoping for thanks)' }, correctType: 'thanks' },
  { line: { zh: '（你不小心撞倒了遗迹的灯架，住民看向你）', en: '(You knocked over a lamp — the dweller looks at you)' }, correctType: 'sorry' },
  { line: { zh: '（学者指着坍塌的石架，希望你能搭把手）', en: '(A scholar points at fallen shelves, asking for help)' }, correctType: 'help' },
];

const ENEMY_ELEMENTS: Elem[] = ['fire', 'water', 'grass'];

export function makeEnemy() {
  const enemy = ENEMIES[Math.floor(Math.random() * ENEMIES.length)];
  return { enemy, element: ENEMY_ELEMENTS[Math.floor(Math.random() * 3)] };
}

/** 中段事件类型加权随机：奇遇比例较低 */
function rollKind(): NodeKind {
  const r = Math.random();
  if (r < 0.09) return 'encounter';
  if (r < 0.25) return 'npc';
  if (r < 0.40) return 'door';
  if (r < 0.52) return 'chest';
  if (r < 0.63) return 'rescue';
  return 'battle';
}

/**
 * 生成一批随机探索节点（无尽模式：生命耗尽前可持续深入）。
 * 核心规则：
 * - 所有 requires 均从当前手牌/卡池中抽取 → 必定可通关
 * - 组合技仅当两个组成词都在卡组中时生成
 * - 敌人血量 = 预期可用伤害 × 0.72，留有容错
 */
export function generateRun(deck: string[], count = 5): RunNode[] {
  const combos = combosAvailable(deck);
  const mainCombo = combos.length ? combos[Math.floor(Math.random() * combos.length)] : undefined;

  // 事件序列：战斗开头，中段加权随机，结尾战斗（可能带组合技）
  const kinds: NodeKind[] = ['battle'];
  for (let i = 0; i < count - 2; i++) kinds.push(rollKind());
  kinds.push('battle');
  const nodes: RunNode[] = [];
  let pool = [...deck];

  kinds.forEach((kind, idx) => {
    const lastIdx = idx === kinds.length - 1;
    if (kind === 'battle') {
      const n = Math.min(pool.length, lastIdx ? 2 : 2 + (Math.random() < 0.5 ? 1 : 0));
      const requires = sample(pool, Math.max(2, n));
      const { enemy, element } = makeEnemy();
      const isComboBattle = lastIdx && !!mainCombo;
      const battleReq = isComboBattle ? requires.filter((r) => r !== mainCombo!.signs[0] && r !== mainCombo!.signs[1]) : requires;
      // 预估总伤害确保可通关
      let total = battleReq.reduce((s, id) => s + (SIGN_MAP[id]?.skill.power ?? 10), 0);
      if (isComboBattle) total += mainCombo!.power;
      nodes.push({
        kind: 'battle',
        requires: battleReq,
        combo: isComboBattle ? mainCombo : undefined,
        enemy: { zh: enemy.id.zh, en: enemy.id.en, tint: enemy.tint, element },
        rewardXp: 20,
      });
      battleReq.forEach((r) => {
        const i = pool.indexOf(r);
        if (i >= 0) pool.splice(i, 1);
      });
    } else if (kind === 'door') {
      const seq = sample(pool, Math.min(3, Math.max(2, pool.length)));
      nodes.push({ kind: 'door', requires: seq, rewardXp: 15 });
    } else if (kind === 'npc') {
      const tmpl = NPC_LINES[Math.floor(Math.random() * NPC_LINES.length)];
      const correct = pool.includes(tmpl.correctType) ? tmpl.correctType : pool[0];
      const distractors = sample(
        Object.keys(SIGN_MAP).filter((k) => k !== correct),
        2,
      );
      nodes.push({
        kind: 'npc',
        requires: [correct],
        npcLine: tmpl.line,
        options: sample([correct, ...distractors], 3),
        correct,
        rewardXp: 15,
      });
    } else if (kind === 'chest') {
      nodes.push({ kind: 'chest', requires: [pool[0]], rewardXp: 10 });
    } else if (kind === 'encounter') {
      // 奇遇（低比例）：帮助居民回复生命 / 与居民交流获得随机加成
      const type: EncounterKind = Math.random() < 0.5 ? 'healVillager' : 'talkVillager';
      nodes.push({
        kind: 'encounter',
        requires: [pool[Math.floor(Math.random() * pool.length)]],
        encounter: { type },
        npcLine: type === 'healVillager'
          ? { zh: '（一位受伤的居民向你求助，用任意手势回应即可施以援手）', en: '(An injured villager asks for help — respond with any gesture to aid them)' }
          : { zh: '（一位友好的居民想与你交流，用任意手势回应即可结下善缘）', en: '(A friendly villager wants to talk — respond with any gesture)' },
        rewardXp: 12,
      });
    } else {
      const req = sample(pool.filter((p) => p !== 'fire'), 2);
      nodes.push({
        kind: 'rescue',
        requires: req.length ? req : [pool[0]],
        npcLine: {
          zh: '（一名矿工被困在碎石下，比出虚弱的手势请求帮助）',
          en: '(A trapped miner gestures weakly, asking for aid)',
        },
        rewardXp: 18,
      });
    }
  });

  return nodes;
}

