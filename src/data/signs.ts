// 手语词汇库 —— 游戏内容数据
// 注意：verified 标记说明
//  - 'verified'  ：广为通行的中国手语基础打法，描述供练习参考
//  - 'reference' ：常见参考打法，建议对照标准手语教材核对后再正式使用
//  - 'pending'   ：游戏虚构技能词或缺乏可靠数据，动作描述为占位示意，待替换为验证资料
export type SignLevel = 1 | 2 | 3;
export type VerifyState = 'verified' | 'reference' | 'pending';
export type SkillType = 'attack' | 'heal' | 'shield' | 'special';

import { CATALOG_MAP } from './catalog';

export interface SignDef {
  id: string;
  zh: string;
  en: string;
  level: SignLevel;
  emoji: string;
  anim: 'wave' | 'nod' | 'bow' | 'sway' | 'pulse' | 'flame' | 'glow' | 'cat' | 'shield' | 'strike' | 'door' | 'hold';
  verify: VerifyState;
  /** 动作分解说明（双语） */
  steps: { zh: string[]; en: string[] };
  /** 动作描述来源（公开资料校对的词条） */
  source?: string;
  /** 游戏技能映射 */
  skill: {
    name: { zh: string; en: string };
    icon: string;
    type: SkillType;
    power: number;
    effect: { zh: string; en: string };
    tint: number; // 特效颜色
  };
}

