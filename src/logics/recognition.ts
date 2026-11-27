/**
 * 实时手势识别引擎（游戏简化版）
 * 基于 MediaPipe 手部关键点提取特征（手数、手指伸屈、手位、运动轨迹），
 * 对目标词汇做多维评分匹配。识别为游戏简化规则，与标准手语打法存在差异；
 * 正式手语识别应替换为经过训练的模型。
 */

export interface HandFeat {
  fingers: boolean[]; // 拇指/食指/中指/无名指/小指 是否伸展
  count: number;
  x: number; // 掌心归一化位置
  y: number;
  ty: number; // 拇指尖 y（点头检测）
}

export interface FrameFeat {
  t: number;
  hands: HandFeat[];
  gap?: number; // 双手间距
  face?: FaceAnchor; // 头部锚点（头顶/鼻尖/下巴），位置判定以头部为基准
}

/** 人脸锚点（归一化画面坐标，来自 MediaPipe FaceLandmarker） */
export interface FaceAnchor {
  top: number; // 头顶（额头最高点）
  nose: number; // 鼻尖
  chin: number; // 下巴
}

function dist(a: any, b: any) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function extractFrame(res: any, face?: FaceAnchor): FrameFeat | null {
  const lms = res?.landmarks;
  if (!lms?.length) return null;
  const hands: HandFeat[] = lms.slice(0, 2).map((lm: any[]) => {
    const w = lm[0];
    const ext = (tip: number, pip: number) => dist(lm[tip], w) > dist(lm[pip], w) * 1.18;
    const fingers = [
      dist(lm[4], lm[17]) > dist(lm[3], lm[17]) * 1.08, // 拇指
      ext(8, 6), ext(12, 10), ext(16, 14), ext(20, 18),
    ];
    return {
      fingers,
      count: fingers.filter(Boolean).length,
      x: (lm[0].x + lm[9].x) / 2,
      y: (lm[0].y + lm[9].y) / 2,
      ty: lm[4].y,
    };
  });
  const gap = hands.length === 2 ? Math.hypot(hands[0].x - hands[1].x, hands[0].y - hands[1].y) : undefined;
  return { t: performance.now(), hands, gap, face };
}

/** 滑动窗口运动历史 */
export class Hist {
  frames: FrameFeat[] = [];
  push(f: FrameFeat | null) {
    if (!f) return;
    this.frames.push(f);
    if (this.frames.length > 40) this.frames.shift();
  }
  private first() {
    return this.frames[0]?.hands[0];
  }
  private last() {
    return this.frames[this.frames.length - 1]?.hands[0];
  }
  /** x 方向摆动次数（再见/风） */
  oscX() {
    let n = 0;
    let lastDir = 0;
    let lastX: number | null = null;
    for (const f of this.frames) {
      const h = f.hands[0];
      if (!h) continue;
      if (lastX !== null) {
        const d = h.x - lastX;
        if (Math.abs(d) > 0.008) {
          const dir = Math.sign(d);
          if (lastDir !== 0 && dir !== lastDir) n++;
          lastDir = dir;
        }
      }
      lastX = h.x;
    }
    return n;
  }
  /** y 方向摆动次数（点头/火焰抖动） */
  oscY(axis: 'y' | 'ty' = 'y') {
    let n = 0;
    let lastDir = 0;
    let lastV: number | null = null;
    for (const f of this.frames) {
      const h = f.hands[0];
      if (!h) continue;
      const v = axis === 'y' ? h.y : h.ty;
      if (lastV !== null) {
        const d = v - lastV;
        if (Math.abs(d) > 0.006) {
          const dir = Math.sign(d);
          if (lastDir !== 0 && dir !== lastDir) n++;
          lastDir = dir;
        }
      }
      lastV = v;
    }
    return n;
  }
  /** 净上升幅度（光：手掌上移） */
  rise() {
    const a = this.first();
    const b = this.last();
    if (!a || !b) return 0;
    return Math.max(0, a.y - b.y);
  }
  /** 双手净张开幅度（开） */
  apart() {
    const gs = this.frames.filter((f) => f.gap !== undefined).map((f) => f.gap!);
    if (gs.length < 4) return 0;
    return Math.max(0, gs[gs.length - 1] - gs[0]);
  }
  /** 平均移动速度 */
  speed() {
    if (this.frames.length < 3) return 0;
    let sum = 0;
    let n = 0;
    for (let i = 1; i < this.frames.length; i++) {
      const a = this.frames[i - 1].hands[0];
      const b = this.frames[i].hands[0];
      if (!a || !b) continue;
      sum += Math.hypot(b.x - a.x, b.y - a.y);
      n++;
    }
    return n ? sum / n : 0;
  }
}

