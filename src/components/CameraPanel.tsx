import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useT, useLang } from '../i18n';
import { extractFrame, Hist, MATCHERS, MATCH_THRESHOLD, SUSTAIN_FRAMES, COOLDOWN_MS, FrameFeat, FaceAnchor, HandFeat, Matcher, getSeqMatchers, faceZone, ZONE_Y } from '../logics/recognition';
import { SIGN_MAP } from '../data/signs';
import { SOURCED_SPECS } from '../data/sourcedSpecs';

/**
 * 摄像头面板 + 实时手势识别
 * - MediaPipe 手部关键点 → 特征提取 → 目标词匹配器评分，连续达标帧后直接触发技能
 * - 无需按空格：对镜头做出手势即可
 * - 摄像头/模型不可用时降级为手动结印按钮，保证可玩
 */
export interface CastResult {
  signId: string;
  success: boolean;
  confidence: number;
}
interface Props {
  target: string | null; // 目标词 id；null 为待机
  hint?: string;
  onResult?: (r: CastResult) => void;
  compact?: boolean;
  label?: string;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

/** 手势规格 → 改进建议文案（双语） */
type Bi = { zh: string; en: string };
const SHAPE_HINT: Record<string, Bi> = {
  fist: { zh: '握拳', en: 'make a fist' },
  thumb: { zh: '竖起拇指', en: 'thumb up' },
  thumbIndex: { zh: '拇指食指捏合', en: 'pinch thumb and index' },
  index: { zh: '只伸出食指', en: 'index finger only' },
  flat: { zh: '五指并拢平伸', en: 'flat hand, fingers together' },
  open: { zh: '五指张开', en: 'open hand, fingers spread' },
  claw: { zh: '五指微曲如爪', en: 'fingers curved like a claw' },
  cupped: { zh: '手掌微曲成杯状', en: 'hand cupped like a bowl' },
  pointTwo: { zh: '食中二指并拢伸直', en: 'index+middle together' },
  V: { zh: '食中二指张开成 V', en: 'index+middle in a V' },
  twoFists: { zh: '双手握拳', en: 'both fists' },
  twoFlat: { zh: '双手平伸并拢', en: 'both hands flat' },
  twoOpen: { zh: '双手五指张开', en: 'both hands open' },
  twoIndex: { zh: '双手食指伸出', en: 'both index fingers out' },
  fingertipRoof: { zh: '双手指尖搭成屋顶状', en: 'fingertips touching like a roof' },
};
const ZONE_HINT: Record<string, Bi> = {
  forehead: { zh: '额头前', en: 'at the forehead' },
  temple: { zh: '太阳穴旁', en: 'beside the temple' },
  eye: { zh: '眼睛前方', en: 'in front of the eyes' },
  nose: { zh: '鼻子前方', en: 'in front of the nose' },
  mouth: { zh: '嘴边', en: 'beside the mouth' },
  chin: { zh: '下巴处', en: 'at the chin' },
  cheek: { zh: '脸颊旁', en: 'beside the cheek' },
  ear: { zh: '耳朵旁', en: 'beside the ear' },
  chest: { zh: '胸前', en: 'at the chest' },
  heart: { zh: '心口处', en: 'at the heart' },
  shoulder: { zh: '肩膀处', en: 'at the shoulder' },
  waist: { zh: '腰间', en: 'at the waist' },
  belly: { zh: '腹部前方', en: 'at the belly' },
  head: { zh: '头顶', en: 'above the head' },
  up: { zh: '头顶上方（举高）', en: 'raised overhead' },
  neutral: { zh: '体前自然位置', en: 'naturally in front of the body' },
  front: { zh: '身体正前方', en: 'straight ahead of the body' },
  side: { zh: '身体侧面', en: 'at your side' },
};
const MOTION_HINT: Record<string, Bi> = {
  still: { zh: '保持不动', en: 'hold still' },
  tap2: { zh: '轻点两下', en: 'tap twice' },
  tapOnce: { zh: '轻点一下', en: 'tap once' },
  shakeX2: { zh: '左右摆动', en: 'shake left-right' },
  shakeY2: { zh: '上下摆动', en: 'shake up-down' },
  moveUp: { zh: '向上移动', en: 'move upward' },
  moveDown: { zh: '向下移动', en: 'move downward' },
  moveOut: { zh: '向外推出', en: 'push outward' },
  rotate: { zh: '转动手腕', en: 'rotate the wrist' },
  rub: { zh: '来回轻搓', en: 'rub back and forth' },
  bounce2: { zh: '上下点动', en: 'bounce up and down' },
  circle: { zh: '画一个圈', en: 'draw a circle' },
  flipUp: { zh: '翻掌向上', en: 'flip palm up' },
  cross: { zh: '交叉/靠拢', en: 'cross or bring together' },
  approach: { zh: '向内收回', en: 'draw inward' },
};
const SPEC_MAP = new Map(SOURCED_SPECS.map((s) => [s.id, s]));

// ---- 实时诊断辅助：把"实际做的"与"标准要求"逐项对比，生成具体纠正指令 ----
type Lang = 'zh' | 'en';
const FINGER_NAMES_ZH = ['拇指', '食指', '中指', '无名指', '小指'];
const FINGER_NAMES_EN = ['thumb', 'index', 'middle', 'ring', 'pinky'];

function fingersDesc(h: HandFeat, lang: Lang): string {
  const names = lang === 'zh' ? FINGER_NAMES_ZH : FINGER_NAMES_EN;
  const up = h.fingers.map((v, i) => (v ? names[i] : null)).filter(Boolean) as string[];
  if (!up.length) return lang === 'zh' ? '没有手指伸出' : 'no fingers extended';
  return lang === 'zh' ? `伸出了${up.join('、')}（共 ${up.length} 根）` : `extended ${up.join(' + ')} (${up.length})`;
}

/** 手形纠正：不满足时返回"你现在是 X，要求是 Y" */
function shapeDiag(shape: string, h: HandFeat, lang: Lang): string | null {
  const now = fingersDesc(h, lang);
  const bad = (zhNow: string, zhReq: string, enNow: string, enReq: string) =>
    lang === 'zh' ? `❌ 手形：${zhReq}——你现在是${zhNow}` : `❌ Handshape: ${enReq} — now ${enNow}`;
  switch (shape) {
    case 'fist': return h.count <= 1 && !h.fingers[0] ? null : bad(now, '握成拳头（手指全部收拢）', now, 'make a fist (all fingers closed)');
    case 'thumb': return h.fingers[0] && h.count === 1 ? null : bad(now, '只竖起大拇指，其余手指收拢', now, 'thumb up only, other fingers closed');
    case 'thumbIndex': return h.fingers[0] && h.fingers[1] && h.count === 2 ? null : bad(now, '拇指和食指捏合，其余收拢', now, 'pinch thumb+index, others closed');
    case 'index': return h.fingers[1] && h.count === 1 ? null : bad(now, '只伸直食指，其余手指收拢', now, 'index finger only, others closed');
    case 'flat': return h.count >= 3 ? null : bad(now, '五指并拢伸直成手掌', now, 'flat hand, fingers together');
    case 'open': return h.count >= 4 ? null : bad(now, '五指全部张开', now, 'all five fingers spread');
    case 'claw': return h.count >= 3 ? null : bad(now, '五指微曲如爪', now, 'fingers curved like a claw');
    case 'cupped': return h.count >= 2 ? null : bad(now, '手掌微曲成杯状', now, 'hand cupped like a bowl');
    case 'pointTwo': return h.fingers[1] && h.fingers[2] ? null : bad(now, '食指和中指并拢伸直', now, 'index+middle together straight');
    case 'V': return h.fingers[1] && h.fingers[2] && h.count === 2 ? null : bad(now, '食指中指张开成 V', now, 'index+middle in a V');
    case 'twoFists': return h.count <= 1 ? null : bad(now, '双手都握成拳头', now, 'both hands as fists');
    case 'twoFlat': return h.count >= 3 ? null : bad(now, '双手五指并拢平伸', now, 'both hands flat');
    case 'twoOpen': return h.count >= 3 ? null : bad(now, '双手五指张开', now, 'both hands open');
    case 'twoIndex': return h.fingers[1] ? null : bad(now, '两只手各伸直食指', now, 'both hands index finger only');
    case 'fingertipRoof': return h.count >= 2 ? null : bad(now, '双手指尖相抵搭成屋顶状', now, 'fingertips touching like a roof');
    default: return null;
  }
}

/** 位置纠正：手当前在目标区间的哪个方向、差多少个头高 */
function zoneDiag(zone: string, f: FrameFeat, zoneName: Bi, lang: Lang): string | null {
  const hs = f.hands;
  if (!hs.length) return null;
  const avgY = hs.length === 2 ? (hs[0].y + hs[1].y) / 2 : hs[0].y;
  const [lo, hi] = (f.face && faceZone(zone, f.face)) ?? ZONE_Y[zone] ?? [0.15, 0.95];
  if (avgY >= lo && avgY <= hi) return null;
  const hgt = f.face ? Math.max(0.05, f.face.chin - f.face.top) : 0.3;
  const tooLow = avgY > hi;
  const off = tooLow ? avgY - hi : lo - avgY;
  const offTxt = lang === 'zh' ? `，差约 ${(off / hgt).toFixed(1)} 个头高` : `, ~${(off / hgt).toFixed(1)} head-heights off`;
  const dir = tooLow
    ? (lang === 'zh' ? '手要抬高' : 'raise your hand')
    : (lang === 'zh' ? '手要放低' : 'lower your hand');
  const pos = lang === 'zh'
    ? `当前位于目标的${tooLow ? '下方' : '上方'}${offTxt}`
    : `currently ${tooLow ? 'below' : 'above'} the target${offTxt}`;
  return `❌ 位置：${dir}——目标区域是「${zoneName[lang]}」（${pos}）`;
}

/** 动作纠正：引用实测数据（摆动次数/移动幅度） */
function motionDiag(motion: string, h: Hist, lang: Lang): string | null {
  const n = (v: number) => (lang === 'zh' ? `${v} 次` : `${v} time(s)`);
  switch (motion) {
    case 'still': return h.speed() < 0.02 ? null : (lang === 'zh' ? '❌ 动作：保持手势静止不要晃动——刚才手的移动幅度偏大' : '❌ Motion: hold still — detected movement');
    case 'tap2': { const c = h.oscY(); return c >= 2 ? null : (lang === 'zh' ? `❌ 动作：需要向目标位置上下轻点 2 次——刚才只检测到${n(c)}` : `❌ Motion: tap twice — detected ${n(c)}`); }
    case 'tapOnce': return h.speed() < 0.025 ? null : (lang === 'zh' ? '❌ 动作：轻轻点一下即可，动作放慢' : '❌ Motion: tap once gently, slow down');
    case 'shakeX2': { const c = h.oscX(); return c >= 2 ? null : (lang === 'zh' ? `❌ 动作：需要左右摆动 2 次以上——刚才只检测到${n(c)}` : `❌ Motion: shake left-right ×2 — detected ${n(c)}`); }
    case 'shakeY2': { const c = h.oscY(); return c >= 2 ? null : (lang === 'zh' ? `❌ 动作：需要上下摆动 2 次以上——刚才只检测到${n(c)}` : `❌ Motion: shake up-down ×2 — detected ${n(c)}`); }
    case 'moveUp': return h.rise() > 0.02 ? null : (lang === 'zh' ? '❌ 动作：手掌需要明显向上移动一段距离——刚才检测不到上移' : '❌ Motion: move hand upward clearly');
    case 'moveDown': return h.rise() < -0.02 ? null : (lang === 'zh' ? '❌ 动作：手掌需要明显向下移动——刚才检测不到下移' : '❌ Motion: move hand downward clearly');
    case 'moveOut': return h.speed() > 0.015 ? null : (lang === 'zh' ? '❌ 动作：手掌需要向外/向前移动——刚才动作幅度太小' : '❌ Motion: move outward, larger movement');
    case 'rotate': return h.speed() > 0.02 ? null : (lang === 'zh' ? '❌ 动作：需要转动手腕——刚才几乎静止' : '❌ Motion: rotate the wrist');
    case 'rub': { const c = h.oscY('ty'); return c >= 2 ? null : (lang === 'zh' ? `❌ 动作：拇指尖需要来回捻搓——刚才只检测到${n(c)}` : `❌ Motion: rub thumb-tip — detected ${n(c)}`); }
    case 'bounce2': { const c = h.oscY(); return c >= 1 ? null : (lang === 'zh' ? '❌ 动作：手掌需要上下点动' : '❌ Motion: bounce the hand'); }
    case 'circle': return h.speed() > 0.02 ? null : (lang === 'zh' ? '❌ 动作：需要在空中画一个圈——刚才几乎静止' : '❌ Motion: draw a circle in the air');
    case 'flipUp': return h.rise() > 0.01 ? null : (lang === 'zh' ? '❌ 动作：手掌需要翻转向上/向上抬起' : '❌ Motion: flip palm up');
    case 'cross': return h.oscX() >= 1 ? null : (lang === 'zh' ? '❌ 动作：手指需要交叉/相互靠拢' : '❌ Motion: cross / bring fingers together');
    default: return null;
  }
}
const RECAST_WINDOW_MS = 2600; // 重新识别窗口时长
const ROUND_MS = 6000; // 自动识别轮次时长（限时出结果）

/** 连续化评分：匹配器阶梯分 + 在场率/稳定度连续微调，让置信度随动作细节平滑变化 */
function refine(base: number, h: Hist): number {
  if (base <= 0) return 0;
  const frames = h.frames;
  if (!frames.length) return base;
  const presence = frames.filter((f) => f.hands.length > 0).length / frames.length;
  const stability = Math.max(0, 1 - h.speed() * 35);
  return Math.min(99, base + presence * 3 + stability * 3);
}

export default function CameraPanel({ target, hint, onResult, compact, label }: Props) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [camState, setCamState] = useState<'loading' | 'ok' | 'off'>('loading');
  const [camMsg, setCamMsg] = useState('');
  const [tracking, setTracking] = useState(false);
  const [outcome, setOutcome] = useState<CastResult | null>(null);
  const [manualPending, setManualPending] = useState<number | null>(null); // 手动结印待确认置信度（识别窗口最高分）
  const [manualDemo, setManualDemo] = useState(false); // 无识别数据时的演示兜底标记
  const [recastActive, setRecastActive] = useState(false); // 正在重新识别（窗口期）
  const [adviceOpen, setAdviceOpen] = useState(false); // 手势改进建议面板
  const recastUntilRef = useRef(0);
  const peakRef = useRef(0);
  const lastFeatRef = useRef<FrameFeat | null>(null);
  const trackingRef = useRef(false);
  const [match, setMatch] = useState(0); // 实时匹配度 0-100
  const matchRef = useRef(0);
  const streakRef = useRef(0);
  const cooldownUntil = useRef(0);
  const histRef = useRef(new Hist());
  // 复合词分段识别
  const seqRef = useRef<Matcher[] | null>(null);
  const seqPhaseRef = useRef(0);
  const seqStreakRef = useRef(0);
  const seqScoresRef = useRef<number[]>([]);
  const [seqLen, setSeqLen] = useState(0);
  const [seqPhaseView, setSeqPhaseView] = useState(0);
  // 限时识别轮次：时间到出结果，不让用户陷入"无限识别"
  const [roundActive, setRoundActive] = useState(false);
  const [roundLeft, setRoundLeft] = useState(0);
  const roundUntilRef = useRef(0);
  const roundPeakRef = useRef(0);
  const [failInfo, setFailInfo] = useState<number | null>(null); // 超时未达标：本轮最高分
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const targetRef = useRef(target);
  targetRef.current = target;
  const mpRef = useRef<{ landmarker: any; face?: any; raf: number } | null>(null);
  const faceAnchorRef = useRef<{ a: FaceAnchor; ts: number } | null>(null); // 缓存的人脸锚点（每 3 帧更新，3 秒时效）
  const faceTickRef = useRef(0);
  const lastMatchPub = useRef(0);