export const SIGNS: SignDef[] = [
  // ---------- Level 1 基础问候与常用表达 ----------
  {
    id: 'hello', zh: '你好', en: 'Hello', level: 1, emoji: '👋', anim: 'wave', verify: 'verified',
    steps: {
      zh: ['一手食指伸出，指向对方，表示「你」', '收手竖起大拇指，向上抬动一下，表示「好」'],
      en: ['Point your index finger toward the other person ("you")', 'Raise your thumb upward once ("good")'],
    },
    skill: { name: { zh: '问候之光', en: 'Greeting Light' }, icon: '✨', type: 'special', power: 8,
      effect: { zh: '释放微光，平息敌人的敌意，延迟其下一次攻击', en: 'Emit soft light that calms the foe, delaying its next attack' }, tint: 0xffd76a },
  },
  {
    id: 'thanks', zh: '谢谢', en: 'Thank You', level: 1, emoji: '🙏', anim: 'nod', verify: 'verified',
    steps: {
      zh: ['一手竖起大拇指', '以手腕为轴，拇指向前弯曲点动两下，如同点头致谢'],
      en: ['Raise your thumb', 'Bend the thumb forward twice like a nodding gesture'],
    },
    skill: { name: { zh: '谢意涌泉', en: 'Grateful Spring' }, icon: '💠', type: 'heal', power: 16,
      effect: { zh: '涌出治愈水花，恢复自身生命', en: 'Healing spring restores your HP' }, tint: 0x67e8f9 },
  },
  {
    id: 'sorry', zh: '对不起', en: 'Sorry', level: 1, emoji: '😔', anim: 'bow', verify: 'reference',
    steps: {
      zh: ['一手握拳、伸出食指，指尖指向自己胸口', '轻轻向下低头示意，传达歉意'],
      en: ['Fist with index finger pointing at your chest', 'Lower your head slightly to convey apology'],
    },
    skill: { name: { zh: '歉息屏障', en: 'Soothing Apology' }, icon: '🌫️', type: 'special', power: 6,
      effect: { zh: '散发缓和气息，大幅延迟敌人的攻击节奏', en: 'A calming aura greatly slows the enemy attack rhythm' }, tint: 0xa78bfa },
  },
  {
    id: 'bye', zh: '再见', en: 'Goodbye', level: 1, emoji: '👋', anim: 'sway', verify: 'verified',
    steps: {
      zh: ['一手五指张开，掌心朝向对方', '以手腕为轴，左右自然摆动两三次'],
      en: ['Open hand facing the other person', 'Wave left and right naturally two or three times'],
    },
    skill: { name: { zh: '别离之风', en: 'Parting Wind' }, icon: '🌪️', type: 'attack', power: 14,
      effect: { zh: '召唤离别的劲风，击退敌人并造成伤害', en: 'A parting gale knocks the foe back' }, tint: 0x93c5fd },
  },
  {
    id: 'help', zh: '帮助', en: 'Help', level: 1, emoji: '🤝', anim: 'hold', verify: 'reference',
    steps: {
      zh: ['双手握拳，一手托住另一手拳头下方', '下方的手向上托举，表示扶持、帮助'],
      en: ['Fist resting over the other fist', 'Lift the lower hand upward, meaning support'],
    },
    skill: { name: { zh: '援手之约', en: 'Helping Pact' }, icon: '🤝', type: 'heal', power: 12,
      effect: { zh: '召唤伙伴的援护，恢复生命并获得短暂护盾', en: 'An ally aids you: heal and brief shield' }, tint: 0x86efac },
  },

  // ---------- Level 2 物体、自然及动作词汇 ----------
  {
    id: 'fire', zh: '火', en: 'Fire', level: 2, emoji: '🔥', anim: 'flame', verify: 'verified',
    steps: {
      zh: ['五指微张、掌心相对', '手指交替屈伸向上，模仿火焰跳动的样子'],
      en: ['Fingers slightly spread, palms facing', 'Flex fingers upward alternately like dancing flames'],
    },
    skill: { name: { zh: '烈焰冲击', en: 'Flame Strike' }, icon: '🔥', type: 'attack', power: 22,
      effect: { zh: '召唤火元素冲击敌人，造成火焰伤害', en: 'Summon fire to strike the enemy' }, tint: 0xff8a3d },
  },
  {
    id: 'water', zh: '水', en: 'Water', level: 2, emoji: '💧', anim: 'pulse', verify: 'verified',
    steps: {
      zh: ['伸出食、中、无名三指，指尖并拢朝上', '在颌下轻轻点动两次，联想「水」的三点'],
      en: ['Extend index, middle and ring fingertips together', 'Tap lightly under the chin twice'],
    },
    skill: { name: { zh: '碧波洗礼', en: 'Tidal Wave' }, icon: '💧', type: 'attack', power: 18,
      effect: { zh: '掀起碧波冲刷敌人，同时恢复少量生命', en: 'A wave washes the foe, healing a little' }, tint: 0x38bdf8 },
  },
  {
    id: 'light', zh: '光', en: 'Light', level: 2, emoji: '✨', anim: 'glow', verify: 'reference',
    steps: {
      zh: ['五指在胸前聚拢成一点', '向上缓缓张开五指，如同光芒四散'],
      en: ['Gather fingertips together at the chest', 'Slowly open the hand upward like radiating light'],
    },
    skill: { name: { zh: '圣光贯射', en: 'Holy Ray' }, icon: '🌟', type: 'attack', power: 20,
      effect: { zh: '凝聚圣光贯穿敌人，附加灼光持续伤害', en: 'A holy ray pierces the foe' }, tint: 0xfde68a },
  },
  {
    id: 'cat', zh: '猫', en: 'Cat', level: 2, emoji: '🐱', anim: 'cat', verify: 'reference',
    steps: {
      zh: ['双手在脸颊两侧张开五指', '由外向内轻捋两下，模仿猫的胡须'],
      en: ['Open fingers beside both cheeks', 'Stroke inward twice, mimicking whiskers'],
    },
    skill: { name: { zh: '猫影同行', en: 'Cat Companion' }, icon: '🐾', type: 'attack', power: 12,
      effect: { zh: '召唤猫影伙伴，此后每次敌人行动时猫影追加抓击', en: 'Summon a cat ally that adds scratch damage each enemy turn' }, tint: 0xfbbf24 },
  },
  {
    id: 'wind', zh: '风', en: 'Wind', level: 2, emoji: '🌬️', anim: 'sway', verify: 'reference',
    steps: {
      zh: ['手掌竖起，五指自然张开', '手掌左右轻摆，模仿风吹拂的样子'],
      en: ['Raise an open palm', 'Sway it side to side like drifting wind'],
    },
    skill: { name: { zh: '回旋风刃', en: 'Wind Blade' }, icon: '🌀', type: 'attack', power: 16,
      effect: { zh: '掷出风刃切割敌人', en: 'Throw wind blades at the enemy' }, tint: 0xa5f3fc },
  },

  // ---------- Level 3 情景表达与简单交流 ----------
  {
    id: 'protect', zh: '保护', en: 'Protect', level: 3, emoji: '🛡️', anim: 'shield', verify: 'pending',
    steps: {
      zh: ['【占位示意，待验证】双手在身前交叉合拢', '向外撑开，围拢出守护的环状'],
      en: ['[Placeholder, unverified] Cross arms in front', 'Spread outward to form a guarding circle'],
    },
    skill: { name: { zh: '守护结界', en: 'Guardian Ward' }, icon: '🛡️', type: 'shield', power: 10,
      effect: { zh: '展开结界，完全抵挡下一次敌人攻击', en: 'A ward that fully blocks the next enemy attack' }, tint: 0xfcd34d },
  },
  {
    id: 'attack', zh: '攻击', en: 'Attack', level: 3, emoji: '👊', anim: 'strike', verify: 'pending',
    steps: {
      zh: ['【占位示意，待验证】一手握拳收于腰间', '用力向前挥出，做出突击的动作'],
      en: ['[Placeholder, unverified] Fist at your waist', 'Thrust it forward forcefully'],
    },
    skill: { name: { zh: '符文重击', en: 'Rune Smash' }, icon: '⚔️', type: 'attack', power: 24,
      effect: { zh: '凝聚符文之力重击敌人', en: 'Smash the foe with rune power' }, tint: 0xf87171 },
  },
  {
    id: 'open', zh: '开', en: 'Open', level: 3, emoji: '🚪', anim: 'door', verify: 'pending',
    steps: {
      zh: ['【占位示意，待验证】双手掌心相对合拢', '向两侧翻开，如同推开门扉'],
      en: ['[Placeholder, unverified] Palms together', 'Open outward like pushing a door'],
    },
    skill: { name: { zh: '开启之言', en: 'Word of Opening' }, icon: '🗝️', type: 'special', power: 8,
      effect: { zh: '念动开启之言，解锁遗迹机关', en: 'Unlock ruin mechanisms' }, tint: 0xc4b5fd },
  },
  {
    id: 'friend', zh: '朋友', en: 'Friend', level: 3, emoji: '🫂', anim: 'hold', verify: 'reference',
    steps: {
      zh: ['双手食指并排竖起、相互靠拢', '两指轻轻勾在一起，表示同伴'],
      en: ['Index fingers side by side', 'Hook them gently together, meaning companions'],
    },
    skill: { name: { zh: '羁绊之力', en: 'Bond Force' }, icon: '💫', type: 'heal', power: 14,
      effect: { zh: '唤醒羁绊，恢复生命并提升连击', en: 'Awaken bonds: heal and boost combo' }, tint: 0xf9a8d4 },
  },
  {
    id: 'key', zh: '钥匙', en: 'Key', level: 3, emoji: '🗝️', anim: 'door', verify: 'pending',
    steps: {
      zh: ['【占位示意，待验证】一手食指弯曲如钩', '在另一手掌心中转动，模拟拧钥匙'],
      en: ['[Placeholder, unverified] Curve an index finger like a hook', 'Twist it in the other palm like turning a key'],
    },
    skill: { name: { zh: '秘钥低语', en: 'Key Whisper' }, icon: '🔑', type: 'special', power: 6,
      effect: { zh: '低语秘钥，开启宝箱与密门', en: 'Whisper the key to open chests and doors' }, tint: 0xfbbf24 },
  },
  // ---------- 常用词汇扩充 ----------
  {
    id: 'love', zh: '我爱你', en: 'I Love You', level: 1, emoji: '🤟', anim: 'hold', verify: 'verified',
    steps: {
      zh: ['一手握拳，贴在胸口（心口处）', '保持片刻，传达真挚的心意'],
      en: ['Place your fist on your chest (over the heart)', 'Hold it there to convey heartfelt feeling'],
    },
    skill: { name: { zh: '心火燎原', en: 'Heartfire' }, icon: '❤️‍🔥', type: 'attack', power: 14,
      effect: { zh: '将心意化作灼热心火，重创敌人', en: 'Turn feeling into scorching heartfire' }, tint: 0xff6b81 },
  },
  {
    id: 'money', zh: '钱', en: 'Money', level: 2, emoji: '🪙', anim: 'pulse', verify: 'verified',
    steps: {
      zh: ['一手拇指与食指指尖相捻', '轻轻搓动两下，模拟数钱'],
      en: ['Touch thumb and index fingertips together', 'Rub them gently twice, like counting coins'],
    },
    skill: { name: { zh: '点石成金', en: 'Midas Touch' }, icon: '💰', type: 'attack', power: 12,
      effect: { zh: '掷出金色钱币风暴，削减敌人生命', en: 'Fling a storm of golden coins at the foe' }, tint: 0xfbbf24 },
  },
  {
    id: 'eat', zh: '吃饭', en: 'Eat', level: 2, emoji: '🍚', anim: 'hold', verify: 'reference',
    steps: {
      zh: ['手指并拢，指尖朝向嘴边', '在嘴前轻点，模拟送食入口'],
      en: ['Hold fingers together, tips toward the mouth', 'Tap near the mouth, like taking a bite'],
    },
    skill: { name: { zh: '丰饶赐福', en: 'Harvest Blessing' }, icon: '🍜', type: 'heal', power: 14,
      effect: { zh: '召来丰饶飨宴，恢复生命', en: 'Summon a feast that restores HP' }, tint: 0xa3e635 },
  },
  {
    id: 'sleep', zh: '睡觉', en: 'Sleep', level: 2, emoji: '😴', anim: 'bow', verify: 'reference',
    steps: {
      zh: ['双手合拢，掌心相贴', '抬到头侧，微微倾斜，如枕着手入睡'],
      en: ['Press both palms together', 'Raise them beside your head and tilt, like resting on them'],
    },
    skill: { name: { zh: '安眠迷雾', en: 'Slumber Mist' }, icon: '🌙', type: 'special', power: 10,
      effect: { zh: '洒下催眠迷雾，大幅延缓敌人攻击', en: 'Cast sleep mist that greatly delays the foe' }, tint: 0x93c5fd },
  },
  {
    id: 'no', zh: '不', en: 'No', level: 1, emoji: '🙅', anim: 'wave', verify: 'reference',
    steps: {
      zh: ['一手伸出食指', '左右摆动，表示否定'],
      en: ['Extend your index finger', 'Wag it side to side to negate'],
    },
    skill: { name: { zh: '否定斩', en: 'Negation Slash' }, icon: '🚫', type: 'attack', power: 13,
      effect: { zh: '以否定之力斩碎敌人的攻势', en: 'Slash through the foe with the power of denial' }, tint: 0xf87171 },
  },
  {
    id: 'name', zh: '名字', en: 'Name', level: 1, emoji: '🏷️', anim: 'nod', verify: 'reference',
    steps: {
      zh: ['一手伸出食指指向自己胸口', '轻点胸口两下，指代自己的名字'],
      en: ['Point your index finger at your chest', 'Tap the chest twice to refer to a name'],
    },
    skill: { name: { zh: '真名烙印', en: 'True Name Brand' }, icon: '🔖', type: 'special', power: 9,
      effect: { zh: '烙印敌人真名，平息其敌意', en: 'Brand the foe\'s true name, calming its hostility' }, tint: 0xc4b5fd },
  },
];

