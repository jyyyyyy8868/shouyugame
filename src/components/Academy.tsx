import { useState } from 'react';
import { SIGNS, SIGN_MAP, LEVELS, VerifyState, SignDef, ELEM_INFO, ELEMENT_OF } from '../data/signs';
import { CATALOG } from '../data/catalog';
import { SOURCED_SPECS } from '../data/sourcedSpecs';
import { useStore } from '../store';
import { useT, usePick, useLang } from '../i18n';
import { toast } from '../ui';
import CameraPanel from './CameraPanel';

const SPEC_BY_ID = new Map(SOURCED_SPECS.map((s) => [s.id, s]));

/** 动作要领详解：手形/位置/动作的详细描述（与识别判定规则一致） */
type Bi = { zh: string; en: string };
const SHAPE_DETAIL: Record<string, Bi> = {
  fist: { zh: '四指并拢向掌心卷曲，拇指压在食指与中指的第二指节上，整只手握成结实的拳头', en: 'Curl four fingers into the palm, thumb pressing over them — a firm fist' },
  thumb: { zh: '其余四指收拢握拳，拇指单独向上伸直竖起', en: 'Fist with the thumb alone extended upward' },
  thumbIndex: { zh: '拇指与食指指尖轻轻捏合（像捏一枚硬币），其余三指自然弯曲收向掌心', en: 'Pinch thumb and index tips together, other fingers relaxed into the palm' },
  index: { zh: '其余四指收拢握拳，食指单独伸直、指关节不要弯曲', en: 'Index finger straight, other fingers closed into a fist' },
  flat: { zh: '五指并拢伸直、手掌摊平，指缝不留空隙', en: 'Flat hand, all fingers together and straight' },
  open: { zh: '五根手指全部张开、彼此分开，手掌完全舒展', en: 'All five fingers spread apart, palm fully open' },
  claw: { zh: '五指微曲、指尖朝向掌心方向，整体像猫爪弯曲的弧度', en: 'Fingers gently curved like a cat claw' },
  cupped: { zh: '手掌微微弯曲成浅碗/杯状，掌心朝内', en: 'Hand gently curved like a shallow bowl' },
  pointTwo: { zh: '食指与中指并拢伸直（两指紧贴），其余三指收拢握拳', en: 'Index and middle fingers straight and together, others closed' },
  V: { zh: '食指与中指伸直并分开成 V 形，其余手指收拢', en: 'Index and middle fingers spread in a V, others closed' },
  twoFists: { zh: '两只手分别握成结实的拳头', en: 'Both hands as firm fists' },
  twoFlat: { zh: '两只手五指并拢伸直、手掌摊平', en: 'Both hands flat, fingers together' },
  twoOpen: { zh: '两只手五指全部张开舒展', en: 'Both hands fully open' },
  twoIndex: { zh: '两只手各伸直一根食指，其余手指收拢', en: 'Both hands index finger only' },
  fingertipRoof: { zh: '双手指尖相对、指尖相抵，掌心之间留出空间，搭成屋顶形状', en: 'Fingertips touching, palms apart — like a roof' },
};
const ZONE_DETAIL: Record<string, Bi> = {
  forehead: { zh: '举到额头高度（眉毛上方）——以你自己的头部为基准，凑近/离远判定会自动跟随', en: 'At forehead height (above eyebrows), anchored to your head' },
  temple: { zh: '举到太阳穴旁（眼角外侧上方）', en: 'Beside your temple' },
  eye: { zh: '举到眼睛前方的高度', en: 'At eye level in front of you' },
  nose: { zh: '举到鼻子前方', en: 'In front of your nose' },
  mouth: { zh: '举到嘴部前方（下巴上方一点）', en: 'In front of your mouth' },
  chin: { zh: '举到下巴附近', en: 'Near your chin' },
  cheek: { zh: '举到脸颊旁', en: 'Beside your cheek' },
  ear: { zh: '举到耳朵旁边', en: 'Beside your ear' },
  chest: { zh: '放在胸前——大约在下巴下方一至两个头高的位置', en: 'On your chest, below the chin' },
  heart: { zh: '贴在心口位置（胸口正中）', en: 'Over your heart' },
  shoulder: { zh: '举到肩膀高度', en: 'At shoulder height' },
  waist: { zh: '放在腰部高度', en: 'At waist height' },
  belly: { zh: '放在腹部高度', en: 'At belly height' },
  head: { zh: '举到头顶高度', en: 'At the top of your head' },
  up: { zh: '举过头顶', en: 'Above your head' },
  neutral: { zh: '放在身前自然位置即可', en: 'Anywhere naturally in front of you' },
  front: { zh: '放在身前自然位置即可', en: 'Anywhere naturally in front of you' },
  side: { zh: '放在身前自然位置即可', en: 'Anywhere naturally in front of you' },
};
const MOTION_DETAIL: Record<string, Bi> = {
  still: { zh: '保持手势静止 1~2 秒，不要晃动——静止才是这个动作的关键', en: 'Hold still 1–2 seconds; stillness is the key' },
  tap2: { zh: '朝目标位置上下轻点 2 次，节奏均匀、幅度不用大', en: 'Tap twice, evenly, small amplitude' },
  tapOnce: { zh: '轻轻点一下即可，动作放慢', en: 'One gentle tap, slow and clear' },
  shakeX2: { zh: '以手腕带动左右摆动 2~3 次，幅度明显', en: 'Shake left-right 2–3 times from the wrist' },
  shakeY2: { zh: '上下摆动 2~3 次，幅度明显', en: 'Shake up-down 2–3 times' },
  moveUp: { zh: '手掌从低位向上平稳移动一段明显距离', en: 'Move the hand upward a clear distance' },
  moveDown: { zh: '手掌向下平稳移动一段明显距离', en: 'Move the hand downward a clear distance' },
  moveOut: { zh: '手掌向外/向前推出去，动作幅度要看得出来', en: 'Push the hand outward, clearly' },
  rotate: { zh: '以手腕为轴连续转动（可画小圈），转两圈以上更稳', en: 'Rotate from the wrist, two circles or more' },
  rub: { zh: '拇指指尖来回捻搓几次（像捻纸币/数钱的动作）', en: 'Rub thumb-tip back and forth (like counting bills)' },
  bounce2: { zh: '手掌上下点动，像轻拍一个浮在水面的球', en: 'Bounce the hand up and down gently' },
  circle: { zh: '在空中画一个连贯的圈，不要停顿', en: 'Draw one smooth circle in the air' },
  flipUp: { zh: '手掌翻转、掌心转向上方，同时可微微抬起', en: 'Flip the palm upward, slightly rising' },
  cross: { zh: '手指（或双手）交叉并相互靠拢', en: 'Cross / bring fingers or hands together' },
  approach: { zh: '手掌向身体或目标方向收回靠近', en: 'Draw the hand inward toward the body' },
};

