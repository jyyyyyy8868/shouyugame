import React, { createContext, useContext } from 'react';
import { useStore } from './store';

const DICT: Record<string, { zh: string; en: string }> = {
  // 通用
  back: { zh: '返回', en: 'Back' },
  close: { zh: '关闭', en: 'Close' },
  start: { zh: '开始', en: 'Start' },
  retry: { zh: '重试', en: 'Retry' },
  continue: { zh: '继续', en: 'Continue' },
  confirm: { zh: '确认', en: 'Confirm' },
  level: { zh: '等级', en: 'Level' },
  xp: { zh: '经验', en: 'XP' },
  day: { zh: '天', en: 'days' },
  holdToCast: { zh: '按一下 空格 或点击 结印', en: 'Press SPACE or tap once to cast' },
  casting: { zh: '结印中…', en: 'Casting…' },
  releaseEarly: { zh: '松开过早，结印被打断', en: 'Released too early' },
  castTip: { zh: '先对镜头比出手势，再按空格确认', en: 'Show the gesture to the camera, then press SPACE' },
  recognized: { zh: '识别成功', en: 'Recognized' },
  notClear: { zh: '动作不够清晰', en: 'Gesture not clear' },
  confidence: { zh: '置信度', en: 'Confidence' },
  tryAgain: { zh: '请再看提示，重新尝试', en: 'Check the hint and try again' },
  camUnavailable: { zh: '摄像头不可用 — 演示模式仍可按空格一键完成结印', en: 'Camera unavailable — demo mode: press SPACE to cast' },
  camDenied: { zh: '未获得摄像头权限', en: 'Camera permission denied' },
  trackingOff: { zh: '关键点追踪未加载（演示模式）', en: 'Landmark tracking offline (demo)' },
  demoMode: { zh: '演示识别模式', en: 'Demo recognition' },
  onlineSoon: { zh: '联机模式 · 即将推出（未实现）', en: 'Online co-op · Coming soon (not implemented)' },
  verified: { zh: '已验证', en: 'Verified' },
  reference: { zh: '参考', en: 'Reference' },
  pending: { zh: '待补充', en: 'Pending' },
  comboTag: { zh: '组合技能', en: 'Combo Skill' },
  liveRecog: { zh: '实时手势识别 · 直接做手势出技能', en: 'Live gesture recognition' },
  recognizingTarget: { zh: '持续识别中 · 分数保持 72 以上即自动结印', en: 'Detecting · hold score above 72 to auto-cast' },
  manualCast: { zh: '手动结印', en: 'Manual cast' },
  manualHint: { zh: '（识别困难时使用）', en: '(fallback)' },
  manualPending: { zh: '本次结印 · 置信度', en: 'Manual cast · confidence' },
  manualNoData: { zh: '（无识别数据 · 演示兜底值）', en: '(no recognition data · demo fallback)' },
  acceptCast: { zh: '✓ 就用这个', en: '✓ Accept' },
  recast: { zh: '↻ 重新识别', en: '↻ Re-read' },
  recognizing: { zh: '识别中', en: 'Detecting' },
  skillType_attack: { zh: '攻击', en: 'Attack' },
  skillType_heal: { zh: '治疗', en: 'Heal' },
  skillType_shield: { zh: '防御', en: 'Defense' },
  skillType_special: { zh: '特殊', en: 'Special' },
  detailTitle: { zh: '动作要领详解', en: 'Technique details' },
  detailHand: { zh: '手形', en: 'Handshape' },
  detailZone: { zh: '位置', en: 'Position' },
  detailMotion: { zh: '动作', en: 'Motion' },
  castAgain: { zh: '↻ 重新识别结印', en: '↻ Re-read gesture' },
  recasting: { zh: '识别中…请保持你的手势，2.6 秒后出分', en: 'Reading… hold the gesture' },
  adviceBtn: { zh: '💡 手势改进建议', en: '💡 Tips to improve' },
  adviceTitle: { zh: '怎么做得更好', en: 'How to improve' },
  seqStep: { zh: '分段识别 · 当前段', en: 'Sequence · segment' },
  recognitionNote: { zh: '游戏采用简化手势识别，与标准手语打法存在差异；识别困难时可点「手动结印」', en: 'Simplified game recognition; use Manual cast if hard to trigger' },
  needBothHands: { zh: '该手势需要双手入镜', en: 'This gesture needs both hands in view' },
  yourTurn: { zh: '你的回合', en: 'Your Turn' },
  enemyTurn: { zh: '敌方回合', en: 'Enemy Turn' },
  castACard: { zh: '点一张卡牌并对镜头做出手势', en: 'Pick a card and perform its gesture' },
  defend: { zh: '防御（跳过回合，伤害减半）', en: 'Defend (skip, halve damage)' },
  defended: { zh: '防御！伤害减半', en: 'Defended! Damage halved' },
  blocked: { zh: '结界格挡！', en: 'Blocked!' },
  critChance: { zh: '暴击机会', en: 'CRIT CHANCE' },
  critSentence: { zh: '限时内依次做出这 3 个手势，伤害翻倍！', en: 'Perform these 3 signs in time — double damage!' },
  critSuccess: { zh: '暴击！伤害翻倍！', en: 'CRIT! Double damage!' },
  critFail: { zh: '暴击机会错失…', en: 'Crit chance missed…' },
  effective: { zh: '克制！×1.5', en: 'Super effective! ×1.5' },
  weak: { zh: '效果不佳… ×0.75', en: 'Not very effective… ×0.75' },
  deckNote: { zh: '卡组构成：今日所学优先 + 往日词汇复习', en: 'Deck: today\'s words first + review of past words' },
  handNote: { zh: '手牌 3 张，打出一张即补一张新牌', en: 'Hand of 3 — playing a card draws a new one' },
  boonTitle: { zh: '战斗胜利！选择一项祝福', en: 'Victory! Choose a boon' },
  encTitle: { zh: '林间奇遇', en: 'Encounter' },
  encHeal: { zh: '帮助居民成功，回复 20 生命', en: 'Villager aided — restore 20 HP' },
  encBoon: { zh: '善缘达成，获得加成', en: 'Kindness repaid — boon gained' },
  endRun: { zh: '结束冒险', en: 'End Run' },
  elemFire: { zh: '火', en: 'Fire' },
  elemWater: { zh: '水', en: 'Water' },
  elemGrass: { zh: '草', en: 'Grass' },
  resetProgress: { zh: '重置进度', en: 'Reset Progress' },
  resetConfirm: { zh: '确定要清空全部进度吗？（解锁词汇、等级、连续学习、成就都会清空，不可恢复）', en: 'Clear ALL progress? (unlocked words, level, streak and achievements will be wiped. Cannot be undone.)' },
  resetDone: { zh: '进度已重置', en: 'Progress reset' },

  // 首页
  homeTagline: { zh: '以手为言，以印为咒 —— 结界师的修行之旅', en: 'Speak with your hands, weave spells as seals' },
  startAdventure: { zh: '开始冒险', en: 'Start Adventure' },
  academy: { zh: '手语训练营', en: 'Sign Academy' },
  coop: { zh: '双人合作', en: 'Co-op' },
  codex: { zh: '手语图鉴', en: 'Sign Codex' },
  daily: { zh: '每日挑战', en: 'Daily Challenge' },
  streakRecord: { zh: '连续学习', en: 'Streak' },
  camStatus: { zh: '摄像头', en: 'Camera' },
  camOk: { zh: '已就绪', en: 'Ready' },
  camOff: { zh: '未连接', en: 'Offline' },
  camChecking: { zh: '检测中…', en: 'Checking…' },
  achievements: { zh: '成就徽章', en: 'Achievements' },
  dailyDoneToday: { zh: '今日已完成', en: 'Done today' },
  dailyIntro: { zh: '完成 3 次结印挑战，获得额外经验', en: 'Cast 3 signs for bonus XP' },
  dailyNeed: { zh: '先在训练营解锁至少 3 个词汇再来挑战吧', en: 'Unlock at least 3 signs in the Academy first' },
  dailyStep: { zh: '挑战', en: 'Trial' },
  dailyComplete: { zh: '每日挑战完成！', en: 'Daily challenge complete!' },

  // 训练营
  academyTitle: { zh: '手语训练营', en: 'Sign Academy' },
  academySub: { zh: '在进入遗迹之前，先掌握结界师的手势语言', en: 'Master the seal-keeper\'s language before the ruins' },
  practice: { zh: '练习', en: 'Practice' },
  unlockedTag: { zh: '已解锁卡牌', en: 'Card unlocked' },
  mastery: { zh: '掌握度', en: 'Mastery' },
  practiceCount: { zh: '练习次数', en: 'Practice count' },
  lastPractice: { zh: '最近练习', en: 'Last practice' },
  never: { zh: '从未', en: 'Never' },
  actionBreakdown: { zh: '动作分解', en: 'Breakdown' },
  skillCard: { zh: '技能卡牌', en: 'Skill Card' },
  skillEffect: { zh: '技能效果', en: 'Skill effect' },
  step: { zh: '步骤', en: 'Step' },
  imitate: { zh: '对镜头模仿并结印', en: 'Imitate to the camera and cast' },
  demoNote: { zh: '演示动画为示意参考', en: 'Demo animation is illustrative' },
  practiceDone: { zh: '练习完成！技能卡牌已解锁', en: 'Practice complete! Skill card unlocked' },

  // 冒险
  runTitle: { zh: '遗迹探索', en: 'Ruin Run' },
  runIntro: { zh: '每次进入遗迹，命运将从你学过的所有词汇中随机组卡（今日所学优先）', en: 'Each run builds a pool from ALL learned words (today\'s first)' },
  runDeck: { zh: '起手手牌', en: 'Starting Hand' },
  runNeed: { zh: '至少解锁 3 个手语词汇才能进入遗迹。先去训练营学习吧。', en: 'Unlock at least 3 signs first. Visit the Academy.' },
  hp: { zh: '生命', en: 'HP' },
  enemy: { zh: '敌人', en: 'Enemy' },
  floor: { zh: '关卡', en: 'Floor' },
  time: { zh: '剩余时间', en: 'Time' },
  combo: { zh: '连击', en: 'Combo' },
  challenge: { zh: '当前挑战', en: 'Current Challenge' },
  comboStep: { zh: '组合第二段', en: 'Combo step 2' },
  castPrompt: { zh: '使用', en: 'Cast' },
  comboPrompt: { zh: '依次结印', en: 'Cast in order' },
  comboCast: { zh: '组合技能释放！', en: 'Combo released!' },
  battleWin: { zh: '战斗胜利！', en: 'Victory!' },
  runClear: { zh: '你带着收获撤离了遗迹', en: 'You left the ruins with your spoils' },
  runFail: { zh: '结界尚未修复……', en: 'The seal is not yet restored…' },
  runFailHint: { zh: '没有惩罚，随时可以重新挑战', en: 'No penalty — you can retry anytime' },
  reward: { zh: '奖励', en: 'Rewards' },
  nextNode: { zh: '前往下一处', en: 'Proceed' },

  doorTitle: { zh: '遗迹机关', en: 'Ancient Mechanism' },
  doorDesc: { zh: '石门上的符文低语着指引，按顺序结印即可开启', en: 'Runes whisper the order — cast in sequence to open' },
  doorOpen: { zh: '石门缓缓开启……', en: 'The stone door grinds open…' },
  npcTitle: { zh: '遗迹住民', en: 'Ruins Dweller' },
  chestTitle: { zh: '封印宝箱', en: 'Sealed Chest' },
  chestDesc: { zh: '宝箱被手势封印，结印即可解锁', en: 'Sealed by a gesture — cast to unlock' },
  rescueTitle: { zh: '救援请求', en: 'Cry for Help' },
  nodeClear: { zh: '事件完成', en: 'Event cleared' },
  chooseReply: { zh: '选择正确的回应并结印', en: 'Choose the right reply and cast it' },
  correct: { zh: '正确！', en: 'Correct!' },
  wrongReply: { zh: '对方露出疑惑的神情，再想想', en: 'They look puzzled — think again' },

  // 合作
  coopTitle: { zh: '双子封印 · 双人合作', en: 'Twin Seal · Co-op' },
  coopIntro: {
    zh: '同一台电脑轮流使用摄像头。玩家 A 看到开启石门的结印顺序，玩家 B 负责复现结印。A 通过结印传递信息，B 依据信号记录开门。',
    en: 'Take turns on one camera. Player A sees the seal order, Player B reproduces it from the signal log.',
  },
  playerA: { zh: '玩家 A · 传讯者', en: 'Player A · Sender' },
  playerB: { zh: '玩家 B · 开门者', en: 'Player B · Opener' },
  coopPhaseA: { zh: '阶段一：A 依次传达 3 个结印', en: 'Phase 1: A transmits 3 signs in order' },
  coopPhaseB: { zh: '阶段二：B 依据记录依次复现结印', en: 'Phase 2: B reproduces the signs from the log' },
  signalLog: { zh: '信号记录', en: 'Signal Log' },
  transmit: { zh: '传达', en: 'Transmit' },
  coopWin: { zh: '石门开启！双子封印修复！', en: 'The door opens! Twin Seal restored!' },
  switchRole: { zh: '交换操作者', en: 'Switch operator' },
  coopConfirmSwitch: { zh: '请将摄像头前的操作者换为', en: 'Switch the operator in front of the camera to' },

  // 图鉴
  codexTitle: { zh: '手语图鉴', en: 'Sign Codex' },
  codexSub: { zh: '记录你掌握的每一个手势', en: 'Every gesture you have mastered' },
  catTitle: { zh: '词库目录 · 待补充动作', en: 'Catalog · Motion Pending' },
  catNote: {
    zh: '以下词条选自日常用语规划词表，将依据《国家通用手语词典》（国家通用手语标准）逐步校对录入动作数据。校对完成前标注「待补充」：不虚构手势、不可练习、不参与游戏识别。',
    en: 'Entries below come from our daily-vocabulary roadmap. Motion data will be added progressively per the National Common Sign Language Dictionary (official CSL standard). Until verified they are marked "Pending": no invented gestures, not practicable, excluded from in-game recognition.',
  },
  pendingTag: { zh: '待补充', en: 'Pending' },
  pendingHint: { zh: '⏳ 动作数据校对中，暂不可练习/出战', en: '⏳ Motion data under review — not yet practicable' },
  sceneTag: { zh: '游戏场景', en: 'Game Scene' },
  comboPlanTag: { zh: '组合技', en: 'Combo' },
  academyPendingNote: {
    zh: '带 ⏳ 的词条动作数据正依据《国家通用手语词典》校对中：不虚构手势、暂不可练习；校对完成后即可解锁练习与出战。',
    en: '⏳ entries are being verified against the National CSL Dictionary: no invented gestures, not practicable yet; they unlock once verified.',
  },
  reviewHint: { zh: '建议复习：在下次关卡中该词出现频率会提升', en: 'Review suggested: this word will appear more in runs' },
  masteredWell: { zh: '掌握良好', en: 'Well mastered' },
  lockedSign: { zh: '尚未解锁', en: 'Locked' },
  lockedHint: { zh: '前往训练营学习解锁', en: 'Learn it in the Academy' },

  // 战斗场景内文案
  enemyAttack: { zh: '敌方来袭！', en: 'Enemy attack!' },
  pacified: { zh: '敌意平息', en: 'Pacified' },
  summonJoin: { zh: '猫影加入战斗！', en: 'Cat ally joins!' },
  deckEmpty: { zh: '卡牌不足', en: 'Not enough cards' },
};

export type Lang = 'zh' | 'en';
const Ctx = createContext<(k: string) => string>((k) => k);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const lang = useStore((s) => s.lang);
  const t = (k: string) => DICT[k]?.[lang] ?? k;
  return <Ctx.Provider value={t}>{children}</Ctx.Provider>;
}

export function useT() {
  return useContext(Ctx);
}

/** 取双语字段 */
export function pick(lang: Lang, v: { zh: string; en: string }) {
  return v[lang];
}
export function useLang() {
  return useStore((s) => s.lang);
}
export function usePick() {
  const lang = useStore((s) => s.lang);
  return (v: { zh: string; en: string }) => v[lang];
}
