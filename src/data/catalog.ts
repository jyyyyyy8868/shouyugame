import type { SignLevel, SkillType, Elem } from './signs';

/**
 * 手语词库目录（待补充动作数据）。
 *
 * 重要说明：本目录中的词条选自日常用语规划词表，对应的《国家通用手语词典》动作
 * 数据尚未校对录入。为遵守「不得虚构手语动作」的原则，这些词条：
 * - 标注 verify: 'pending'（⏳ 待补充）
 * - 不包含任何手势分解说明（不编造动作）
 * - 暂不可练习、不参与游戏内的手势识别与对战
 *
 * skill 字段仅为游戏玩法的占位映射（未来该词转正后作为技能卡使用），
 * 与真实手语打法无关。
 */
export interface CatalogEntry {
  id: string;
  zh: string;
  en: string;
  level: SignLevel;
  emoji: string;
  element: Elem;
  verify: 'pending';
  /** 转正后绑定的游戏场景 */
  scene: { icon: string; zh: string; en: string };
  skill: {
    name: { zh: string; en: string };
    icon: string;
    type: SkillType;
    power: number;
    effect: { zh: string; en: string };
    tint: number;
  };
}

const TINT: Record<Elem, number> = { fire: 0xff7a59, water: 0x5ab8ff, grass: 0x7be0a3 };
const TYPE_CYCLE: SkillType[] = ['attack', 'attack', 'special', 'heal', 'shield', 'attack', 'special', 'special'];
const POWER_CYCLE = [10, 12, 9, 13, 8, 14, 11, 12];
const ELEM_CYCLE: Elem[] = ['fire', 'water', 'grass', 'grass', 'water', 'fire', 'water', 'grass'];

/** 转正后绑定的游戏场景（按技能类型分配） */
const SCENES: Record<SkillType, { icon: string; zh: string; en: string }> = {
  attack: { icon: '⚔️', zh: '遗迹战斗 · 伤害输出', en: 'Ruins Battle · Damage' },
  heal: { icon: '🆘', zh: '救援任务 · 治疗与补给', en: 'Rescue Quest · Healing' },
  shield: { icon: '🚪', zh: '机关解谜 · 守护试炼', en: 'Rune Puzzle · Guardian Trial' },
  special: { icon: '🧝', zh: 'NPC 交流 · 宝箱与奇遇', en: 'NPC Talk · Chests & Events' },
};

type Raw = [string, string, string, string, SignLevel];