export default function Academy() {
  const t = useT();
  const pick = usePick();
  const s = useStore();
  const [active, setActive] = useState<SignDef | null>(null);

  return (
    <div className="page academy">
      <header className="page-head">
        <h2>📖 {t('academyTitle')}</h2>
        <p className="muted">{t('academySub')}</p>
      </header>
      <p className="cat-note">{t('academyPendingNote')}</p>

      {LEVELS.map(({ level, zh, en }) => (
        <section key={level} className="lv-section">
          <h3 className="lv-title">
            <span className="lv-chip">Level {level}</span>
            {s.lang === 'zh' ? zh : en}
          </h3>
          <div className="sign-grid">
            {SIGNS.filter((sg) => sg.level === level).map((sg) => {
              const m = s.mastery[sg.id];
              const unlocked = s.unlocked.includes(sg.id);
              return (
                <button key={sg.id} className={`sign-tile ${unlocked ? 'unlocked' : ''}`} onClick={() => setActive(sg)}>
                  <span className="st-emoji" data-anim={sg.anim}>{sg.emoji}</span>
                  <b>{pick(sg)} <span className={`elem-badge ${ELEM_INFO[ELEMENT_OF[sg.id]].css}`}>{ELEM_INFO[ELEMENT_OF[sg.id]].icon}</span></b>
                  <i>{s.lang === 'zh' ? sg.en : sg.zh}</i>
                  <VerifyBadge state={sg.verify} />
                  {m && <div className="mastery-bar"><div style={{ width: `${m.score}%` }} /></div>}
                  <span className={`st-lock ${unlocked ? 'on' : ''}`}>{unlocked ? `🜲 ${t('unlockedTag')}` : t('lockedSign')}</span>
                </button>
              );
            })}
            {/* 待补充词条（依据国家通用手语词典校对中，不可练习） */}
            {CATALOG.filter((c) => c.level === level).map((c) => (
              <div key={c.id} className="sign-tile pending" title={t('pendingHint')}>
                <span className="st-emoji">{c.emoji}</span>
                <b>{s.lang === 'zh' ? c.zh : c.en} <span className="elem-badge pending-badge">⏳</span></b>
                <i>{s.lang === 'zh' ? c.en : c.zh}</i>
                <span className="st-lock">{t('pendingTag')}</span>
              </div>
            ))}
          </div>
        </section>
      ))}

      {active && <PracticeModal sign={active} onClose={() => setActive(null)} />}
    </div>
  );
}

