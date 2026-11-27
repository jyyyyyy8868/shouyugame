import Phaser from 'phaser';
import { SIGN_MAP } from '../data/signs';
import { COMBOS } from '../data/combos';

/** React ↔ Phaser 事件总线 */
type Handler = (payload?: any) => void;
class Bus {
  private map = new Map<string, Set<Handler>>();
  on(ev: string, fn: Handler) {
    if (!this.map.has(ev)) this.map.set(ev, new Set());
    this.map.get(ev)!.add(fn);
    return () => this.map.get(ev)!.delete(fn);
  }
  emit(ev: string, payload?: any) {
    this.map.get(ev)?.forEach((f) => f(payload));
  }
}
export const gameBus = new Bus();

let game: Phaser.Game | null = null;

export function mountGame(parent: HTMLElement) {
  if (game) {
    game.destroy(true);
    game = null;
  }
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 420,
    transparent: false,
    backgroundColor: '#0a0e1e',
    scene: [BattleScene],
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  });
  return game;
}
export function unmountGame() {
  if (game) {
    game.destroy(true);
    game = null;
  }
}
function scene(): BattleScene | null {
  return (game?.scene.getScene('battle') as BattleScene) ?? null;
}

// ---- 供 React 调用的场景 API ----
export function fxSetEnemy(tint: number) {
  scene()?.setEnemyTint(tint);
}
export function fxEnemyHurt(tint: number, combo: boolean, dmg: number) {
  scene()?.playCast(tint, combo, dmg);
}
export function fxPlayerHurt() {
  scene()?.playEnemyAttack();
}
export function fxPacify() {
  scene()?.playPacify();
}
export function fxSummon() {
  scene()?.playSummon();
}

export class BattleScene extends Phaser.Scene {
  private enemyC!: Phaser.GameObjects.Container;
  private playerC!: Phaser.GameObjects.Container;
  private catC?: Phaser.GameObjects.Container;
  private runeRing!: Phaser.GameObjects.Container;
  private enemyBody!: Phaser.GameObjects.Ellipse;
  private enemyEyes!: Phaser.GameObjects.Arc[];

  constructor() {
    super('battle');
  }

  preload() {
    // 生成发光粒子纹理
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(16, 16, 15);
    g.fillStyle(0xffffff, 0.4);
    g.fillCircle(16, 16, 15);
    g.generateTexture('flare', 32, 32);
    g.destroy();
  }

  create() {
    const W = 960;
    const H = 420;

    // ---- 背景渐变 ----
    const bg = this.add.graphics();
    const top = Phaser.Display.Color.ValueToColor(0x0b1026);
    const mid = Phaser.Display.Color.ValueToColor(0x1b1440);
    const bottom = Phaser.Display.Color.ValueToColor(0x0d1f2a);
    for (let i = 0; i < H; i++) {
      const t = i / H;
      const c: any =
        t < 0.55
          ? Phaser.Display.Color.Interpolate.ColorWithColor(top, mid, 55, Math.floor((t / 0.55) * 55))
          : Phaser.Display.Color.Interpolate.ColorWithColor(mid, bottom, 45, Math.floor(((t - 0.55) / 0.45) * 45));
      bg.fillStyle(c.color ?? 0, 1);
      bg.fillRect(0, i, W, 1);
    }

    // ---- 星星 ----
    for (let i = 0; i < 70; i++) {
      const x = Phaser.Math.Between(0, W);
      const y = Phaser.Math.Between(0, H * 0.6);
      const s = this.add.circle(x, y, Phaser.Math.Between(0.6, 1.8), 0xcdd6ff, Phaser.Math.FloatBetween(0.3, 0.9));
      this.tweens.add({ targets: s, alpha: { from: 0.15, to: 0.9 }, duration: Phaser.Math.Between(900, 2600), yoyo: true, repeat: -1, delay: Phaser.Math.Between(0, 1500) });
    }

    // ---- 远景柱廊剪影 ----
    const sil = this.add.graphics();
    sil.fillStyle(0x080a18, 0.92);
    const pillar = (x: number, w: number, h: number) => {
      sil.fillRect(x, H - h, w, h);
      sil.fillRect(x - 6, H - h - 14, w + 12, 14);
    };
    pillar(40, 46, 200); pillar(150, 34, 150); pillar(830, 46, 210); pillar(900, 34, 160); pillar(760, 30, 120);
    sil.fillTriangle(380, H - 90, 480, H - 240, 580, H - 90);

    // ---- 地面 ----
    const ground = this.add.graphics();
    ground.fillStyle(0x0a1224, 1);
    ground.fillRect(0, H - 60, W, 60);
    ground.fillStyle(0x1c2c50, 1);
    ground.fillRect(0, H - 60, W, 3);
    for (let i = 0; i < 14; i++) {
      ground.fillStyle(0x14203c, 1);
      ground.fillRect((i * 71) % W, H - 56, 40, 2);
    }

    // ---- 符文法环（敌人背后） ----
    this.runeRing = this.add.container(700, 240);
    const ring = this.add.graphics();
    ring.lineStyle(2, 0x7c6bd6, 0.55);
    ring.strokeCircle(0, 0, 95);
    ring.strokeCircle(0, 0, 70);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ring.lineStyle(2, 0xf0c96a, 0.7);
      ring.lineBetween(Math.cos(a) * 70, Math.sin(a) * 70, Math.cos(a) * 95, Math.sin(a) * 95);
      ring.fillStyle(0xf0c96a, 0.9);
      ring.fillCircle(Math.cos(a) * 95, Math.sin(a) * 95, 3);
    }
    this.runeRing.add(ring);
    this.tweens.add({ targets: this.runeRing, angle: 360, duration: 24000, repeat: -1 });
    this.tweens.add({ targets: this.runeRing, alpha: { from: 0.5, to: 1 }, duration: 1800, yoyo: true, repeat: -1 });