export type Matcher = (f: FrameFeat, h: Hist) => number;

const is = (hd: HandFeat, ...idx: number[]) => hd.fingers[idx.filter((i) => i !== undefined)[0]] ?? false;
const thumbOnly = (h: HandFeat) => h.fingers[0] && h.count === 1;
const indexOnly = (h: HandFeat) => h.fingers[1] && h.count === 1;
const open = (h: HandFeat, n = 4) => h.count >= n;

/** 各词匹配器：返回 0-100 分。全部为游戏简化规则。 */
export const MATCHERS: Record<string, Matcher> = {
  // 你好：单手，食指指点 或 竖拇指，位置偏上
  hello: (f, _h) => {
    const h = f.hands[0];
    if (!h || f.hands.length !== 1) return 0;
    if ((thumbOnly(h) || indexOnly(h)) && h.y < 0.62) return 92;
    if ((h.fingers[0] || h.fingers[1]) && h.count <= 2 && h.y < 0.7) return 60;
    return 0;
  },
  // 谢谢：竖拇指 + 拇指点动（点头）
  thanks: (f, h) => {
    const hd = f.hands[0];
    if (!hd || f.hands.length !== 1) return 0;
    if (thumbOnly(hd) && h.oscY('ty') >= 2) return 93;
    if (thumbOnly(hd) && h.oscY('ty') >= 1) return 72;
    return 0;
  },
  // 对不起：食指指向胸口（位置偏下）
  sorry: (f, _h) => {
    const h = f.hands[0];
    if (!h || f.hands.length !== 1) return 0;
    if (indexOnly(h) && h.y > 0.5) return 90;
    if (indexOnly(h) && h.y > 0.35) return 62;
    return 0;
  },
  // 再见：张开手掌左右摆
  bye: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (open(h0) && h.oscX() >= 3) return 93;
    if (open(h0) && h.oscX() >= 2) return 74;
    return 0;
  },
  // 帮助：双手握拳相叠
  help: (f, _h) => {
    if (f.hands.length !== 2) return 0;
    const [a, b] = f.hands;
    if (a.count <= 1 && b.count <= 1) return 92;
    return 0;
  },
  // 火：手指张开快速抖动
  fire: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.count >= 3 && (h.oscY() >= 3 || h.speed() > 0.02)) return 93;
    if (h0.count >= 3 && h.oscY() >= 2) return 72;
    return 0;
  },
  // 水：食中无名三指并拢，位置偏上（颌下）
  water: (f, _h) => {
    const h = f.hands[0];
    if (!h || f.hands.length !== 1) return 0;
    const three = h.fingers[1] && h.fingers[2] && h.fingers[3] && !h.fingers[0] && !h.fingers[4];
    if (three && h.y < 0.52) return 93;
    if (three) return 62;
    return 0;
  },
  // 光：五指张开由胸前向上抬起
  light: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (open(h0) && h.rise() > 0.03) return 93;
    if (open(h0) && h.rise() > 0.015) return 70;
    return 0;
  },
  // 猫：双手张开在脸侧（位置偏高）
  cat: (f, _h) => {
    if (f.hands.length !== 2) return 0;
    const [a, b] = f.hands;
    const avgY = (a.y + b.y) / 2;
    if (a.count >= 3 && b.count >= 3 && avgY < 0.5) return 93;
    if (a.count >= 3 && b.count >= 3) return 66;
    return 0;
  },
  // 风：张开手掌保持基本静止
  wind: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (open(h0) && h.oscX() <= 1 && h.oscY() <= 2 && h0.y > 0.15 && h0.y < 0.75) return 86;
    return 0;
  },
  // 保护：双手在胸前合拢交叉（双手靠近）
  protect: (f, _h) => {
    if (f.hands.length !== 2 || f.gap === undefined) return 0;
    const avgY = (f.hands[0].y + f.hands[1].y) / 2;
    if (f.gap < 0.28 && avgY > 0.28) return 90;
    return 0;
  },
  // 攻击：握拳快速向前挥出（高速移动）
  attack: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.count <= 1 && h.speed() > 0.035) return 93;
    if (h0.count <= 1) return 48;
    return 0;
  },
  // 开：双手张开向两侧翻开
  open: (f, h) => {
    if (f.hands.length !== 2) return 0;
    const [a, b] = f.hands;
    if (open(a) && open(b) && h.apart() > 0.035) return 93;
    if (open(a) && open(b)) return 62;
    return 0;
  },
  // 朋友：双手食指相互勾靠
  friend: (f, _h) => {
    if (f.hands.length !== 2) return 0;
    const [a, b] = f.hands;
    if (indexOnly(a) && indexOnly(b)) return 92;
    if (a.fingers[1] && b.fingers[1] && a.count <= 2 && b.count <= 2) return 68;
    return 0;
  },
  // 钥匙：拇指食指成 L / 捏合状
  key: (f, _h) => {
    const h = f.hands[0];
    if (!h || f.hands.length !== 1) return 0;
    if (h.fingers[0] && h.fingers[1] && h.count === 2) return 88;
    return 0;
  },
  // 我爱你：握拳贴心口（静止）
  love: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.count <= 1 && h0.y > 0.32 && h0.y < 0.9 && h.speed() < 0.02) return 92;
    if (h0.count <= 1 && h0.y > 0.25) return 60;
    return 0;
  },
  // 钱：拇指食指指尖捻搓
  money: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.fingers[0] && h0.fingers[1] && h0.count === 2 && h.oscY('ty') >= 2) return 92;
    if (h0.fingers[0] && h0.fingers[1] && h0.count === 2 && h.oscY('ty') >= 1) return 70;
    return 0;
  },
  // 吃饭：手指并拢在嘴边轻点（高位、静止）
  eat: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.count >= 2 && h0.y < 0.35 && h.oscX() <= 1 && h.speed() < 0.022) return 90;
    if (h0.count >= 2 && h0.y < 0.45) return 60;
    return 0;
  },
  // 睡觉：双手掌心相合抬到头侧（高位）
  sleep: (f, _h) => {
    if (f.hands.length !== 2) return 0;
    const [a, b] = f.hands;
    const avgY = (a.y + b.y) / 2;
    if (a.count <= 2 && b.count <= 2 && avgY < 0.42) return 91;
    if (a.count <= 2 && b.count <= 2) return 60;
    return 0;
  },
  // 不：食指左右摆动
  no: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.fingers[1] && h0.count === 1 && h.oscX() >= 2) return 92;
    if (h0.fingers[1] && h0.count === 1) return 55;
    return 0;
  },
  // 名字：食指轻点胸口两下
  name: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.fingers[1] && h0.count === 1 && h0.y > 0.4 && h.oscY() >= 2) return 91;
    if (h0.fingers[1] && h0.count === 1 && h0.y > 0.35) return 62;
    return 0;
  },
  // 请：掌心向上置腰前，向旁移动
  please: (f, h) => {
    const h0 = f.hands[0];
    if (!h0) return 0;
    if (h0.count >= 3 && h0.y > 0.58 && h.speed() > 0.008 && h.speed() < 0.035) return 90;
    if (h0.count >= 3 && h0.y > 0.5) return 62;
    return 0;
  },
  // 好的：握拳伸拇指
  ok: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.fingers[0] && h0.count === 1 && h.speed() < 0.02) return 92;
    if (h0.fingers[0] && h0.count === 1) return 65;
    return 0;
  },
  // 明白：食指直立，指尖朝太阳穴点两下（位置以头部为基准；横/竖点动都算；偏出区域有接近带）
  understand: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (!(h0.fingers[1] && h0.count === 1)) return 0;
    const [lo, hi] = (f.face && faceZone('temple', f.face)) ?? ZONE_Y.temple ?? [0, 0.35];
    const hgt = f.face ? Math.max(0.05, f.face.chin - f.face.top) : 0.3;
    const inZone = h0.y >= lo && h0.y <= hi;
    const nearZone = h0.y >= lo - 0.5 * hgt && h0.y <= hi + 0.5 * hgt;
    const taps = Math.max(h.oscY(), h.oscY('ty'), h.oscX());
    if (inZone && taps >= 2) return 92;
    if (inZone) return 62;
    if (nearZone && taps >= 2) return 76;
    if (nearZone) return 55;
    return 0;
  },
  // 不知道：手掌在额前左右划过
  dontknow: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.count >= 4 && h0.y < 0.42 && h.oscX() >= 2) return 92;
    if (h0.count >= 4 && h0.y < 0.5 && h.oscX() >= 1) return 65;
    return 0;
  },
  // 为什么：拇食指腕部转动
  why: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.fingers[0] && h0.fingers[1] && h0.count === 2 && h.speed() > 0.025) return 90;
    if (h0.fingers[0] && h0.fingers[1] && h0.count === 2 && h.oscY() >= 1) return 55;
    return 0;
  },
  // 今天：双手掌心向上，横于腹前，上下掂动两下（位置以头部为基准，与动作分解一致）
  today: (f, h) => {
    if (f.hands.length !== 2) return 0;
    const [a, b] = f.hands;
    if (!(a.count >= 3 && b.count >= 3)) return 0;
    const avgY = (a.y + b.y) / 2;
    const [lo, hi] = (f.face && faceZone('belly', f.face)) ?? ZONE_Y.belly ?? [0.5, 1];
    const hgt = f.face ? Math.max(0.05, f.face.chin - f.face.top) : 0.3;
    const inZone = avgY >= lo && avgY <= hi;
    const nearZone = avgY >= lo - 0.5 * hgt && avgY <= hi + 0.5 * hgt;
    if (inZone && h.oscY() >= 2) return 92;
    if (inZone) return 65;
    if (nearZone && h.oscY() >= 2) return 76;
    if (nearZone) return 55;
    return 0;
  },
  // 明天：食指贴太阳穴，向外移出（位置以头部为基准）
  // 动作是"贴住→移出"两段式：窗口平均速度会被静止段稀释，
  // 因此改用最近 8 帧的净位移判定"正在移出"。
  tomorrow: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (!(h0.fingers[1] && h0.count === 1)) return 0;
    const [lo, hi] = (f.face && faceZone('temple', f.face)) ?? ZONE_Y.temple ?? [0, 0.35];
    const hgt = f.face ? Math.max(0.05, f.face.chin - f.face.top) : 0.3;
    const inZone = h0.y >= lo && h0.y <= hi;
    const nearZone = h0.y >= lo - 0.5 * hgt && h0.y <= hi + 0.5 * hgt;
    const fr = h.frames.slice(-8);
    let moved = 0;
    if (fr.length >= 3) {
      const a = fr[0].hands[0];
      const b = fr[fr.length - 1].hands[0];
      if (a && b) moved = Math.hypot(b.x - a.x, b.y - a.y);
    }
    if (moved > 0.03 && h.oscY() <= 3) return 92;
    if (moved > 0.03) return 70;
    if (inZone && h.speed() > 0.008) return 72;
    if (nearZone && moved > 0.02) return 76;
    return inZone ? 60 : nearZone ? 55 : 0;
  },
  // 妈妈：食指指尖贴嘴唇前
  mom: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.fingers[1] && h0.count === 1 && h0.y > 0.18 && h0.y < 0.5 && h.speed() < 0.02) return 92;
    if (h0.fingers[1] && h0.count === 1 && h0.y < 0.55) return 60;
    return 0;
  },
  // 爸爸：拇指指尖贴嘴唇前
  dad: (f, h) => {
    const h0 = f.hands[0];
    if (!h0 || f.hands.length !== 1) return 0;
    if (h0.fingers[0] && h0.count === 1 && h0.y > 0.18 && h0.y < 0.5 && h.speed() < 0.02) return 92;
    if (h0.fingers[0] && h0.count === 1 && h0.y < 0.55) return 60;
    return 0;
  },
  // 家：双手搭成屋顶形
  home: (f, _h) => {
    if (f.hands.length !== 2 || f.gap === undefined) return 0;
    const [a, b] = f.hands;
    if (f.gap < 0.12 && a.count >= 1 && b.count >= 1 && (a.y + b.y) / 2 > 0.25 && (a.y + b.y) / 2 < 0.75) return 92;
    if (f.gap < 0.18 && a.count >= 1 && b.count >= 1) return 62;
    return 0;
  },
};