const RAW: Raw[] = [
  // ================= 批次一 · 100 词（问候/人物/生活/自然/情绪） =================  // ---- Level 1 · 问候与常用表达（30）----
  ['please', '请', 'Please', '🙏', 1],
  ['morning', '早上好', 'Good Morning', '🌅', 1],
  ['night', '晚安', 'Good Night', '🌙', 1],
  ['evening', '晚上好', 'Good Evening', '🌆', 1],
  ['howareyou', '你好吗', 'How Are You', '🤔', 1],
  ['fine', '我很好', 'I Am Fine', '😊', 1],
  ['welcome', '欢迎', 'Welcome', '🎉', 1],
  ['excuseme', '打扰一下', 'Excuse Me', '🙋', 1],
  ['wait', '等一下', 'Wait', '⏳', 1],
  ['ok', '好的', 'Okay', '👌', 1],
  ['understand', '明白', 'Understand', '💡', 1],
  ['dontknow', '不知道', 'I Do Not Know', '❓', 1],
  ['maybe', '可能', 'Maybe', '🎲', 1],
  ['why', '为什么', 'Why', '🤨', 1],
  ['what', '什么', 'What', '🤷', 1],
  ['who', '谁', 'Who', '👤', 1],
  ['where', '哪里', 'Where', '📍', 1],
  ['when', '什么时候', 'When', '⏰', 1],
  ['howmany', '多少', 'How Many', '🔢', 1],
  ['again', '再一次', 'Again', '🔁', 1],
  ['slow', '慢一点', 'Slowly', '🐢', 1],
  ['fast', '快一点', 'Quickly', '🐇', 1],
  ['more', '多一点', 'More', '➕', 1],
  ['less', '少一点', 'Less', '➖', 1],
  ['finish', '完成', 'Finish', '✅', 1],
  ['start', '开始', 'Start', '🚦', 1],
  ['stop', '停', 'Stop', '✋', 1],
  ['come', '来', 'Come', '👋', 1],
  ['go', '去', 'Go', '🏃', 1],
  // ---- Level 2 · 人物 / 家庭 / 场所 / 交通（35）----
  ['family', '家庭', 'Family', '👨‍👩‍👧', 2],
  ['mom', '妈妈', 'Mother', '👩', 2],
  ['dad', '爸爸', 'Father', '👨', 2],
  ['brother', '兄弟', 'Brother', '🧑', 2],
  ['sister', '姐妹', 'Sister', '👧', 2],
  ['baby', '婴儿', 'Baby', '👶', 2],
  ['teacher', '老师', 'Teacher', '🧑‍🏫', 2],
  ['student', '学生', 'Student', '🧑‍🎓', 2],
  ['doctor', '医生', 'Doctor', '🩺', 2],
  ['police', '警察', 'Police', '👮', 2],
  ['worker', '工人', 'Worker', '👷', 2],
  ['farmer', '农民', 'Farmer', '🧑‍🌾', 2],
  ['man', '男', 'Man', '🚹', 2],
  ['woman', '女', 'Woman', '🚺', 2],
  ['old', '老年', 'Old', '🧓', 2],
  ['young', '年轻', 'Young', '🧑', 2],
  ['china', '中国', 'China', '🇨🇳', 2],
  ['home', '家', 'Home', '🏠', 2],
  ['school', '学校', 'School', '🏫', 2],
  ['hospital', '医院', 'Hospital', '🏥', 2],
  ['shop', '商店', 'Shop', '🏪', 2],
  ['city', '城市', 'City', '🏙️', 2],
  ['village', '村庄', 'Village', '🏡', 2],
  ['road', '路', 'Road', '🛣️', 2],
  ['car', '汽车', 'Car', '🚗', 2],
  ['train', '火车', 'Train', '🚆', 2],
  ['plane', '飞机', 'Airplane', '✈️', 2],
  ['bus', '公共汽车', 'Bus', '🚌', 2],
  ['bicycle', '自行车', 'Bicycle', '🚲', 2],
  ['telephone', '电话', 'Telephone', '📱', 2],
  ['computer', '电脑', 'Computer', '💻', 2],
  ['book', '书', 'Book', '📚', 2],
  ['pen', '笔', 'Pen', '✒️', 2],
  ['clothes', '衣服', 'Clothes', '👕', 2],
  ['shoe', '鞋', 'Shoe', '👟', 2],
  // ---- Level 3 · 生活 / 自然 / 情绪 / 短句（35）----
  ['food', '食物', 'Food', '🍱', 3],
  ['noodle', '面条', 'Noodle', '🍜', 3],
  ['bread', '面包', 'Bread', '🍞', 3],
  ['egg', '鸡蛋', 'Egg', '🥚', 3],
  ['fruit', '水果', 'Fruit', '🍎', 3],
  ['vegetable', '蔬菜', 'Vegetable', '🥬', 3],
  ['tea', '茶', 'Tea', '🍵', 3],
  ['milk', '牛奶', 'Milk', '🥛', 3],
  ['fish', '鱼', 'Fish', '🐟', 3],
  ['chicken', '鸡', 'Chicken', '🐔', 3],
  ['umbrella', '雨伞', 'Umbrella', '☂️', 3],
  ['rain', '下雨', 'Rain', '🌧️', 3],
  ['snow', '下雪', 'Snow', '❄️', 3],
  ['sun', '太阳', 'Sun', '☀️', 3],
  ['moon', '月亮', 'Moon', '🌜', 3],
  ['star', '星星', 'Star', '⭐', 3],
  ['cloud', '云', 'Cloud', '☁️', 3],
  ['flower', '花', 'Flower', '🌸', 3],
  ['tree', '树', 'Tree', '🌳', 3],
  ['mountain', '山', 'Mountain', '⛰️', 3],
  ['river', '河', 'River', '🏞️', 3],
  ['sea', '海', 'Sea', '🌊', 3],
  ['sky', '天空', 'Sky', '🌌', 3],
  ['happy', '高兴', 'Happy', '😄', 3],
  ['sad', '难过', 'Sad', '😢', 3],
  ['angry', '生气', 'Angry', '😠', 3],
  ['tired', '累', 'Tired', '😫', 3],
  ['afraid', '害怕', 'Afraid', '😨', 3],
  ['cold', '冷', 'Cold', '🥶', 3],
  ['hot', '热', 'Hot', '🥵', 3],
  ['beautiful', '漂亮', 'Beautiful', '🌷', 3],
  ['like', '喜欢', 'Like', '❤️', 3],
  ['want', '想要', 'Want', '🙌', 3],
  ['need', '需要', 'Need', '❗', 3],
  ['goodluck', '祝你好运', 'Good Luck', '🍀', 3],
  // ================= 批次二 · 100 词（数字/时间/颜色/天气/动物/动作/态度/交易/校园/娱乐/紧急） =================
  // ---- 数字（10）----
  ['one', '一', 'One', '1️⃣', 1],
  ['two', '二', 'Two', '2️⃣', 1],
  ['three', '三', 'Three', '3️⃣', 1],
  ['four', '四', 'Four', '4️⃣', 1],
  ['five', '五', 'Five', '5️⃣', 1],
  ['six', '六', 'Six', '6️⃣', 1],
  ['seven', '七', 'Seven', '7️⃣', 1],
  ['eight', '八', 'Eight', '8️⃣', 1],
  ['nine', '九', 'Nine', '9️⃣', 1],
  ['ten', '十', 'Ten', '🔟', 1],
  // ---- 时间（9）----
  ['today', '今天', 'Today', '📅', 1],
  ['tomorrow', '明天', 'Tomorrow', '➡️', 1],
  ['yesterday', '昨天', 'Yesterday', '⬅️', 1],
  ['now', '现在', 'Now', '⏱️', 1],
  ['afternoon', '下午', 'Afternoon', '🌤️', 1],
  ['noon', '中午', 'Noon', '☀️', 1],
  ['year', '年', 'Year', '🗓️', 2],
  ['month', '月', 'Month', '📆', 2],
  ['week', '星期', 'Week', '🗓️', 2],
  // ---- 颜色（9）----
  ['red', '红', 'Red', '🔴', 2],
  ['yellow', '黄', 'Yellow', '🟡', 2],
  ['blue', '蓝', 'Blue', '🔵', 2],
  ['green', '绿', 'Green', '🟢', 2],
  ['white', '白', 'White', '⚪', 2],
  ['black', '黑', 'Black', '⚫', 2],
  ['purple', '紫', 'Purple', '🟣', 2],
  ['pink', '粉', 'Pink', '🌸', 2],
  ['gray', '灰', 'Gray', '🩶', 2],
  // ---- 天气 / 季节（10）----
  ['weather', '天气', 'Weather', '🌦️', 2],
  ['sunny', '晴', 'Sunny', '🌤️', 2],
  ['cloudy', '阴', 'Cloudy', '⛅', 2],
  ['fog', '雾', 'Fog', '🌫️', 2],
  ['thunder', '雷', 'Thunder', '⛈️', 3],
  ['season', '季节', 'Season', '🍂', 3],
  ['spring', '春天', 'Spring', '🌱', 3],
  ['summer', '夏天', 'Summer', '🌻', 3],
  ['autumn', '秋天', 'Autumn', '🍁', 3],
  ['winter', '冬天', 'Winter', '⛄', 3],
  // ---- 动物（10）----
  ['dog', '狗', 'Dog', '🐶', 2],
  ['pig', '猪', 'Pig', '🐷', 2],
  ['bird', '鸟', 'Bird', '🐦', 2],
  ['horse', '马', 'Horse', '🐴', 2],
  ['cow', '牛', 'Cow', '🐮', 2],
  ['sheep', '羊', 'Sheep', '🐑', 2],
  ['rabbit', '兔子', 'Rabbit', '🐰', 2],
  ['monkey', '猴子', 'Monkey', '🐵', 3],
  ['tiger', '老虎', 'Tiger', '🐯', 3],
  ['dragon', '龙', 'Dragon', '🐲', 3],
  // ---- 动作（10）----
  ['run', '跑', 'Run', '🏃', 2],
  ['jump', '跳', 'Jump', '🤾', 2],
  ['sing', '唱歌', 'Sing', '🎤', 2],
  ['dance', '跳舞', 'Dance', '💃', 2],
  ['draw', '画画', 'Draw', '🎨', 2],
  ['swim', '游泳', 'Swim', '🏊', 3],
  ['read', '读', 'Read', '📖', 2],
  ['write', '写', 'Write', '✍️', 2],
  ['wash', '洗', 'Wash', '🧼', 2],
  ['speak', '说', 'Speak', '🗣️', 1],
  // ---- 态度（9）----
  ['agree', '同意', 'Agree', '🤝', 2],
  ['refuse', '拒绝', 'Refuse', '✋', 2],
  ['praise', '表扬', 'Praise', '👍', 2],
  ['encourage', '鼓励', 'Encourage', '💪', 2],
  ['comfort', '安慰', 'Comfort', '🤗', 2],
  ['remind', '提醒', 'Remind', '🔔', 2],
  ['persuade', '劝说', 'Persuade', '💬', 3],
  ['promise', '答应', 'Promise', '🤞', 3],
  ['congratulate', '祝贺', 'Congratulate', '🎊', 2],
  // ---- 交易（10）----
  ['buy', '买', 'Buy', '🛒', 2],
  ['sell', '卖', 'Sell', '🏷️', 2],
  ['expensive', '贵', 'Expensive', '💎', 2],
  ['cheap', '便宜', 'Cheap', '🪙', 2],
  ['borrow', '借', 'Borrow', '📚', 2],
  ['return', '还', 'Return', '↩️', 2],
  ['exchange', '换', 'Exchange', '🔄', 2],
  ['give', '给', 'Give', '🎁', 2],
  ['receive', '收', 'Receive', '📥', 2],
  // ---- 校园 / 工作（8）----
  ['exam', '考试', 'Exam', '📝', 2],
  ['homework', '作业', 'Homework', '📓', 2],
  ['rest', '休息', 'Rest', '🛋️', 1],
  ['vacation', '放假', 'Vacation', '🏖️', 2],
  ['class', '上课', 'Class', '🏫', 2],
  ['meeting', '开会', 'Meeting', '👥', 3],
  ['job', '工作', 'Job', '💼', 3],
  ['study', '学习', 'Study', '📖', 2],
  // ---- 娱乐（8）----
  ['basketball', '篮球', 'Basketball', '🏀', 3],
  ['soccer', '足球', 'Soccer', '⚽', 3],
  ['badminton', '羽毛球', 'Badminton', '🏸', 3],
  ['movie', '电影', 'Movie', '🎬', 3],
  ['game', '游戏', 'Game', '🎮', 2],
  ['travel', '旅行', 'Travel', '🧳', 3],
  ['gift', '礼物', 'Gift', '🎁', 2],
  // ---- 紧急求助（7）----
  ['danger', '危险', 'Danger', '⚠️', 3],
  ['safe', '安全', 'Safe', '🛡️', 2],
  ['alarm', '警报', 'Alarm', '🚨', 3],
  ['escape', '逃跑', 'Escape', '💨', 3],
  ['aid', '急救', 'First Aid', '⛑️', 3],
  ['call', '打电话', 'Make a Call', '📞', 2],
];