function VerifyBadge({ state }: { state: VerifyState }) {
  const t = useT();
  return <span className={`badge ${state}`}>{state === 'verified' ? '✓ ' : state === 'reference' ? '≈ ' : '⏳ '}{t(state)}</span>;
}

function PracticeModal({ sign, onClose }: { sign: SignDef; onClose: () => void }) {
  const t = useT();
  const pick = usePick();
  const lang = useLang();
  const s = useStore();
  const m = s.mastery[sign.id];
  const [justDone, setJustDone] = useState(false);
  const sp = SPEC_BY_ID.get(sign.id);
  const detail = sp ? { shape: SHAPE_DETAIL[sp.spec.handshape], zone: ZONE_DETAIL[sp.spec.zone], motion: MOTION_DETAIL[sp.spec.motion] } : null;

  return (
    <div className="modal-veil" onClick={onClose}>
      <div className="modal practice" onClick={(e) => e.stopPropagation()}>
        <header className="pm-head">
          <span className="st-emoji big" data-anim={sign.anim}>{sign.emoji}</span>
          <div>
            <h3>{pick(sign)} <small>{lang === 'zh' ? sign.en : sign.zh}</small></h3>
            <VerifyBadge state={sign.verify} />
          </div>
        </header>

        <div className="pm-body">
          <div className="pm-left">
            <h4>{t('actionBreakdown')}</h4>
            <ol className="steps">
              {sign.steps[lang].map((st, i) => (
                <li key={i}><b>{t('step')} {i + 1}</b>{st}</li>
              ))}
            </ol>
            {detail && (
              <div className="steps-detail">
                <b className="sd-title">{t('detailTitle')}</b>
                <ul>
                  <li><b>{t('detailHand')}：</b>{pick(detail.shape)}</li>
                  <li><b>{t('detailZone')}：</b>{pick(detail.zone)}</li>
                  <li><b>{t('detailMotion')}：</b>{pick(detail.motion)}</li>
                </ul>
              </div>
            )}
            {sign.verify === 'pending' && <p className="warn-note">⚠️ {lang === 'zh' ? '该词为游戏技能词，动作描述为占位示意，待替换为经过验证的手语资料。' : 'This is a game-skill word; its description is a placeholder pending verified sign language data.'}</p>}

            <div className="skill-card mini" style={{ ['--tint' as any]: `#${sign.skill.tint.toString(16).padStart(6, '0')}` }}>
              <div className="sc-top">
                <span className="sc-icon">{sign.skill.icon}</span>
                <div>
                  <b>{t('skillCard')} · {pick(sign.skill.name)}</b>
                  <i className="sc-type">{t(`skillType_${sign.skill.type}`)}</i>
                </div>
              </div>
              <p>{pick(sign.skill.effect)}</p>
            </div>

            {m && (
              <div className="pm-stats">
                <span>{t('practiceCount')} × {m.count}</span>
                <span>{t('mastery')} {m.score}%</span>
                <span>{t('lastPractice')} {m.last ? new Date(m.last).toLocaleDateString() : t('never')}</span>
              </div>
            )}
            <p className="demo-note">{t('demoNote')}</p>
            <p className="demo-note">{t('recognitionNote')}</p>
          </div>

          <div className="pm-right">
            <h4>{t('imitate')}</h4>
            <CameraPanel
              target={sign.id}
              hint={`${t('castPrompt')}「${pick(sign)}」`}
              onResult={(r) => {
                if (r.success) {
                  useStore.getState().completePractice(sign.id, 80 + Math.round(r.confidence * 0.2));
                  setJustDone(true);
                  toast(t('practiceDone'), '🜲');
                }
              }}
            />
            {justDone && (
              <button className="btn gold wide" onClick={onClose}>
                🜲 {t('practiceDone')}
              </button>
            )}
          </div>
        </div>
        <button className="btn ghost" onClick={onClose}>{t('close')}</button>
      </div>
    </div>
  );
}