/** 连续达标帧数 → 触发识别 */
export const SUSTAIN_FRAMES = 5;
export const MATCH_THRESHOLD = 72;
export const COOLDOWN_MS = 1300;

// ============================================================
// 规格化匹配器：由「手形 + 位置 + 动作」三元组自动生成
// （用于按公开资料批量录入的词条；仍为游戏简化规则）
// ============================================================
export interface MotionSpec {
  handshape: string; // fist thumb thumbIndex index flat open claw cupped pointTwo V twoFists twoFlat twoIndex fingertipRoof
  zone: string; // forehead temple eye nose mouth chin cheek ear chest heart shoulder waist belly head up neutral front side
  motion: string; // still tap2 tapOnce shakeX2 shakeY2 moveUp moveDown moveOut rotate rub bounce2 circle flipUp cross approach
}

export const ZONE_Y: Record<string, [number, number]> = {
  forehead: [0, 0.35], temple: [0, 0.35], eye: [0.15, 0.4], nose: [0.28, 0.5], mouth: [0.3, 0.55],
  chin: [0.35, 0.6], cheek: [0.3, 0.55], ear: [0.25, 0.5], chest: [0.35, 0.85], heart: [0.32, 0.75],
  shoulder: [0.45, 0.78], waist: [0.55, 1], belly: [0.5, 1], head: [0, 0.4], up: [0, 0.32],
  neutral: [0.15, 0.95], front: [0.2, 0.9], side: [0.15, 0.95],
};

