import { useEffect, useState } from 'react';
import { useStore, levelOf, levelProgress, ACH_DEFS } from '../store';
import { useT, usePick } from '../i18n';
import { SIGNS } from '../data/signs';
import { toast } from '../ui';
import CameraPanel from './CameraPanel';
import type { Page } from '../App';

const HERO_BG =
  'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=' +
  encodeURIComponent(
    'dark fantasy ancient ruins at night with glowing golden magical runes floating in the air, deep blue and purple color palette, mystical forest silhouettes, monumental stone archway, cinematic indie game key art, volumetric fog, ethereal atmosphere, no characters, wide landscape',
  ) +
  '&image_size=landscape_16_9';

export default function HomePage({ go }: { go: (p: Page) => void }) {
  const t = useT();
  const pick = usePick();
  const s = useStore();
  const [camState, setCamState] = useState<'checking' | 'ok' | 'off'>('checking');
  const [dailyOpen, setDailyOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        stream.getTracks().forEach((tr) => tr.stop());
        setCamState('ok');
        useStore.getState().setCameraOk(true);
      } catch {
        setCamState('off');
        useStore.getState().setCameraOk(false);
      }
    })();
  }, []);

  const unlockedCount = s.unlocked.length;
  const total = SIGNS.length;
  const dailyAvailable = unlockedCount >= 3;

  return (
    <div className="home">
      <div className="home-hero" style={{ backgroundImage: `url(${HERO_BG})` }}>
        <div className="hero-veil" />
        <div className="hero-content">
          <div className="hero-emblem">🜲</div>
          <h1 className="hero-title">
            Sign<span>Quest</span>
          </h1>
          <p className="hero-sub">{t('homeTagline')}</p>
        </div>
      </div>

      <div className="home-body">
        <div className="menu-col">
          <button className="menu-btn primary" onClick={() => go('run')}>
            <span className="mb-icon">⚔️</span>
            <span className="mb-text">
              <b>{t('startAdventure')}</b>
              <i>Roguelike Ruins</i>
            </span>
          </button>
          <button className="menu-btn" onClick={() => go('academy')}>
            <span className="mb-icon">📖</span>
            <span className="mb-text">
              <b>{t('academy')}</b>
              <i>Sign Academy · {unlockedCount}/{total}</i>
            </span>
          </button>
          <button className="menu-btn" onClick={() => go('coop')}>
            <span className="mb-icon">🤝</span>
            <span className="mb-text">
              <b>{t('coop')}</b>
              <i>Twin Seal</i>
            </span>
          </button>
          <button className="menu-btn" onClick={() => go('codex')}>
            <span className="mb-icon">🗝️</span>
            <span className="mb-text">
              <b>{t('codex')}</b>
              <i>Codex</i>
            </span>
          </button>
          <button
            className="menu-btn daily"
            onClick={() => {
              if (!dailyAvailable) return toast(t('dailyNeed'));
              setDailyOpen(true);
            }}
          >
            <span className="mb-icon">📅</span>
            <span className="mb-text">
              <b>{t('daily')}</b>
              <i>{s.dailyDone === new Date().toISOString().slice(0, 10) ? t('dailyDoneToday') : t('dailyIntro')}</i>
            </span>
          </button>
        </div>

        <div className="side-col">
          <div className="panel stats-panel">
            <div className="stat-row">
              <div className="lv-badge">{levelOf(s.xp)}</div>
              <div className="stat-lines">
                <span className="stat-name">{t('level')} · {levelOf(s.xp)}</span>
                <div className="xp-bar"><div style={{ width: `${levelProgress(s.xp) * 100}%` }} /></div>
                <span className="stat-xp">{s.xp % 120} / 120 {t('xp')}</span>
              </div>
            </div>
            <div className="stat-grid">
              <div className="stat-cell">
                <span className="stat-num">🔥 {s.streak}</span>
                <span className="stat-lab">{t('streakRecord')}</span>
              </div>
              <div className="stat-cell">
                <span className={`stat-num ${camState}`}>📷 {camState === 'checking' ? t('camChecking') : camState === 'ok' ? t('camOk') : t('camOff')}</span>
                <span className="stat-lab">{t('camStatus')}</span>
              </div>
            </div>
          </div>

          <div className="panel ach-panel">
            <h4>{t('achievements')}</h4>
            <div className="ach-grid">
              {ACH_DEFS.map((a) => (
                <div key={a.id} className={`ach-cell ${s.ach.includes(a.id) ? 'got' : ''}`} title={pick(a)}>
                  {a.icon}
                </div>
              ))}
            </div>
            <button
              className="btn ghost sm reset-btn"
              onClick={() => {
                if (window.confirm(t('resetConfirm'))) {
                  useStore.getState().resetAll();
                  toast(t('resetDone'), '🧹');
                }
              }}
            >
              🧹 {t('resetProgress')}
            </button>
          </div>
        </div>
      </div>

      {dailyOpen && <DailyModal onClose={() => setDailyOpen(false)} />}
    </div>
  );
}

// 每日挑战（按日期确定性抽取 3 个已解锁词汇）
function DailyModal({ onClose }: { onClose: () => void }) {
  const t = useT();
  const pick = usePick();
  const unlocked = useStore((s) => s.unlocked);
  const dailyDone = useStore((s) => s.dailyDone);
  const markDaily = useStore((s) => s.markDaily);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);

  // 简易确定性随机（以日期为种子）
  const today = new Date().toISOString().slice(0, 10);
  let seed = 0;
  for (const c of today) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const pool = [...unlocked];
  const chosen: string[] = [];
  for (let i = 0; i < 3 && pool.length; i++) {
    const idx = seed % pool.length;
    chosen.push(pool.splice(idx, 1)[0]);
    seed = (seed * 1103515245 + 12345) >>> 0;
  }

  if (dailyDone === today && !done) {
    return (
      <div className="modal-veil" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <h3>{t('daily')}</h3>
          <p className="center">{t('dailyDoneToday')} ✅</p>
          <button className="btn ghost" onClick={onClose}>{t('close')}</button>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="modal-veil">
        <div className="modal">
          <h3>🎉 {t('dailyComplete')}</h3>
          <p className="center">+40 {t('xp')}</p>
          <button className="btn gold" onClick={onClose}>{t('confirm')}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-veil">
      <div className="modal wide">
        <h3>📅 {t('daily')}</h3>
        <p className="muted">{t('dailyIntro')}</p>
        <div className="daily-track">
          {chosen.map((id, i) => (
            <span key={id} className={`daily-dot ${i < step ? 'done' : i === step ? 'cur' : ''}`}>
              {i < step ? '✓' : pick(SIGNS.find((sg) => sg.id === id)!)}
            </span>
          ))}
        </div>
        <CameraPanel target={chosen[step]} onResult={(r) => {
          if (r.success) {
            if (step + 1 >= chosen.length) {
              markDaily();
              setDone(true);
            } else setStep(step + 1);
          }
        }} />
        <button className="btn ghost" onClick={onClose}>{t('close')}</button>
      </div>
    </div>
  );
}

