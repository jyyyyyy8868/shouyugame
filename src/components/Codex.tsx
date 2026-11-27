import { SIGNS, LEVELS } from '../data/signs';
import { CATALOG } from '../data/catalog';
import { COMBOS } from '../data/combos';
import { useStore } from '../store';
import { useT, usePick, useLang } from '../i18n';

export default function Codex() {
  const t = useT();
  const pick = usePick();
  const lang = useLang();
  const s = useStore();

  return (
    <div className="page codex">
      <header className="page-head">
        <h2>🗝️ {t('codexTitle')}</h2>
        <p className="muted">{t('codexSub')}</p>
      </header>

      {LEVELS.map(({ level, zh, en }) => (
        <section key={level}>
          <h3 className="lv-title"><span className="lv-chip">Level {level}</span>{lang === 'zh' ? zh : en}</h3>
          <div className="codex-grid">
            {SIGNS.filter((sg) => sg.level === level).map((sg) => {
              const unlocked = s.unlocked.includes(sg.id);
              const m = s.mastery[sg.id];
              if (!unlocked) {
                return (
                  <div key={sg.id} className="codex-cell locked">
                    <div className="cc-emoji">❓</div>
                    <b>{t('lockedSign')}</b>
                    <p className="muted">{t('lockedHint')}</p>
                  </div>
                );
              }
              return (
                <div key={sg.id} className="codex-cell">
                  <div className="cc-head">
                    <span className="cc-emoji" data-anim={sg.anim}>{sg.emoji}</span>
                    <div>
                      <b>{pick(sg)}</b>
                      <i>{lang === 'zh' ? sg.en : sg.zh}</i>
                    </div>
                  </div>
                  <p className="cc-skill">{sg.skill.icon} {pick(sg.skill.name)}</p>
                  <div className="cc-stats">
                    <span>{t('practiceCount')} × {m?.count ?? 0}</span>
                    <span>{t('lastPractice')} {m?.last ? new Date(m.last).toLocaleDateString() : t('never')}</span>
                  </div>
                  <div className="mastery-bar"><div style={{ width: `${m?.score ?? 0}%` }} /></div>
                  {sg.source && <p className="cc-src">📄 {sg.source}</p>}
                  <p className={`cc-review ${(m?.score ?? 0) < 60 ? 'warn' : 'ok'}`}>
                    {(m?.score ?? 0) < 60 ? `🔁 ${t('reviewHint')}` : `✓ ${t('masteredWell')}`}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* 词库目录：待补充动作数据（不虚构手语） */}
      <section className="catalog-section">
        <h3 className="lv-title">
          <span className="lv-chip pending">⏳ {t('catTitle')} · {CATALOG.length}</span>
        </h3>
        <p className="cat-note">{t('catNote')}</p>
        <div className="codex-grid">
          {CATALOG.map((c) => (
            <div key={c.id} className="codex-cell pending-cell">
              <div className="cc-head">
                <span className="cc-emoji">{c.emoji}</span>
                <div>
                  <b>{lang === 'zh' ? c.zh : c.en} <span className="elem-badge pending-badge">{t('pendingTag')}</span></b>
                  <i>{lang === 'zh' ? c.en : c.zh}</i>
                </div>
              </div>
              <p className="cc-skill">{c.skill.icon} {lang === 'zh' ? c.skill.name.zh : c.skill.name.en}</p>
              <p className="cc-scene">🎮 {t('sceneTag')} · {lang === 'zh' ? c.scene.zh : c.scene.en}</p>
              <p className="cc-combo">🔗 {t('comboPlanTag')} · {lang === 'zh'
                ? COMBOS.find((cb) => cb.signs[0] === c.id)?.name.zh
                : COMBOS.find((cb) => cb.signs[0] === c.id)?.name.en}</p>
              <p className="cc-review warn">{t('pendingHint')}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