/** 头部相对区域：以人脸锚点（头顶/鼻尖/下巴）为基准换算位置区间，头移动判定自动跟随。范围放宽以容错 */
export function faceZone(zone: string, face: FaceAnchor): [number, number] | null {
  const hgt = Math.max(0.05, face.chin - face.top); // 头部高度（下巴到头顶）
  const t = face.top, n = face.nose, c = face.chin;
  switch (zone) {
    case 'head': case 'up': return [t - 0.9 * hgt, t + 0.45 * hgt];
    case 'forehead': return [t, n - 0.1 * hgt];
    case 'temple': case 'eye': case 'ear': return [t + 0.2 * hgt, n + 0.25 * hgt];
    case 'nose': return [n - 0.25 * hgt, n + 0.25 * hgt];
    case 'cheek': return [n - 0.2 * hgt, c];
    case 'mouth': case 'chin': return [c - 0.45 * hgt, c + 0.2 * hgt];
    case 'heart': case 'chest': return [c + 0.25 * hgt, c + 2.1 * hgt];
    case 'shoulder': return [c + 0.55 * hgt, c + 2.4 * hgt];
    case 'waist': case 'belly': return [c + 1.3 * hgt, c + 3.2 * hgt];
    case 'neutral': case 'front': case 'side': return [t - 0.5 * hgt, c + 3.2 * hgt];
    default: return null;
  }
}