export const SIGN_MAP: Record<string, SignDef> = Object.fromEntries(SIGNS.map((s) => [s.id, s]));
export const LEVELS: { level: SignLevel; zh: string; en: string }[] = [
  { level: 1, zh: '基础问候与常用表达', en: 'Greetings & Basics' },
  { level: 2, zh: '物体、自然及动作词汇', en: 'Objects, Nature & Actions' },
  { level: 3, zh: '情景表达与简单交流', en: 'Situations & Exchanges' },
];

// ---- 元素属性系统（游戏虚构规则）----
export type Elem = 'fire' | 'water' | 'grass';

export const ELEMENT_OF: Record<string, Elem> = {
  hello: 'grass', thanks: 'water', sorry: 'water', bye: 'water', help: 'grass',
  fire: 'fire', water: 'water', light: 'fire', cat: 'grass', wind: 'grass',
  protect: 'water', attack: 'fire', open: 'grass', friend: 'grass', key: 'fire',
  love: 'fire', money: 'fire', eat: 'grass', sleep: 'water', no: 'fire', name: 'water',
};

/** 克制关系：火克草，草克水，水克火 */
export const COUNTER: Record<Elem, Elem> = { fire: 'grass', grass: 'water', water: 'fire' };

// ============================================================
// 首批公开资料校对词条（多源交叉一致，标注「参考」级别）
// 来源：shouyu.bmcx.com（源自《中国手语》）、成都新都区残联《市民读本·手语知识》、
// 澎湃新闻手语翻译访谈、红河州残联手语课堂等。技能卡沿用词库目录的预分配。
// ============================================================
const SOURCED: SignDef[] = [
  {
    id: 'please', zh: '请', en: 'Please', level: 1, emoji: '🙏', anim: 'sway', verify: 'reference',
    source: 'shouyu.bmcx.com 逐词页；成都新都区残联《市民读本·手语知识》',
    steps: {
      zh: ['双手（或一手）掌心向上，置于腰前', '向旁边移动一下，表示邀请之意'],
      en: ['Hold palm(s) facing up at waist level', 'Sweep slightly to one side, as an invitation'],
    },
    skill: CATALOG_MAP['please'].skill,
  },
  {
    id: 'ok', zh: '好的', en: 'Okay', level: 1, emoji: '👌', anim: 'pulse', verify: 'reference',
    source: '成都新都区残联《市民读本·手语知识》；bmcx；掌阅手语操节（三源一致）',
    steps: {
      zh: ['一手握拳，向上伸出拇指', '面露赞赏的表情，表示「好」'],
      en: ['Make a fist with the thumb up', 'Show an approving expression for "good"'],
    },
    skill: CATALOG_MAP['ok'].skill,
  },
  {
    id: 'understand', zh: '明白', en: 'Understand', level: 1, emoji: '💡', anim: 'nod', verify: 'reference',
    source: 'shouyu.bmcx.com 心理类手语；《掌握手语的小册子》等（多源一致）',
    steps: {
      zh: ['一手食指直立', '指尖朝太阳穴处点两下，表示「懂了、明白」'],
      en: ['Extend your index finger upright', 'Tap it twice at the temple: "I understand"'],
    },
    skill: CATALOG_MAP['understand'].skill,
  },
  {
    id: 'dontknow', zh: '不知道', en: "I Don't Know", level: 1, emoji: '❓', anim: 'wave', verify: 'reference',
    source: '澎湃新闻·手语翻译访谈；shouyu.bmcx.com（官方词表①式：食指贴太阳穴后翻掌，游戏按「不+知道」两段式识别）',
    steps: {
      zh: [
        '第一段「不」：只伸直食指，其余四指握拢；食指竖起，举在胸前偏上的位置',
        '食指左右摆动 2 次——像摇头一样摆动指尖，表示否定',
        '第二段「知道」：保持只伸食指，移到太阳穴旁（眉毛外端上方，位置以你的头部为基准，会自动跟随）',
        '指尖朝太阳穴轻点 2 下（横点或竖点都可以）——先摆「不」、再点「知道」，合起来就是「不知道」',
      ],
      en: [
        'Part 1 "no": index finger only (others closed), held up at upper chest height',
        'Shake the index left-right twice, like shaking your head',
        'Part 2 "know": keep index only, move it beside your temple (above the outer end of the eyebrow; anchored to your head)',
        'Tap the temple twice (horizontal or vertical taps both count) — "no" then "know" makes "don\'t know"',
      ],
    },
    skill: CATALOG_MAP['dontknow'].skill,
  },
  {
    id: 'why', zh: '为什么', en: 'Why', level: 1, emoji: '🤨', anim: 'nod', verify: 'reference',
    source: 'shouyu.bmcx.com 多个例句页面一致',
    steps: {
      zh: [
        '第一段「为」：拇指与食指伸出、指尖捏合（像捏一枚硬币），其余三指收拢，举在胸前',
        '以手腕为轴连续转动 2 圈以上——捻转的幅度要明显，不要太小',
        '第二段「什么」：双手五指张开、掌心朝下，举在胸前',
        '双手同时向外翻转为掌心向上——两段按顺序完成即为「为什么」',
      ],
      en: [
        'Part 1 "for": pinch thumb and index tips together, other fingers closed, held at chest height',
        'Rotate the wrist 2+ circles — make the twisting clearly visible',
        'Part 2 "what": both hands open, palms facing down, at chest height',
        'Flip both hands outward to palms-up — the two parts in order make "why"',
      ],
    },
    skill: CATALOG_MAP['why'].skill,
  },
  {
    id: 'today', zh: '今天', en: 'Today', level: 1, emoji: '📅', anim: 'sway', verify: 'reference',
    source: 'shouyu.bmcx.com；番职手语大赛资料；docin 图解（三源一致）',
    steps: {
      zh: ['双手横伸，掌心向上，横于腹前', '上下掂动两下，表示「就是现在」'],
      en: ['Both palms flat and facing up in front of the belly', 'Bounce them up and down twice: "right now"'],
    },
    skill: CATALOG_MAP['today'].skill,
  },
  {
    id: 'tomorrow', zh: '明天', en: 'Tomorrow', level: 1, emoji: '➡️', anim: 'sway', verify: 'reference',
    source: 'shouyu.bmcx.com；docin 图解；doc88 资料（三源一致）',
    steps: {
      zh: ['一手食指贴于太阳穴处，头微偏', '食指离开向外移动，头部转正——睡一觉又一天'],
      en: ['Touch the temple with your index finger, head tilted', 'Move the finger outward as the head straightens: sleep, then a new day'],
    },
    skill: CATALOG_MAP['tomorrow'].skill,
  },
  {
    id: 'mom', zh: '妈妈', en: 'Mother', level: 2, emoji: '👩', anim: 'nod', verify: 'reference',
    source: '红河州残联手语课堂（搜狐）；shouyu.bmcx.com；掌阅手语操节（三源一致）',
    steps: {
      zh: ['一手伸食指', '指尖贴于嘴唇前，可配口型「妈」'],
      en: ['Extend your index finger', 'Touch it in front of the lips, mouthing "ma"'],
    },
    skill: CATALOG_MAP['mom'].skill,
  },
  {
    id: 'dad', zh: '爸爸', en: 'Father', level: 2, emoji: '👨', anim: 'nod', verify: 'reference',
    source: '红河州残联手语课堂（搜狐）；shouyu.bmcx.com；掌阅手语操节（三源一致）',
    steps: {
      zh: ['一手伸拇指', '指尖贴于嘴唇前，可配口型「爸」'],
      en: ['Extend your thumb', 'Touch it in front of the lips, mouthing "ba"'],
    },
    skill: CATALOG_MAP['dad'].skill,
  },
  {
    id: 'home', zh: '家', en: 'Home', level: 2, emoji: '🏠', anim: 'hold', verify: 'reference',
    source: 'shouyu.bmcx.com 家庭通讯类；瑞文教案「双手搭成屋顶形」',
    steps: {
      zh: ['双手指尖相对', '搭成「＾」形屋顶状，表示「家」'],
      en: ['Fingertips of both hands together', 'Form a roof shape "^": home'],
    },
    skill: CATALOG_MAP['home'].skill,
  },
];