  // 目标切换时重置状态，并开启新一轮限时识别
  useEffect(() => {
    streakRef.current = 0;
    setOutcome(null);
    setMatch(0);
    matchRef.current = 0;
    setManualPending(null);
    setManualDemo(false);
    setRecastActive(false);
    setAdviceOpen(false);
    recastUntilRef.current = 0;
    seqRef.current = target ? getSeqMatchers(target) : null;
    seqPhaseRef.current = 0;
    seqStreakRef.current = 0;
    seqScoresRef.current = [];
    setSeqLen(seqRef.current?.length ?? 0);
    setSeqPhaseView(0);
    setFailInfo(null);
    roundUntilRef.current = 0;
    setRoundActive(false);
    if (target) startRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  // 开启一轮限时识别（6 秒）：期间实时评分，时间到出结果
  const startRound = useCallback(() => {
    setOutcome(null);
    setFailInfo(null);
    setManualPending(null);
    setManualDemo(false);
    setAdviceOpen(false);
    if (!trackingRef.current) return; // 无识别数据时不进入轮次，走手动兜底
    roundPeakRef.current = 0;
    roundUntilRef.current = performance.now() + ROUND_MS;
    setRoundActive(true);
    setRoundLeft(ROUND_MS / 1000);
  }, []);

  // ---- 摄像头 + MediaPipe + 识别主循环 ----
  useEffect(() => {
    let stream: MediaStream | null = null;
    let dead = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false });
        if (dead) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCamState('ok');
        startTracking();
      } catch (e: any) {
        if (dead) return;
        setCamState('off');
        setCamMsg(e?.name === 'NotAllowedError' ? t('camDenied') : t('camUnavailable'));
      }
    })();
    return () => {
      dead = true;
      stopTracking();
      stream?.getTracks().forEach((tr) => tr.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startTracking() {
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
      const landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' },
        numHands: 2,
        runningMode: 'VIDEO',
      });
      // 人脸关键点：提供头部锚点（头顶/鼻尖/下巴），位置判定以头部为基准；失败则退回画面比例
      let faceLandmarker: any = null;
      try {
        faceLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task', delegate: 'CPU' },
          numFaces: 1,
          runningMode: 'VIDEO',
          minFaceDetectionConfidence: 0.3, // 放宽：侧脸/俯仰/偏角也能检出头部锚点
          minFacePresenceConfidence: 0.3,
          minTrackingConfidence: 0.3,
        });
      } catch {
        faceLandmarker = null;
      }
      if (!videoRef.current) return;
      setTracking(true);
      trackingRef.current = true;
      if (targetRef.current) startRound(); // 模型就绪后开启首轮限时识别
      const loop = () => {
        const v = videoRef.current;
        const c = canvasRef.current;
        if (!v || !c || v.readyState < 2) {
          mpRef.current!.raf = requestAnimationFrame(loop);
          return;
        }
        const res = landmarker.detectForVideo(v, performance.now());
        // 人脸锚点：每 3 帧检测一次并缓存（人脸移动慢，降频降低推理负担），取 头顶(10)/鼻尖(1)/下巴(152)
        // 锚点带 3 秒时效：脸连续丢失超 3 秒则视为过期，位置判定退回宽区间，避免用过时位置误导判定
        if (mpRef.current?.face && faceTickRef.current++ % 3 === 0) {
          try {
            const fl = mpRef.current.face.detectForVideo(v, performance.now())?.faceLandmarks?.[0];
            if (fl) faceAnchorRef.current = { a: { top: fl[10].y, nose: fl[1].y, chin: fl[152].y }, ts: performance.now() };
          } catch { /* 保留上次锚点 */ }
        }
        const cachedFace = faceAnchorRef.current;
        const face = cachedFace && performance.now() - cachedFace.ts < 3000 ? cachedFace.a : undefined;

        // ---- 关键点可视化 ----
        const ctx = c.getContext('2d')!;
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.save();
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
        for (const lm of res.landmarks ?? []) {
          ctx.strokeStyle = 'rgba(240, 201, 106, 0.85)';
          ctx.lineWidth = 2;
          for (const [a, b] of HAND_CONNECTIONS) {
            ctx.beginPath();
            ctx.moveTo(lm[a].x * c.width, lm[a].y * c.height);
            ctx.lineTo(lm[b].x * c.width, lm[b].y * c.height);
            ctx.stroke();
          }
          ctx.fillStyle = '#ffd76a';
          for (const p of lm) {
            ctx.beginPath();
            ctx.arc(p.x * c.width, p.y * c.height, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();

        // ---- 实时识别 ----
        const tgt = targetRef.current;
        if (tgt) {
          const feat = extractFrame(res, face);
          histRef.current.push(feat);
          lastFeatRef.current = feat;
          const seq = seqRef.current;
          let score = 0;
          const now = performance.now();
          if (seq) {
            // 复合词分段识别：当前段命中（持续达标）后推进到下一段，全段完成即触发
            const curM = seq[seqPhaseRef.current];
            score = feat ? refine(curM(feat, histRef.current), histRef.current) : 0;
            if (score >= MATCH_THRESHOLD) seqStreakRef.current += 1;
            else seqStreakRef.current = Math.max(0, seqStreakRef.current - 1);
            if (seqStreakRef.current >= 4) {
              seqScoresRef.current.push(Math.round(score));
              seqStreakRef.current = 0;
              seqPhaseRef.current += 1;
              if (seqPhaseRef.current >= seq.length) {
                const conf = Math.round(seqScoresRef.current.reduce((a, b) => a + b, 0) / seqScoresRef.current.length);
                seqPhaseRef.current = 0;
                seqScoresRef.current = [];
                setSeqPhaseView(0);
                const r: CastResult = { signId: tgt, success: true, confidence: conf };
                setOutcome(r);
                setManualPending(null);
                roundUntilRef.current = 0;
                setRoundActive(false);
                onResultRef.current?.(r);
              } else {
                setSeqPhaseView(seqPhaseRef.current);
              }
            }
          } else {
            score = feat ? refine(MATCHERS[tgt]?.(feat, histRef.current) ?? 0, histRef.current) : 0;
            // 重新识别窗口：采集窗口内最高分，窗口结束出结果
            if (recastUntilRef.current > 0) {
              if (score > peakRef.current) peakRef.current = score;
              if (now >= recastUntilRef.current) {
                recastUntilRef.current = 0;
                setRecastActive(false);
                setManualPending(Math.round(peakRef.current));
                setManualDemo(false);
                peakRef.current = 0;
              }
            } else if (score >= MATCH_THRESHOLD) streakRef.current += 1;
            else streakRef.current = Math.max(0, streakRef.current - 1);
            if (recastUntilRef.current === 0 && streakRef.current >= SUSTAIN_FRAMES && now >= cooldownUntil.current) {
              streakRef.current = 0;
              cooldownUntil.current = now + COOLDOWN_MS;
              const r: CastResult = { signId: tgt, success: true, confidence: Math.min(99, Math.round(score)) };
              setOutcome(r);
              setManualPending(null);
              roundUntilRef.current = 0;
              setRoundActive(false);
              onResultRef.current?.(r);
            }
          }
          matchRef.current = score;
          if (roundUntilRef.current > 0 && score > roundPeakRef.current) roundPeakRef.current = score;
          if (performance.now() - lastMatchPub.current > 160) {
            lastMatchPub.current = performance.now();
            setMatch(Math.round(score));
            if (roundUntilRef.current > 0) setRoundLeft(Math.max(0, Math.round((roundUntilRef.current - now) / 100) / 10));
          }
          // 限时轮次：时间到出结果（达标=成功，不达标=提示重试）
          if (roundUntilRef.current > 0 && now >= roundUntilRef.current) {
            roundUntilRef.current = 0;
            setRoundActive(false);
            const peak = Math.min(99, Math.round(roundPeakRef.current));
            roundPeakRef.current = 0;
            if (peak >= MATCH_THRESHOLD) {
              const r: CastResult = { signId: tgt, success: true, confidence: peak };
              setOutcome(r);
              setManualPending(null);
              onResultRef.current?.(r);
            } else {
              setFailInfo(peak);
            }
          }
        } else {
          const feat = extractFrame(res, face);
          histRef.current.push(feat);
          lastFeatRef.current = feat;
        }
        mpRef.current!.raf = requestAnimationFrame(loop);
      };
      mpRef.current = { landmarker, face: faceLandmarker, raf: requestAnimationFrame(loop) };
    } catch {
      setTracking(false); // 网络受限等，静默降级
    }
  }
  function stopTracking() {
    if (mpRef.current) {
      cancelAnimationFrame(mpRef.current.raf);
      try { mpRef.current.landmarker.close(); } catch { /* ignore */ }
      try { mpRef.current.face?.close(); } catch { /* ignore */ }
      mpRef.current = null;
    }
  }

  // 手动结印 / 重新结印 = 开启一段 2.6 秒的重新识别窗口：
  // 窗口内持续识别当前动作，取最高分作为本次置信度；不是随机生成。
  // 摄像头/模型不可用（无任何识别数据）时才退回演示兜底值。
  const startRecast = useCallback(() => {
    if (!target) return;
    setOutcome(null);
    setManualPending(null);
    setAdviceOpen(false);
    if (!trackingRef.current) {
      setManualPending(65);
      setManualDemo(true);
      return;
    }
    peakRef.current = 0;
    recastUntilRef.current = performance.now() + RECAST_WINDOW_MS;
    setRecastActive(true);
  }, [target]);

  const acceptManual = useCallback(() => {
    if (manualPending === null || !target) return;
    const r: CastResult = { signId: target, success: true, confidence: manualPending };
    setManualPending(null);
    setOutcome(r);
    onResult?.(r);
  }, [target, manualPending, onResult]);

  // 手势改进建议：按词的手形/位置/动作规格 + 实时手部状态生成
  const lang = useLang();
  const adviceLines = (() => {
    const out: string[] = [];
    const feat = lastFeatRef.current;
    const sp = SPEC_MAP.get(target ?? '');
    const def = target ? SIGN_MAP[target] : undefined;
    // 无手 / 无脸的基础提示
    if (!feat || feat.hands.length === 0) {
      out.push(lang === 'zh' ? '🖐 手未入镜——把手举到镜头前，手掌正对摄像头' : '🖐 No hand in view — raise your hand, palm facing the camera');
      if (def) def.steps[lang].forEach((s) => out.push(s));
      return out;
    }
    if (!feat.face) out.push(lang === 'zh' ? '🙂 面部未检测到——正对镜头露出头部，位置判定以你的头部为基准' : '🙂 Face not detected — face the camera; zones are anchored to your head');

    const h0 = feat.hands[0];
    if (sp) {
      const needTwo = sp.spec.handshape.startsWith('two') || sp.spec.handshape === 'fingertipRoof';
      // ① 手数
      if (needTwo && feat.hands.length !== 2) out.push(lang === 'zh' ? '❌ 手数：这个手势需要两只手同时入镜，现在只检测到一只' : '❌ Hands: this gesture needs BOTH hands in view');
      if (!needTwo && feat.hands.length > 1) out.push(lang === 'zh' ? '单手动作：只需一只手，另一只手请移出画面以免干扰' : 'Single hand only — move the other hand out of frame');
      // ② 手形（实际 vs 要求）
      const sd = shapeDiag(sp.spec.handshape, h0, lang);
      out.push(sd ?? (lang === 'zh' ? `✓ 手形正确（${fingersDesc(h0, lang)}）` : `✓ Handshape ok (${fingersDesc(h0, lang)})`));
      // ③ 位置（实际 vs 要求）
      const zd = zoneDiag(sp.spec.zone, feat, ZONE_HINT[sp.spec.zone], lang);
      out.push(zd ?? (lang === 'zh' ? '✓ 位置正确' : '✓ Position ok'));
      // ④ 动作（实测数据）
      const md = motionDiag(sp.spec.motion, histRef.current, lang);
      out.push(md ?? (lang === 'zh' ? '✓ 动作正确' : '✓ Motion ok'));
      // ⑤ 全对鼓励
      if (!sd && !zd && !md) out.push(lang === 'zh' ? '⭐ 全部要素到位！保持住这个手势即可触发' : '⭐ All good! Hold this gesture to trigger');
    } else {
      // 手写匹配器词：给出实时手部状态摘要
      const posTxt = h0.y < 0.4 ? (lang === 'zh' ? '偏上' : 'high') : h0.y > 0.65 ? (lang === 'zh' ? '偏下' : 'low') : (lang === 'zh' ? '居中' : 'middle');
      out.push(lang === 'zh'
        ? `🖐 当前检测到 ${feat.hands.length} 只手、${fingersDesc(h0, lang)}，画面位置${posTxt}`
        : `🖐 ${feat.hands.length} hand(s), ${fingersDesc(h0, lang)}, position ${posTxt}`);
    }
    // 动作分解（照旧附在最后）
    if (def) def.steps[lang].forEach((s) => out.push(s));
    return out;
  })();

  const manualOnly = camState !== 'ok' || !tracking;

  return (
    <div className={`cam-panel ${compact ? 'compact' : ''}`}>
      {label && <div className="cam-label">{label}</div>}
      <div className="cam-view">
        <video ref={videoRef} className="cam-video" playsInline muted />
        <canvas ref={canvasRef} width={640} height={480} className="cam-overlay" />
        <div className="cam-scan" />
        <div className="cam-corner tl" /><div className="cam-corner tr" /><div className="cam-corner bl" /><div className="cam-corner br" />
        {camState === 'loading' && <div className="cam-fallback"><div className="mini-spinner" /></div>}
        {camState === 'off' && (
          <div className="cam-fallback">
            <div className="rune-float">🜂🜄🜁🜃</div>
            <p>{camMsg}</p>
          </div>
        )}
        {/* 实时匹配度环（识别成功展示结果时 / 手动结印快照待确认时隐藏，避免与快照分数混淆） */}
        {target && camState === 'ok' && tracking && !outcome && manualPending === null && roundActive && failInfo === null && (
          <div className={`cast-ring ${match >= MATCH_THRESHOLD ? 'hot' : ''}`} style={{ ['--p' as any]: `${match}%` }}>
            <div className="cast-ring-inner">{match}</div>
          </div>
        )}
      </div>
      <div className="cam-status">
        <span className={`dot ${camState === 'ok' ? 'green' : 'red'}`} />
        <span>{camState === 'ok' ? (tracking ? (target ? t('recognizingTarget') : t('liveRecog')) : t('trackingOff')) : camMsg || '…'}</span>
      </div>
      {target && (
        <div className="cast-zone">
          {hint && <p className="cam-hint">{hint}</p>}
          {seqLen > 0 && !outcome && failInfo === null && (
            <p className="seq-progress">🔁 {t('seqStep')} {seqPhaseView + 1} / {seqLen}</p>
          )}
          {roundActive && !outcome && failInfo === null && (
            <p className="seq-progress">⏳ {t('recognizing')} {roundLeft.toFixed(1)}s</p>
          )}
          {match > 0 && match < MATCH_THRESHOLD && camState === 'ok' && tracking && !outcome && manualPending === null && roundActive && failInfo === null && (
            <div className="match-bar"><div style={{ width: `${match}%` }} /></div>
          )}
          {outcome && (
            <p className="cast-outcome ok">
              {t('recognized')} · {t('confidence')} {outcome.confidence}%
            </p>
          )}
          {recastActive && (
            <p className="recast-hint"><span className="mini-spinner" /> {t('recasting')}</p>
          )}
          {manualPending !== null && (
            <div className="manual-pending">
              <p className="mp-score">🜲 {t('manualPending')} <b>{manualPending}%</b></p>
              {manualDemo && <p className="mp-demo">{t('manualNoData')}</p>}
              <div className="mp-actions">
                <button className="btn gold sm" onClick={acceptManual}>{t('acceptCast')}</button>
                <button className="btn ghost sm" onClick={startRound}>{t('recast')}</button>
              </div>
            </div>
          )}
          {failInfo !== null && (
            <div className="manual-pending">
              <p className="mp-score">⨯ {t('notClear')} · {t('manualPending')} <b>{failInfo}%</b></p>
              <div className="mp-actions">
                <button className="btn gold sm" onClick={startRound}>{t('recast')}</button>
              </div>
            </div>
          )}
          {(manualPending !== null || outcome || failInfo !== null) && (
            <>
              <button className="btn ghost sm advice-btn" onClick={() => setAdviceOpen((v) => !v)}>
                {t('adviceBtn')}
              </button>
              {adviceOpen && (
                <div className="advice-box">
                  <b>{t('adviceTitle')}</b>
                  <ul>
                    {adviceLines.map((ln, i) => (
                      <li key={i}>{ln}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          <button className={`btn cast-btn ${manualOnly ? 'gold' : 'ghost sm'}`} onClick={manualOnly ? startRecast : startRound}>
            {manualOnly ? `🜲 ${t('manualCast')}` : t('castAgain')}
          </button>
        </div>
      )}
    </div>
  );
}