const MOT_CHECK: Record<string, (h: Hist) => boolean> = {
  still: (h) => h.speed() < 0.02,
  tap2: (h) => h.oscY() >= 2,
  tapOnce: (h) => h.speed() < 0.025,
  shakeX2: (h) => h.oscX() >= 2,
  shakeY2: (h) => h.oscY() >= 2,
  moveUp: (h) => h.rise() > 0.02,
  moveDown: (h) => h.rise() < -0.02,
  moveOut: (h) => h.speed() > 0.015,
  rotate: (h) => h.speed() > 0.02,
  rub: (h) => h.oscY('ty') >= 2,
  bounce2: (h) => h.oscY() >= 1,
  circle: (h) => h.speed() > 0.02,
  flipUp: (h) => h.rise() > 0.01,
  cross: (h) => h.oscX() >= 1,
  approach: () => true,
};

function shapeOk(shape: string, f: FrameFeat): boolean {
  const hs = f.hands;
  const h0 = hs[0];
  switch (shape) {
    case 'fist': return h0.count <= 1 && !h0.fingers[0];
    case 'thumb': return h0.fingers[0] && h0.count === 1;
    case 'thumbIndex': return h0.fingers[0] && h0.fingers[1] && h0.count === 2;
    case 'index': return h0.fingers[1] && h0.count === 1;
    case 'flat': case 'open': return h0.count >= 4;
    case 'claw': case 'cupped': return h0.count >= 3 && h0.count <= 4;
    case 'pointTwo': return h0.fingers[1] && h0.fingers[2] && h0.count <= 3;
    case 'V': return h0.fingers[1] && h0.fingers[2] && h0.count === 2;
    case 'twoFists': return hs.length === 2 && hs.every((x) => x.count <= 1);
    case 'twoFlat': case 'twoOpen': return hs.length === 2 && hs.every((x) => x.count >= 4);
    case 'twoIndex': return hs.length === 2 && hs.every((x) => x.fingers[1] && x.count === 1);
    case 'fingertipRoof': return hs.length === 2 && (f.gap ?? 1) < 0.12;
    default: return true;
  }
}

