import { useMemo, useState } from 'react';
import { SIGN_MAP } from '../data/signs';
import { useStore } from '../store';
import { useT, usePick, useLang } from '../i18n';
import CameraPanel from './CameraPanel';
import { toast } from '../ui';

/**
 * 双人合作：同一台电脑轮流摄像头输入（原型）。
 * 预留接口：CoopLink 抽象了消息通道，未来可替换为 WebSocket/WebRTC 实现双设备联机；
 * 联机模式在 UI 中明确标注「即将推出（未实现）」，不会误标为已完成。
 */
export interface CoopLink {
  send(msg: { type: 'sign'; signId: string; seq: number }): void;
  onMessage(fn: (msg: any) => void): () => void;
}
/** 本地实现：同一浏览器内直接传递 */
export class LocalCoopLink implements CoopLink {
  private fn: ((m: any) => void) | null = null;
  send(msg: any) {
    setTimeout(() => this.fn?.(msg), 30);
  }
  onMessage(fn: (m: any) => void) {
    this.fn = fn;
    return () => { this.fn = null; };
  }
}

type Phase = 'intro' | 'phaseA' | 'phaseB' | 'done';

export default function CoopPage() {
  const t = useT();
  const pick = usePick();
  const lang = useLang();
  const s = useStore();

  const [phase, setPhase] = useState<Phase>('intro');
  const [seq, setSeq] = useState<string[]>([]);
  const [aIdx, setAIdx] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [bIdx, setBIdx] = useState(0);
  const link = useMemo(() => new LocalCoopLink(), []);

  const start = () => {
    // 从已解锁词汇中抽 3 个作为开门结印序列（保证可完成）
    const pool = [...s.unlocked];
    const chosen: string[] = [];
    while (chosen.length < 3 && pool.length) {
      chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    setSeq(chosen);
    setAIdx(0);
    setBIdx(0);
    setLog([]);
    setPhase('phaseA');
  };

  // A 传达（经 CoopLink 发送，B 端记录）
  link.onMessage((msg) => {
    if (msg?.type === 'sign') {
      setLog((l) => (l.includes(`${msg.seq}:${msg.signId}`) ? l : [...l, `${msg.seq}:${msg.signId}`]));
    }
  });

  const aTarget = phase === 'phaseA' ? seq[aIdx] ?? null : null;
  const bTarget = phase === 'phaseB' ? seq[bIdx] ?? null : null;

  return (
    <div className="page coop">
      <header className="page-head">
        <h2>🤝 {t('coopTitle')}</h2>
        <p className="muted">{t('coopIntro')}</p>
        <span className="soon-tag">📡 {t('onlineSoon')}</span>
      </header>

      {phase === 'intro' && (
        <div className="panel center-panel">
          <div className="coop-roles">
            <div className="role-card">
              <h4>🧙 {t('playerA')}</h4>
              <p>{lang === 'zh' ? '看到石门的 3 个结印顺序，用摄像头依次演示传达。' : 'Sees the 3-sign sequence and performs it to the camera.'}</p>
            </div>
            <div className="role-arrow">⇄</div>
            <div className="role-card">
              <h4>🚪 {t('playerB')}</h4>
              <p>{lang === 'zh' ? '观察信号记录，按顺序复现结印，开启石门。' : 'Watches the signal log and reproduces the signs in order.'}</p>
            </div>
          </div>
          <button className="btn gold xl" onClick={start}>{t('start')}</button>
        </div>
      )}

      {phase === 'phaseA' && (
        <div className="coop-stage">
          <h3 className="phase-tag">{t('playerA')} — {t('coopPhaseA')}</h3>
          <div className="coop-cols">
            <div className="coop-info">
              <p className="secret-note">🔐 {lang === 'zh' ? '仅 A 可见：开门结印序列' : 'Visible to A only: the door sequence'}</p>
              <div className="seq-list">
                {seq.map((id, i) => (
                  <span key={id} className={`seq-chip ${i < aIdx ? 'done' : i === aIdx ? 'cur' : ''}`}>
                    {i < aIdx ? '✓' : SIGN_MAP[id].emoji} {pick(SIGN_MAP[id])}
                  </span>
                ))}
              </div>
              <div className="switch-note">🔄 {t('switchRole')} → {t('playerB')}</div>
            </div>
            <div className="coop-cam">
              <CameraPanel
                label={t('playerA')}
                target={aTarget}
                hint={aTarget ? `${t('transmit')}「${pick(SIGN_MAP[aTarget])}」` : t('coopPhaseB')}
                onResult={(r) => {
                  if (r.success) {
                    link.send({ type: 'sign', signId: r.signId, seq: aIdx });
                    if (aIdx + 1 >= seq.length) {
                      setPhase('phaseB');
                      toast(t('coopConfirmSwitch') + ' B', '🔄');
                    } else setAIdx(aIdx + 1);
                  }
                }}
              />
            </div>
            <div className="coop-log">
              <h4>{t('signalLog')}</h4>
              {log.length === 0 && <p className="muted">···</p>}
              {log.map((entry) => {
                const [, id] = entry.split(':');
                return <span key={entry} className="log-chip">{SIGN_MAP[id]?.emoji} {id && pick(SIGN_MAP[id])}</span>;
              })}
            </div>
          </div>
        </div>
      )}

      {phase === 'phaseB' && (
        <div className="coop-stage">
          <h3 className="phase-tag">{t('playerB')} — {t('coopPhaseB')}</h3>
          <div className="coop-cols">
            <div className="coop-log tall">
              <h4>{t('signalLog')}</h4>
              {log.map((entry, i) => {
                const [, id] = entry.split(':');
                return <span key={entry} className={`log-chip ${i < bIdx ? 'done' : i === bIdx ? 'cur' : ''}`}>{SIGN_MAP[id]?.emoji} {id && pick(SIGN_MAP[id])}</span>;
              })}
            </div>
            <div className="coop-cam">
              <CameraPanel
                label={t('playerB')}
                target={bTarget}
                hint={bTarget ? `${t('castPrompt')}「${pick(SIGN_MAP[bTarget])}」` : undefined}
                onResult={(r) => {
                  if (r.success) {
                    if (bIdx + 1 >= seq.length) {
                      setPhase('done');
                      useStore.getState().clearCoop();
                    } else setBIdx(bIdx + 1);
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {phase === 'done' && (
        <div className="end-screen cleared">
          <h2>🏛️ {t('coopWin')}</h2>
          <p className="xp-big">+50 {t('xp')}</p>
          <div className="center btn-row">
            <button className="btn gold" onClick={start}>{t('retry')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