for (const sg of SOURCED) {
  ELEMENT_OF[sg.id] = CATALOG_MAP[sg.id].element;
  SIGNS.push(sg);
  SIGN_MAP[sg.id] = sg;
}

// ---- 第二批：公开资料校对的规格化词条（sourcedSpecs.ts），自动转正 ----
import { SOURCED_SPECS } from './sourcedSpecs';
import { registerSpecMatchers } from '../logics/recognition';

const SPEC_ANIM: Record<string, SignDef['anim']> = {
  still: 'hold', tap2: 'nod', tapOnce: 'nod', shakeX2: 'wave', shakeY2: 'wave',
  moveUp: 'glow', moveDown: 'bow', moveOut: 'sway', rotate: 'sway', rub: 'cat',
  bounce2: 'pulse', circle: 'glow', flipUp: 'glow', cross: 'wave', approach: 'hold',
};

for (const sp of SOURCED_SPECS) {
  if (SIGN_MAP[sp.id]) continue;
  const entry = CATALOG_MAP[sp.id];
  if (!entry) continue;
  const def: SignDef = {
    id: sp.id, zh: sp.zh, en: sp.en, level: sp.level, emoji: sp.emoji,
    anim: SPEC_ANIM[sp.spec.motion] ?? 'hold', verify: 'reference', source: sp.source,
    steps: sp.steps, skill: entry.skill,
  };
  ELEMENT_OF[sp.id] = entry.element;
  SIGNS.push(def);
  SIGN_MAP[sp.id] = def;
}

registerSpecMatchers(SOURCED_SPECS.map((sp) => ({ id: sp.id, spec: sp.spec })));

export const ELEM_INFO: Record<Elem, { zh: string; en: string; icon: string; css: string }> = {
  fire: { zh: '火', en: 'Fire', icon: '🔥', css: 'elem-fire' },
  water: { zh: '水', en: 'Water', icon: '💧', css: 'elem-water' },
  grass: { zh: '草', en: 'Grass', icon: '🌿', css: 'elem-grass' },
};

/** 属性克制倍率 */
export function effMul(atk: Elem, def: Elem): number {
  if (COUNTER[atk] === def) return 1.5;
  if (COUNTER[def] === atk) return 0.75;
  return 1;
}