export function specMatcher(spec: MotionSpec) {
  return (f: FrameFeat, h: Hist): number => {
    const hs = f.hands;
    if (!hs.length) return 0;
    const needTwo = spec.handshape.startsWith('two') || spec.handshape === 'fingertipRoof';
    if (needTwo && hs.length !== 2) return 0;
    if (!needTwo && hs.length !== 1) return 0;
    const avgY = hs.length === 2 ? (hs[0].y + hs[1].y) / 2 : hs[0].y;
    // 位置判定：有人脸锚点时以头部为基准；否则退回画面固定比例
    const [lo, hi] = (f.face && faceZone(spec.zone, f.face)) ?? ZONE_Y[spec.zone] ?? [0.15, 0.95];
    const inZone = avgY >= lo && avgY <= hi;
    const shape = shapeOk(spec.handshape, f);
    const motion = (MOT_CHECK[spec.motion] ?? (() => true))(h);
    if (shape && inZone && motion) return 88;
    if (shape && motion) return 58;
    if (shape) {
      // 位置接近（区间外 0.45 头高以内）也给部分分，避免严格区域一刀切
      const hgt = f.face ? Math.max(0.05, f.face.chin - f.face.top) : 0.3;
      if (avgY >= lo - 0.45 * hgt && avgY <= hi + 0.45 * hgt) return 62;
    }
    return 0;
  };
}

/** 从规格表批量注册匹配器 */
export function registerSpecMatchers(specs: { id: string; spec: MotionSpec }[]) {
  for (const { id, spec } of specs) {
    if (!MATCHERS[id]) MATCHERS[id] = specMatcher(spec);
  }
}

/**
 * 复合词分段序列：按构成分词依次识别（分词引用现有匹配器，运行时动态解析）。
 * 例：「为什么」= 为（拇食指腕转）→ 什么（双手外翻），两段都命中才算成功。
 */
const SEQ_PLAN: Record<string, string[]> = {
  why: ['why', 'what'], // 为什么 = 为 + 什么
  dontknow: ['no', 'understand'], // 不知道 = 不 + 知道
};

/** 取词的分段匹配器序列；无序列定义或分词匹配器未就绪时返回 null */
export function getSeqMatchers(id: string): Matcher[] | null {
  const plan = SEQ_PLAN[id];
  if (!plan) return null;
  const ms = plan.map((k) => MATCHERS[k]);
  if (ms.some((m) => !m)) return null;
  return ms;
}