    // ---- 玩家（结界师） ----
    this.playerC = this.add.container(230, H - 108);
    const aura = this.add.ellipse(0, 40, 150, 40, 0x3b2f7a, 0.5);
    const robe = this.add.graphics();
    robe.fillStyle(0x2b3a67, 1);
    robe.fillTriangle(-46, 92, 0, -46, 46, 92);
    robe.fillStyle(0x1c2848, 1);
    robe.fillTriangle(-46, 92, 0, 10, 46, 92);
    robe.fillStyle(0xf0c96a, 1);
    robe.fillTriangle(-7, -44, 7, -44, 0, -30);
    const hood = this.add.circle(0, -30, 17, 0x16203d);
    const face = this.add.circle(0, -27, 10, 0xf5d9b0);
    const handL = this.add.circle(-30, 8, 5, 0xf0c96a);
    const handR = this.add.circle(30, 8, 5, 0xf0c96a);
    this.playerC.add([aura, robe, hood, face, handL, handR]);
    this.tweens.add({ targets: this.playerC, y: H - 112, duration: 2000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: [handL, handR], alpha: { from: 0.5, to: 1 }, scale: { from: 1, to: 1.3 }, duration: 1100, yoyo: true, repeat: -1 });

    // ---- 敌人 ----
    this.enemyC = this.add.container(700, H - 130);
    this.enemyBody = this.add.ellipse(0, 30, 130, 150, 0x1d0f2e, 0.97);
    const eAura = this.add.ellipse(0, 70, 170, 36, 0x0b0618, 0.8);
    const eye1 = this.add.circle(-18, -20, 6, 0xff4d5e);
    const eye2 = this.add.circle(18, -20, 6, 0xff4d5e);
    this.enemyEyes = [eye1, eye2];
    const crown = this.add.graphics();
    crown.lineStyle(3, 0x8a4fd0, 0.8);
    crown.beginPath();
    crown.moveTo(-40, -55);
    crown.lineTo(-20, -85);
    crown.lineTo(0, -60);
    crown.lineTo(20, -85);
    crown.lineTo(40, -55);
    crown.strokePath();
    this.enemyC.add([eAura, this.enemyBody, crown, eye1, eye2]);
    this.tweens.add({ targets: this.enemyC, y: H - 136, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.enemyEyes.forEach((e, i) => this.tweens.add({ targets: e, alpha: { from: 1, to: 0.25 }, duration: 700, yoyo: true, repeat: -1, delay: i * 220 }));

    // ---- UI 事件订阅 ----
    gameBus.on('reset', () => this.resetActors());
  }

  setEnemyTint(tint: number) {
    this.enemyBody.fillColor = tint;
    this.enemyEyes.forEach((e) => e.setFillStyle(tint));
  }

  /** 释放技能特效：beam + 粒子 + 伤害数字 */
  playCast(tint: number, combo: boolean, dmg: number) {
    const target = { x: 700, y: this.enemyC.y - 40 };
    // 光束
    const beam = this.add.graphics();
    beam.lineStyle(combo ? 10 : 5, tint, 0.9);
    beam.lineBetween(260, this.playerC.y - 10, target.x, target.y);
    beam.lineStyle(combo ? 3 : 1.5, 0xffffff, 0.9);
    beam.lineBetween(260, this.playerC.y - 10, target.x, target.y);
    this.tweens.add({ targets: beam, alpha: 0, duration: 380, onComplete: () => beam.destroy() });

    // 粒子爆发
    const em = this.add.particles(target.x, target.y, 'flare', {
      speed: { min: combo ? 140 : 90, max: combo ? 320 : 200 },
      lifespan: 600,
      scale: { start: combo ? 1.4 : 0.9, end: 0 },
      quantity: combo ? 40 : 22,
      tint,
      emitting: false,
    });
    em.explode(combo ? 40 : 22);

    // 组合技冲击环
    if (combo) {
      const ring = this.add.circle(target.x, target.y, 8, tint, 0);
      ring.setStrokeStyle(4, tint, 1);
      this.tweens.add({ targets: ring, radius: 130, alpha: 0, duration: 500, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      this.cameras.main.shake(220, 0.008);
    } else {
      this.cameras.main.shake(120, 0.004);
    }

    // 伤害数字
    const txt = this.add
      .text(target.x, target.y - 30, `-${dmg}`, { fontSize: combo ? '34px' : '24px', color: '#ffd76a', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5);
    this.tweens.add({ targets: txt, y: txt.y - 55, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => txt.destroy() });

    // 敌人受击闪烁
    const flash = this.add.ellipse(target.x, this.enemyC.y + 20, 140, 160, 0xffffff, 0.55);
    this.tweens.add({ targets: flash, alpha: 0, duration: 200, onComplete: () => flash.destroy() });
  }

  playEnemyAttack() {
    const px = 230;
    const slash = this.add.graphics();
    slash.lineStyle(5, 0xff4d5e, 1);
    slash.beginPath();
    slash.moveTo(px - 55, 60);
    slash.lineTo(px + 45, 190);
    slash.strokePath();
    this.tweens.add({ targets: slash, alpha: 0, duration: 260, onComplete: () => slash.destroy() });
    const em = this.add.particles(px, 120, 'flare', { speed: { min: 40, max: 130 }, lifespan: 400, scale: { start: 0.7, end: 0 }, quantity: 16, tint: 0xff4d5e, emitting: false });
    em.explode(16);
    this.cameras.main.shake(160, 0.006);
  }

  playPacify() {
    const dove = this.add.particles(700, this.enemyC.y - 60, 'flare', { speed: { min: 20, max: 60 }, lifespan: 1200, scale: { start: 0.6, end: 0 }, quantity: 14, tint: 0xa78bfa, emitting: false });
    dove.explode(14);
  }

  playSummon() {
    if (this.catC) this.catC.destroy();
    this.catC = this.add.container(430, 340);
    const body = this.add.ellipse(0, 0, 60, 34, 0xfbbf24, 0.95);
    const ear1 = this.add.triangle(-14, -18, -10, 8, -4, -14, 2, 8, 0xfbbf24);
    const ear2 = this.add.triangle(14, -18, -2, 8, 4, -14, 10, 8, 0xfbbf24);
    const eyeL = this.add.circle(-10, -2, 3.5, 0x14532d);
    const eyeR = this.add.circle(10, -2, 3.5, 0x14532d);
    const glow = this.add.circle(0, 0, 40, 0xfbbf24, 0.15);
    this.catC.add([glow, body, ear1, ear2, eyeL, eyeR]);
    this.tweens.add({ targets: this.catC, y: 332, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private resetActors() {
    if (this.catC) {
      this.catC.destroy();
      this.catC = undefined;
    }
  }
}

/** 根据词 id 取特效色（含组合） */
export function tintOf(signId: string, combo?: boolean) {
  if (combo) {
    const c = COMBOS.find((x) => x.signs[0] === signId);
    return c?.tint ?? SIGN_MAP[signId]?.skill.tint ?? 0xffffff;
  }
  return SIGN_MAP[signId]?.skill.tint ?? 0xffffff;
}