/** 已依据公开资料校对、转正为可练习词的 id（保留在 CATALOG_MAP 供技能映射） */
const BASE_PROMOTED = new Set(['please', 'ok', 'understand', 'dontknow', 'why', 'today', 'tomorrow', 'mom', 'dad', 'home']);
import { SOURCED_SPECS } from './sourcedSpecs';
const PROMOTED = new Set([...BASE_PROMOTED, ...SOURCED_SPECS.map((s) => s.id)]);

const ALL: CatalogEntry[] = RAW.map(([id, zh, en, emoji, level], i) => {
  const element = ELEM_CYCLE[i % ELEM_CYCLE.length];
  const type = TYPE_CYCLE[i % TYPE_CYCLE.length];
  const power = POWER_CYCLE[i % POWER_CYCLE.length];
  return {
    id, zh, en, level, emoji, element, verify: 'pending' as const,
    scene: SCENES[type],
    skill: {
      name: { zh: `${zh}之术`, en: `${en} Art` },
      icon: emoji,
      type,
      power,
      effect: {
        zh: type === 'attack' ? `将「${zh}」化作魔法攻击（动作数据待补充）`
          : type === 'heal' ? `以「${zh}」之意恢复生命（动作数据待补充）`
          : type === 'shield' ? `以「${zh}」筑起护壁（动作数据待补充）`
          : `以「${zh}」施加奇异效果（动作数据待补充）`,
        en: type === 'attack' ? `Attack channeled from "${en}" (motion data pending)`
          : type === 'heal' ? `Healing channeled from "${en}" (motion data pending)`
          : type === 'shield' ? `Barrier channeled from "${en}" (motion data pending)`
          : `Mystic effect channeled from "${en}" (motion data pending)`,
      },
      tint: TINT[element],
    },
  };
});

export const CATALOG_MAP: Record<string, CatalogEntry> = Object.fromEntries(ALL.map((c) => [c.id, c]));

export const CATALOG: CatalogEntry[] = ALL.filter((c) => !PROMOTED.has(c.id));
