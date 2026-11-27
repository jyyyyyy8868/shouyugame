// 组合技能 —— 仅属于游戏中的虚构魔法规则，不代表真实中国手语的语法结构
import { CATALOG } from './catalog';
import type { Elem } from './signs';

export interface ComboDef {
  id: string;
  signs: [string, string]; // 按顺序识别的两个词汇
  name: { zh: string; en: string };
  icon: string;
  desc: { zh: string; en: string };
  power: number;
  tint: number;
  extra?: 'shield' | 'heal' | 'pacify' | 'summon';
}

const BASE_COMBOS: ComboDef[] = [
  {
    id: 'fire_attack', signs: ['fire', 'attack'],
    name: { zh: '燃焰重击', en: 'Blazing Strike' }, icon: '☄️',
    desc: { zh: '火 + 攻击：包裹符文之力的烈焰猛击', en: 'Fire + Attack: a rune-wrapped blaze smash' },
    power: 45, tint: 0xff5a2a,
  },
  {
    id: 'water_protect', signs: ['water', 'protect'],
    name: { zh: '水之结界', en: 'Aqua Ward' }, icon: '🔵',
    desc: { zh: '水 + 保护：碧波凝成的守护屏障', en: 'Water + Protect: a barrier of tides' },
    power: 10, tint: 0x38bdf8, extra: 'shield',
  },
  {
    id: 'cat_attack', signs: ['cat', 'attack'],
    name: { zh: '召唤猫形魔法伙伴', en: 'Cat Summon' }, icon: '🐾',
    desc: { zh: '猫 + 攻击：召唤强大的猫形魔法伙伴', en: 'Cat + Attack: summon a mighty cat familiar' },
    power: 32, tint: 0xfbbf24, extra: 'summon',
  },
  {
    id: 'thanks_light', signs: ['thanks', 'light'],
    name: { zh: '晖光回还', en: 'Radiant Restore' }, icon: '🌈',
    desc: { zh: '谢谢 + 光：谢意化为治愈的晖光', en: 'Thanks + Light: gratitude becomes healing light' },
    power: 8, tint: 0xfde68a, extra: 'heal',
  },
  {
    id: 'sorry_protect', signs: ['sorry', 'protect'],
    name: { zh: '和解之盾', en: 'Reconciliation' }, icon: '🕊️',
    desc: { zh: '对不起 + 保护：化解敌意，令敌人放下攻击', en: 'Sorry + Protect: dissolve hostility' },
    power: 12, tint: 0xa78bfa, extra: 'pacify',
  },
];

// ---- 为词库目录中的每个词生成对应的组合技（游戏虚构规则，词条转正后自动生效） ----
const PARTNER: Record<Elem, { id: string; zh: string; en: string }> = {
  fire: { id: 'attack', zh: '攻击', en: 'Attack' },
  water: { id: 'protect', zh: '保护', en: 'Protect' },
  grass: { id: 'cat', zh: '猫', en: 'Cat' },
};
const EXTRAS: Array<ComboDef['extra']> = ['shield', 'heal', 'pacify', 'summon'];
const EXTRA_ICON: Record<string, string> = { shield: '🔵', heal: '🌈', pacify: '🕊️', summon: '🐾' };

const CATALOG_COMBOS: ComboDef[] = CATALOG.map((c, i) => {
  const p = PARTNER[c.element];
  const extra = EXTRAS[i % EXTRAS.length];
  return {
    id: `cat_${c.id}`,
    signs: [c.id, p.id],
    name: { zh: `${c.zh}·${p.zh}连携`, en: `${c.en} + ${p.en}` },
    icon: EXTRA_ICON[extra ?? ''] ?? c.skill.icon,
    desc: {
      zh: `「${c.zh}」+「${p.zh}」：${c.zh}之力与${p.zh}共鸣，触发连携魔法`,
      en: `"${c.en}" + "${p.en}": their powers resonate into a combo spell`,
    },
    power: 22 + c.skill.power,
    tint: c.skill.tint,
    extra,
  };
});

export const COMBOS: ComboDef[] = [...BASE_COMBOS, ...CATALOG_COMBOS];

export function combosAvailable(deck: string[]): ComboDef[] {
  return COMBOS.filter((c) => deck.includes(c.signs[0]) && deck.includes(c.signs[1]));
}
