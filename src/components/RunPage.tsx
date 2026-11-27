import { useCallback, useEffect, useRef, useState } from 'react';
import { useT, usePick, useLang } from '../i18n';
import { SIGN_MAP, SignDef, ELEMENT_OF, ELEM_INFO, effMul, Elem } from '../data/signs';
import { generateRun, drawPool, RunNode, RunBoons, EMPTY_BOONS, rollBoonChoices, BoonKind, BOON_DEFS } from '../logics/run';
import { useStore } from '../store';
import { mountGame, unmountGame, fxSetEnemy, fxEnemyHurt, fxPlayerHurt, fxPacify, fxSummon } from '../game/BattleScene';
import CameraPanel from './CameraPanel';
import { toast } from '../ui';

const ENEMY_DMG = 10;
const CRIT_TIME = 20;
const CRIT_RATE = 0.25;

type Phase = 'intro' | 'playing' | 'cleared' | 'failed';
type Turn = 'player' | 'enemy';

interface BattleState {
  enemyHp: number;
  enemyMax: number;
  playerHp: number;
  shield: boolean;
  pacify: number; // 剩余削弱次数
  summon: boolean;
}

export default function RunPage() {
  const t = useT();
  const pick = usePick();
  const lang = useLang();
  const s = useStore();

  const [phase, setPhase] = useState<Phase>('intro');
  const [pool, setPool] = useState<string[]>([]); // 本局抽卡池
  const [hand, setHand] = useState<string[]>([]); // 当前手牌（3 张）
  const playedRef = useRef<string[]>([]); // 已打出的牌（池空时回收再洗）
  const poolRef = useRef<string[]>([]);
  const [nodes, setNodes] = useState<RunNode[]>([]);
  const [nodeIdx, setNodeIdx] = useState(0);
  const [xpGained, setXpGained] = useState(0);

  // 回合与行动
  const [turn, setTurn] = useState<Turn>('player');
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [battleWon, setBattleWon] = useState(false);
  const [activeCard, setActiveCard] = useState<string | null>(null); // 正在结印的卡
  const [comboStep, setComboStep] = useState(0); // 组合技进度
  const [defending, setDefending] = useState(false);
  const [crit, setCrit] = useState<{ seq: string[]; idx: number; left: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [boons, setBoons] = useState<RunBoons>({ ...EMPTY_BOONS });
  const [boonChoices, setBoonChoices] = useState<{ kind: BoonKind; label: { zh: string; en: string }; icon: string }[] | null>(null);
  const runHpRef = useRef(100); // 跨节点持续生命（无尽模式）

  // 非战斗事件
  const [reqIdx, setReqIdx] = useState(0);
  const [npcSolved, setNpcSolved] = useState(false);
  const [npcWrong, setNpcWrong] = useState<string | null>(null);

  const gameRef = useRef<HTMLDivElement>(null);
  const battleRef = useRef<BattleState | null>(null);
  battleRef.current = battle;
  const critRef = useRef(crit);
  critRef.current = crit;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const defendingRef = useRef(false);
  const boonsRef = useRef<RunBoons>(boons);
  boonsRef.current = boons;
  const handRef = useRef(hand);
  handRef.current = hand;

  const node = nodes[nodeIdx];

  // 战斗内生命实时同步到跨节点生命
  useEffect(() => {
    if (battle) runHpRef.current = battle.playerHp;
  }, [battle]);

  // ---- 挂载 Phaser ----
  useEffect(() => {
    if (phase === 'playing' && gameRef.current) {
      mountGame(gameRef.current);
      return () => unmountGame();
    }
  }, [phase]);

  const startRun = () => {
    const p = drawPool(s.unlocked, s.mastery);
    if (p.length < 3) {
      toast(t('runNeed'));
      return;
    }
    setPool(p.slice(3));
    poolRef.current = p.slice(3);
    setHand(p.slice(0, 3));
    playedRef.current = [];
    setBoons({ ...EMPTY_BOONS });
    setBoonChoices(null);
    runHpRef.current = 100;
    setNodes(generateRun(p));
    setNodeIdx(0);
    setXpGained(0);
    setPhase('playing');
  };

  // 打出一张手牌后：未打出的手牌保留，从池中补一张新牌；池空则回收已打出的牌重洗
  const consumeCard = (id: string) => {
    playedRef.current.push(id);
    let p = poolRef.current;
    if (p.length === 0 && playedRef.current.length > 0) {
      p = [...playedRef.current];
      playedRef.current = [];
      for (let i = p.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
      }
    }
    const next = p[0];
    poolRef.current = next ? p.slice(1) : [];
    setPool(poolRef.current);
    setHand((h) => [...h.filter((x) => x !== id), ...(next ? [next] : [])]);
  };

  // ---- 进入节点初始化 ----
  useEffect(() => {
    if (phase !== 'playing' || !node) return;
    setReqIdx(0);
    setComboStep(0);
    setBusy(false);
    setNpcSolved(false);
    setNpcWrong(null);
    setBattleWon(false);
    setActiveCard(null);
    setCrit(null);
    setDefending(false);
    if (node.kind === 'battle') {
      // 回合制：敌人血量按平均单卡伤害 × 3.5 估算 → 约 4 回合内可通关
      const total = node.requires.reduce((acc, id) => acc + (SIGN_MAP[id]?.skill.power ?? 10), 0) + (node.combo?.power ?? 0);
      const avg = total / Math.max(1, node.requires.length + (node.combo ? 1 : 0));
      const max = Math.max(40, Math.round(avg * 3.5));
      const playerMax = 100 + boons.maxHp;
      setBattle({ enemyHp: max, enemyMax: max, playerHp: Math.min(runHpRef.current, playerMax), shield: false, pacify: 0, summon: false });      if (node.enemy) fxSetEnemy(node.enemy.tint);
      setTurn('player');
      rollCrit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodeIdx, phase]);

  // ---- 暴击机会：优先从当前手牌抽 3 个词组成一句话 ----
  const rollCrit = () => {
    const src = handRef.current.length >= 3 ? [...handRef.current] : [...useStore.getState().unlocked];
    if (Math.random() < CRIT_RATE && src.length >= 3) {
      const seq: string[] = [];
      while (seq.length < 3 && src.length) seq.push(src.splice(Math.floor(Math.random() * src.length), 1)[0]);
      setCrit({ seq, idx: 0, left: CRIT_TIME });
    } else {
      setCrit(null);
    }
  };

  // ---- 暴击倒计时 ----
  useEffect(() => {
    if (!crit || turn !== 'player') return;
    const iv = setInterval(() => {
      const c = critRef.current;
      if (!c) return;
      if (c.left <= 1) {
        setCrit(null);
        toast(t('critFail'), '💤');
        endPlayerTurn(true);
        return;
      }
      setCrit({ ...c, left: c.left - 1 });
    }, 1000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crit?.seq, turn]);

  // ---- 玩家回合结束 → 敌方回合 ----
  const endPlayerTurn = useCallback((skipRoll = false) => {
    setActiveCard(null);
    setBusy(true);
    setTimeout(() => {
      setTurn('enemy');
      setTimeout(() => {
        const b = battleRef.current;
        if (!b) return;
        const nb: BattleState = { ...b };
        // 猫影追击
        if (nb.summon && nb.enemyHp > 0) {
          nb.enemyHp = Math.max(0, nb.enemyHp - 4);
        }
        // 敌人行动（越深入伤害略增，祝福的防御可减免）
        if (nb.enemyHp > 0) {
          fxPlayerHurt();
          if (nb.shield) {
            nb.shield = false;
            toast(t('blocked'), '🛡️');
          } else {
            let dmg = Math.max(3, ENEMY_DMG + Math.min(6, Math.floor(nodeIdx / 3)) - boonsRef.current.def);
            if (nb.pacify > 0) {
              dmg = Math.max(2, dmg - 6);
              nb.pacify -= 1;
            }
            if (defendingRef.current) {
              dmg = Math.ceil(dmg / 2);
              toast(t('defended'), '🛡️');
            }
            nb.playerHp = Math.max(0, nb.playerHp - dmg);
          }
        }
        setBattle(nb);
        setDefending(false);
        defendingRef.current = false;
        if (nb.playerHp <= 0) {
          setPhase('failed');
          return;
        }
        setTimeout(() => {
          setTurn('player');
          setBusy(false);
          if (!skipRoll) rollCrit();
        }, 800);
      }, 1100);
    }, 500);
  }, [t, nodeIdx]);

  // ---- 前进到下一节点（无尽模式：节点用尽则追加生成新节点）----
  const advanceNode = useCallback(() => {
    if (nodeIdx + 1 < nodes.length) {
      setNodeIdx(nodeIdx + 1);
    } else {
      setNodes((ns) => [...ns, ...generateRun(handRef.current, 3)]);
      setNodeIdx(nodeIdx + 1);
    }
  }, [nodeIdx, nodes]);

  // ---- 选择祝福 ----
  const applyBoon = (kind: BoonKind): string => {
    const nb = { ...boonsRef.current };
    let heal = 0;
    if (kind === 'heal') heal = 12;
    if (kind === 'attack') nb.atk += 4;
    if (kind === 'elemAtk') nb.elemAtk += 0.25;
    if (kind === 'elemResist') nb.elemResist += 0.25;
    if (kind === 'defense') nb.def += 3;
    if (kind === 'maxHp') { nb.maxHp += 10; heal = 10; }
    boonsRef.current = nb;
    setBoons(nb);
    if (heal) runHpRef.current = Math.min(100 + nb.maxHp, runHpRef.current + heal);
    return BOON_DEFS.find((b) => b.kind === kind)?.icon ?? '✨';
  };

  const pickBoon = (kind: BoonKind) => {
    applyBoon(kind);
    setBoonChoices(null);
    advanceNode();
  };

  // ---- 前进到下一节点 ----
  const progressNext = useCallback(() => {
    if (!node) return;
    setXpGained((x) => x + node.rewardXp);
    useStore.getState().addXp(node.rewardXp);
    setTimeout(() => {
      if (node.kind === 'battle') {
        // 打完怪：三选一祝福
        setBoonChoices(rollBoonChoices());
      } else {
        advanceNode();
      }
    }, 1200);
  }, [node, advanceNode]);

  // ---- 敌人被击败 ----
  useEffect(() => {
    if (node?.kind === 'battle' && battle && battle.enemyHp <= 0 && !battleWon && phase === 'playing') {
      setBattleWon(true);
      setCrit(null);
      toast(t('battleWin'), '⚔️');
      progressNext();
    }
  }, [battle, node, battleWon, phase, progressNext, t]);

  // ---- 当前识别目标 ----
  const currentTarget = (): string | null => {
    if (!node || busyRef.current) return null;
    if (node.kind !== 'battle') {
      if (node.kind === 'npc') return npcSolved ? node.requires[0] : null;
      return node.requires[reqIdx] ?? null;
    }
    // 战斗：暴击句优先，其次组合技，其次选中的卡
    if (turn !== 'player') return null;
    if (crit) return crit.seq[crit.idx] ?? null;
    if (node.combo && activeCard === 'combo') return comboStep >= 2 ? null : node.combo.signs[comboStep];
    return activeCard;
  };

  // ---- 结印结果 ----
  const handleResult = useCallback(
    (r: { success: boolean; signId: string; confidence: number }) => {
      if (!node || busyRef.current) return;
      if (!r.success) return;
      setBusy(true);

      // --- 非战斗事件 ---
      if (node.kind !== 'battle') {
        if (node.kind === 'encounter') {
          // 奇遇：帮助居民回血 / 交流获得随机加成
          if (node.encounter?.type === 'healVillager') {
            runHpRef.current = Math.min(100 + boonsRef.current.maxHp, runHpRef.current + 20);
            toast(t('encHeal'), '💖');
          } else {
            const boon = rollBoonChoices()[Math.floor(Math.random() * 3)];
            applyBoon(boon.kind);
            toast(`${t('encBoon')} ${boon.icon} ${lang === 'zh' ? boon.label.zh : boon.label.en}`, '🍀');
          }
          progressNext();
          return;
        }
        if (node.kind === 'npc') {
          progressNext();
          return;
        }
        const nextIdx = reqIdx + 1;
        if (nextIdx >= node.requires.length) {
          if (node.kind === 'door') toast(t('doorOpen'), '🚪');
          progressNext();
        } else {
          setReqIdx(nextIdx);
          setTimeout(() => setBusy(false), 400);
        }
        return;
      }

      // --- 战斗 ---
      const b = battle;
      if (!b) return;
      const nb: BattleState = { ...b };
      const enemyElem: Elem = node.enemy?.element ?? 'water';

      // 暴击句完成：三词连做 → 当前伤害翻倍（取卡组最高伤害卡为基准）
      if (critRef.current) {
        const nextIdx = critRef.current.idx + 1;
        if (nextIdx < critRef.current.seq.length) {
          setCrit({ ...critRef.current, idx: nextIdx });
          setTimeout(() => setBusy(false), 300);
          return;
        }
        setCrit(null);
        const bestBase = Math.max(...hand.map((id) => SIGN_MAP[id]?.skill.power ?? 10));
        const baseElem = ELEMENT_OF[hand.find((id) => SIGN_MAP[id]?.skill.power === bestBase) ?? 'fire'];
        const mul = effMul(baseElem, enemyElem);
        applyDamage(nb, bestBase * 2, mul, 0xffd76a, true);
        useStore.getState().unlockAch('combiner');
        toast(t('critSuccess'), '💥');
        setBattle(nb);
        setTimeout(() => endPlayerTurn(), 600);
        return;
      }

      // 组合技（两段连续结印）
      if (node.combo && activeCard === 'combo') {
        const nextStep = comboStep + 1;
        if (nextStep < 2) {
          setComboStep(nextStep);
          setTimeout(() => setBusy(false), 300);
          return;
        }
        setComboStep(0);
        applyDamage(nb, node.combo.power, 1, node.combo.tint, true);
        const extra = node.combo.extra;
        if (extra === 'shield') nb.shield = true;
        if (extra === 'heal') nb.playerHp = Math.min(100 + boonsRef.current.maxHp, b.playerHp + 40);
        if (extra === 'pacify') { nb.pacify += 2; fxPacify(); toast(t('pacified'), '🕊️'); }
        if (extra === 'summon') { nb.summon = true; fxSummon(); toast(t('summonJoin'), '🐾'); }
        useStore.getState().unlockAch('combiner');
        toast(`${t('comboCast')} ${pick(node.combo.name)}`, node.combo!.icon);
        setBattle(nb);
        setTimeout(() => endPlayerTurn(), 600);
        return;
      }

      // 普通卡牌
      const def = SIGN_MAP[r.signId];
      if (!def) return;
      consumeCard(r.signId); // 打出后离开手牌，补一张新牌
      const atkElem = ELEMENT_OF[r.signId] ?? 'water';
      const mul = effMul(atkElem, enemyElem);
      if (mul > 1) toast(`${t('effective')} ${ELEM_INFO[atkElem].icon}→${ELEM_INFO[enemyElem].icon}`, '⚡');
      if (mul < 1) toast(`${t('weak')} ${ELEM_INFO[atkElem].icon}→${ELEM_INFO[enemyElem].icon}`, '💤');
      applyDamage(nb, def.skill.power, mul, def.skill.tint, false);

      const playerMax = 100 + boonsRef.current.maxHp;
      if (def.skill.type === 'heal') nb.playerHp = Math.min(playerMax, b.playerHp + def.skill.power);
      if (def.skill.type === 'shield') nb.shield = true;
      if (def.skill.type === 'special' && (r.signId === 'hello' || r.signId === 'sorry')) {
        nb.pacify += 2;
        fxPacify();
        toast(t('pacified'), '🕊️');
      }
      if (r.signId === 'cat' && !nb.summon) {
        nb.summon = true;
        fxSummon();
        toast(t('summonJoin'), '🐾');
      }
      setBattle(nb);
      setTimeout(() => endPlayerTurn(), 600);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [node, battle, comboStep, activeCard, reqIdx, hand, t, pick, endPlayerTurn],
  );

  // 伤害结算：攻击加成 + 属性克制倍率（克制/被克均受祝福加成影响）
  function applyDamage(nb: BattleState, power: number, mul: number, tint: number, combo: boolean) {
    const effAdj = Math.max(0.5, mul > 1 ? mul + boonsRef.current.elemAtk : mul < 1 ? mul + boonsRef.current.elemResist : mul);
    const dmg = Math.round((power + boonsRef.current.atk) * effAdj);
    fxEnemyHurt(tint, combo, dmg);
    nb.enemyHp = Math.max(0, nb.enemyHp - dmg);
  }

  // ---- NPC 选择回应 ----
  const chooseReply = (id: string) => {
    if (!node || node.kind !== 'npc') return;
    if (id === node.correct) {
      toast(t('correct'), '✅');
      setNpcWrong(null);
      setNpcSolved(true);
    } else {
      setNpcWrong(id);
      toast(t('wrongReply'), '❓');
    }
  };

  // ================= 渲染 =================
  if (phase === 'intro') {
    const preview = s.unlocked.length >= 3 ? drawPool(s.unlocked, s.mastery).slice(0, 3) : [];
    const todays = preview.filter((id) => {
      const m = s.mastery[id];
      if (!m?.last) return false;
      const d = new Date(m.last);
      const n = new Date();
      return d.toDateString() === n.toDateString();
    });
    return (
      <div className="page run-page">
        <header className="page-head">
          <h2>⚔️ {t('runTitle')}</h2>
          <p className="muted">{t('runIntro')} · {t('deckNote')}</p>
        </header>
        {s.unlocked.length < 3 ? (
          <div className="panel center-panel"><p>{t('runNeed')}</p></div>
        ) : (
          <>
            <h4 className="deck-title">{t('runDeck')} · {t('handNote')}</h4>
            <div className="card-row">
              {preview.map((id) => (
                <SkillCardView key={id} sign={SIGN_MAP[id]} today={todays.includes(id)} />
              ))}
            </div>
            <div className="center">
              <button className="btn gold xl" onClick={startRun}>🜲 {t('start')}</button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (phase === 'cleared' || phase === 'failed') {
    return (
      <div className="page run-page">
        <div className={`end-screen ${phase}`}>
          <h2>{phase === 'cleared' ? '🏛️ ' + t('runClear') : '🌫️ ' + t('runFail')}</h2>
          {phase === 'failed' && <p className="muted">{t('runFailHint')}</p>}
          <p className="xp-big">+{xpGained + (phase === 'cleared' ? 60 : 0)} {t('xp')}</p>
          <div className="center btn-row">
            <button className="btn gold" onClick={startRun}>{t('retry')}</button>
            <button className="btn ghost" onClick={() => setPhase('intro')}>{t('back')}</button>
          </div>
        </div>
      </div>
    );
  }

  if (!node) return null;
  const target = currentTarget();
  const inBattle = node.kind === 'battle';

  return (
    <div className="page run-page playing">
      <div className="scene-wrap" ref={gameRef} />

      {inBattle && battle && (
        <div className="hud-top">
          <div className="hud-cell player-hp">
            <span className="hud-lab">{t('hp')} {boons.atk > 0 && <i className="boon-tag">⚔️+{boons.atk}</i>}{boons.def > 0 && <i className="boon-tag">🏰</i>}{boons.maxHp > 0 && <i className="boon-tag">🧡+{boons.maxHp}</i>}</span>
            <div className="bar red"><div style={{ width: `${(battle.playerHp / (100 + boons.maxHp)) * 100}%` }} /></div>
            <b>{battle.playerHp}/{100 + boons.maxHp}</b>
          </div>
          <div className="hud-cell enemy-hp">
            <span className="hud-lab">
              {node.enemy ? (lang === 'zh' ? node.enemy.zh : node.enemy.en) : t('enemy')}
              {node.enemy && (
                <span className={`elem-badge ${ELEM_INFO[node.enemy.element].css}`}>
                  {ELEM_INFO[node.enemy.element].icon} {lang === 'zh' ? ELEM_INFO[node.enemy.element].zh : ELEM_INFO[node.enemy.element].en}
                </span>
              )}
            </span>
            <div className="bar purple"><div style={{ width: `${(battle.enemyHp / battle.enemyMax) * 100}%` }} /></div>
            <b>{battle.enemyHp}/{battle.enemyMax}</b>
          </div>
          <div className="hud-cell misc">
            <span>{t('floor')} {nodeIdx + 1}/{nodes.length}</span>
            <span className={`turn-flag ${turn}`}>{turn === 'player' ? `▶ ${t('yourTurn')}` : `⏳ ${t('enemyTurn')}`}</span>
            {battle.shield && <span>🛡️</span>}
            {battle.summon && <span>🐾</span>}
            {battle.pacify > 0 && <span>🕊️{battle.pacify}</span>}
          </div>
        </div>
      )}

      <div className="challenge-strip">
        {inBattle && crit && (
          <span className="crit-banner">
            💥 {t('critChance')} · {t('critSentence')} ⏱ {crit.left}s
            <span className="crit-seq">
              {crit.seq.map((id, i) => (
                <span key={`${id}-${i}`} className={`seq-chip tiny ${i < crit.idx ? 'done' : i === crit.idx ? 'cur' : ''}`}>
                  {i < crit.idx ? '✓' : SIGN_MAP[id]?.emoji} {SIGN_MAP[id] && pick(SIGN_MAP[id])}
                </span>
              ))}
            </span>
          </span>
        )}
        {!crit && inBattle && turn === 'player' && !target && (
          <span className="challenge-txt">{t('yourTurn')} — {t('castACard')}</span>
        )}
        {target && !crit && (
          <span className="challenge-txt">
            {t('castPrompt')}「{pick(SIGN_MAP[target])}」
            {node.combo && activeCard === 'combo' && <i className="challenge-word-en">🔗 {t('comboTag')} ({comboStep + 1}/2)</i>}
            <i className="challenge-word-en">{lang === 'zh' ? SIGN_MAP[target].en : SIGN_MAP[target].zh}</i>
          </span>
        )}
        {!inBattle && !target && (
          <span className="challenge-txt">{node.kind === 'door' ? `🚪 ${t('doorTitle')}` : ''}</span>
        )}
      </div>

      {!inBattle && (
        <div className="event-panel">
          {node.kind === 'door' && <h3>🚪 {t('doorTitle')}</h3>}
          {node.kind === 'npc' && <h3>🧝 {t('npcTitle')}</h3>}
          {node.kind === 'chest' && <h3>🎁 {t('chestTitle')}</h3>}
          {node.kind === 'rescue' && <h3>🆘 {t('rescueTitle')}</h3>}
          {node.kind === 'encounter' && <h3>🍀 {t('encTitle')}</h3>}
          {node.npcLine && <p className="npc-line">{lang === 'zh' ? node.npcLine.zh : node.npcLine.en}</p>}
          {node.kind === 'door' && <p className="muted">{t('doorDesc')}</p>}
          {node.kind === 'chest' && <p className="muted">{t('chestDesc')}</p>}
          {node.kind === 'npc' && node.options && !npcSolved && (
            <div className="reply-row">
              {node.options.map((op) => (
                <button key={op} className={`btn reply ${npcWrong === op ? 'wrong' : ''}`} onClick={() => chooseReply(op)}>
                  {SIGN_MAP[op].emoji} {pick(SIGN_MAP[op])}
                </button>
              ))}
            </div>
          )}
          {node.kind === 'npc' && npcSolved && <p className="muted">{t('chooseReply')} ✓</p>}
        </div>
      )}

      <div className="battle-side">
        <CameraPanel
          compact
          target={target}
          hint={
            target
              ? `${pick(SIGN_MAP[target])} · ${SIGN_MAP[target].skill.icon} ${pick(SIGN_MAP[target].skill.name)}${SIGN_MAP[target].steps[lang].length > 0 ? '' : ''}`
              : undefined
          }
          onResult={handleResult}
        />
        {inBattle && turn === 'player' && !crit && !target && (
          <button className="btn ghost defend-btn" onClick={() => { defendingRef.current = true; setDefending(true); endPlayerTurn(); }}>
            🛡️ {t('defend')}
          </button>
        )}
        <button className="btn ghost sm end-run-btn" onClick={() => setPhase('cleared')}>
          ⏹ {t('endRun')}
        </button>
      </div>

      {/* 三选一祝福弹层 */}
      {boonChoices && (
        <div className="boon-overlay">
          <div className="boon-panel">
            <h3>🏆 {t('boonTitle')}</h3>
            <div className="boon-row">
              {boonChoices.map((b) => (
                <button key={b.kind} className="skill-card clickable boon-card" onClick={() => pickBoon(b.kind)}>
                  <span className="sc-icon">{b.icon}</span>
                  <b>{lang === 'zh' ? b.label.zh : b.label.en}</b>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="card-bar">
        {inBattle && turn === 'player'
          ? hand.map((id) => {
              const sg = SIGN_MAP[id];
              const elem = ELEMENT_OF[id];
              const isActive = activeCard === id;
              return (
                <button
                  key={id}
                  className={`skill-card clickable ${isActive ? 'target' : ''}`}
                  onClick={() => { if (!busy && !crit) { setActiveCard(id); setComboStep(0); } }}
                >
                  <div className="sc-top">
                    <span className="sc-icon">{sg.skill.icon}</span>
                    <div>
                      <b>{pick(sg.skill.name)}</b>
                      <i>{pick(sg)} <span className={`elem-badge ${ELEM_INFO[elem].css}`}>{ELEM_INFO[elem].icon}</span></i>
                    </div>
                  </div>
                  <p>{pick(sg.skill.effect)}</p>
                </button>
              );
            })
          : hand.map((id) => (
              <SkillCardView key={id} sign={SIGN_MAP[id]} />
            ))}
        {inBattle && node.combo && turn === 'player' && (
          <button
            className={`skill-card clickable combo ${activeCard === 'combo' ? 'target' : ''}`}
            onClick={() => { if (!busy && !crit) { setActiveCard('combo'); setComboStep(0); } }}
          >
            <div className="sc-top">
              <span className="sc-icon">{node.combo.icon}</span>
              <div>
                <b>{pick(node.combo.name)}</b>
                <i>🔗 {t('comboTag')}</i>
              </div>
            </div>
            <p>{pick(node.combo.desc)}</p>
          </button>
        )}
      </div>
    </div>
  );
}

export function SkillCardView({ sign, today }: { sign: SignDef; today?: boolean }) {
  const pick = usePick();
  if (!sign) return null;
  const elem = ELEMENT_OF[sign.id];
  return (
    <div className="skill-card" style={{ ['--tint' as any]: `#${sign.skill.tint.toString(16).padStart(6, '0')}` }}>
      {today && <span className="today-tag">{'今日'}</span>}
      <div className="sc-top">
        <span className="sc-icon">{sign.skill.icon}</span>
        <div>
          <b>{pick(sign.skill.name)}</b>
          <i>{pick(sign)} <span className={`elem-badge ${ELEM_INFO[elem].css}`}>{ELEM_INFO[elem].icon}</span></i>
        </div>
      </div>
      <p>{pick(sign.skill.effect)}</p>
    </div>
  );
}
