import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, Check, CheckCircle2,
  ChevronDown, CircleHelp, ClipboardCheck, FileText, Info, LockKeyhole,
  Menu, ShieldCheck, Save, RotateCcw, Layers,
} from 'lucide-react';
import { sendSubmission, useConfig } from '@/lib/api';
import type { FormConfig, SubmissionInput } from '@/lib/api';
import { isAnswered, parts, unitTypeNames, visibleQuestions } from '@/lib/questions';
import type { Answer, Answers, Part, Question, UnitType } from '@/lib/questions';
import { TERM_VERSION } from '@/lib/termo';
import TermoPage from '@/pages/termo';
import { ErrorBoundary } from '@/components/error-boundary';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter, Link } from 'wouter';
import './index.css';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const storageKey = 'pdtic-ufrr-levantamento-draft-v1';
const unitTypes = Object.keys(unitTypeNames) as UnitType[];

type Draft = {
  step: 'profile' | 'survey';
  consentAccepted?: boolean;
  unitType?: UnitType;
  unitTypeOther: string;
  unitName: string;
  respondentName: string;
  respondentRole: string;
  activePart?: string;
  answers: Answers;
};

function emptyDraft(): Draft {
  return { step: 'profile', unitTypeOther: '', unitName: '', respondentName: '', respondentRole: '', answers: {} };
}
function readDraft(): Draft {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) return { ...emptyDraft(), ...JSON.parse(saved) };
  } catch { /* Um rascunho danificado nunca deve impedir uma resposta nova. */ }
  return emptyDraft();
}

/** Perguntas que o respondente vê, conforme o tipo de unidade. */
function questionsFor(part: Part, unit: UnitType | undefined): Question[] {
  return visibleQuestions(part, unit).flatMap((g) => g.questions);
}
function requiredFor(unit: UnitType | undefined): Question[] {
  return parts.flatMap((p) => questionsFor(p, unit)).filter((q) => q.required);
}

function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="brand-mark" data-testid="link-home">
      <span className="brand-symbol" aria-hidden="true"><span /><span /><span /></span>
      {!compact && <span className="brand-copy"><b>PDTIC UFRR</b><small>Levantamento de Necessidades de TIC</small></span>}
    </Link>
  );
}

function Topbar() {
  return (
    <header className="topbar">
      <Wordmark />
      <span className="topbar-tag" data-testid="text-topbar-tag">DGTI-UFRR</span>
    </header>
  );
}

function LoadingState({ label = 'Carregando o formulário' }: { label?: string }) {
  return <div className="loading-panel" role="status" data-testid="status-loading">
    <div className="skeleton-line wide" /><div className="skeleton-line" /><div className="skeleton-block" />
    <span>{label}</span>
  </div>;
}
function ErrorState({ retry, message = 'Não foi possível carregar os dados.' }: { retry: () => void; message?: string }) {
  return <div className="state-panel error-panel" role="alert" data-testid="status-error">
    <span className="state-icon"><Activity size={19} /></span><div><b>Algo não saiu como esperado</b><p>{message}</p></div>
    <button className="button button-outline button-small" onClick={retry} data-testid="button-retry">Tentar novamente</button>
  </div>;
}
function Notice({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'warning' | 'success' }) {
  return <div className={`notice notice-${tone}`} role="status">{children}</div>;
}

function HomePage() {
  const configQuery = useConfig();
  const [draft, setDraft] = useState<Draft>(readDraft);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [submitState, setSubmitState] = useState<'idle' | 'pending' | 'error'>('idle');
  const [submitErrorDetail, setSubmitErrorDetail] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [returning, setReturning] = useState(() => draft.step === 'survey');
  const config = configQuery.data;
  const consent = Boolean(draft.consentAccepted);
  const ready = Boolean(config?.surveyReady && config.submitUrl && config.estimatedMinutes !== null);
  const activePart = parts.find((p) => p.id === draft.activePart) ?? parts[0];
  const required = useMemo(() => requiredFor(draft.unitType), [draft.unitType]);
  const answeredCount = required.filter((q) => isAnswered(q, draft.answers[q.id])).length;
  const allDone = answeredCount === required.length;
  const profileReady = Boolean(draft.unitType && (draft.unitType !== 'outra' || draft.unitTypeOther.trim())
    && draft.unitName.trim() && draft.respondentName.trim() && draft.respondentRole.trim());

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(draft)); } catch { /* O armazenamento pode estar indisponível. */ }
  }, [draft]);

  function updateDraft(patch: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }
  function updateAnswer(id: string, value: Answer) {
    setDraft((current) => ({ ...current, answers: { ...current.answers, [id]: value } }));
  }
  const scrollPending = useRef(false);
  function goToPart(index: number) {
    const next = parts[index];
    if (next) {
      updateDraft({ activePart: next.id });
      scrollPending.current = true;
    }
  }
  useEffect(() => {
    if (!scrollPending.current) return;
    scrollPending.current = false;
    requestAnimationFrame(() => document.getElementById('participar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [activePart.id]);
  function saveForLater() {
    try { localStorage.setItem(storageKey, JSON.stringify(draft)); } catch { /* O armazenamento pode estar indisponível. */ }
    setSavedNotice(true);
  }
  function continueWhereStopped() {
    const next = required.find((q) => !isAnswered(q, draft.answers[q.id]));
    const part = next ? parts.find((p) => questionsFor(p, draft.unitType).includes(next)) : parts[parts.length - 1];
    setReturning(false);
    if (part && part.id !== activePart.id) updateDraft({ activePart: part.id });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const target = (next && document.querySelector(`[data-testid="card-question-${next.id}"]`)) || document.getElementById('participar');
      target?.scrollIntoView({ behavior: 'smooth', block: next ? 'center' : 'start' });
    }));
  }
  useEffect(() => { setSavedNotice(false); }, [draft.answers]);

  function submit() {
    if (!ready || !consent || !allDone || !profileReady || !draft.unitType || !config?.submitUrl) return;
    if (submitState === 'pending') return;
    // Só vão as respostas das perguntas que o respondente viu.
    const visibleIds = new Set(parts.flatMap((p) => questionsFor(p, draft.unitType)).map((q) => q.id));
    const answers: Answers = {};
    Object.entries(draft.answers).forEach(([id, value]) => { if (visibleIds.has(id)) answers[id] = value; });
    const payload: SubmissionInput = {
      consentAccepted: true,
      termVersion: TERM_VERSION,
      unitType: draft.unitType,
      unitTypeOther: draft.unitType === 'outra' ? draft.unitTypeOther.trim() : null,
      unitName: draft.unitName.trim(),
      respondentName: draft.respondentName.trim(),
      respondentRole: draft.respondentRole.trim(),
      answers,
    };
    setSubmitState('pending');
    sendSubmission(config.submitUrl, payload).then((result) => {
      try { localStorage.removeItem(storageKey); } catch { /* O armazenamento pode estar indisponível. */ }
      setDraft(emptyDraft());
      setSubmitState('idle');
      setReceipt(result.id);
      window.scrollTo({ top: 0 });
    }).catch((error: unknown) => {
      setSubmitErrorDetail(error instanceof Error ? error.message : String(error));
      setSubmitState('error');
    });
  }
  function startOver() {
    setSubmitState('idle');
    setReceipt(null);
    window.scrollTo({ top: 0 });
  }

  if (receipt) return <SubmissionSuccess receipt={receipt} onHome={startOver} />;

  return (
    <main className="public-shell">
      <Topbar />
      <section className="hero-wrap">
        <div className="hero-main fade-up">
          <h1 className="serif">Levantamento de necessidades <em>para o <span className="nowrap">PDTIC UFRR.</span></em></h1>
          <p className="hero-lede">Conte quais desafios, processos e oportunidades da sua unidade a tecnologia da informação pode apoiar nos próximos anos.</p>
          <div className="hero-meta">
            <span><ClipboardCheck size={16} /> 20 perguntas</span><i />
            <span><Layers size={16} /> 7 partes</span><i />
            <span><ShieldCheck size={16} /> Dados tratados pela LGPD</span>
          </div>
        </div>
        <aside className="hero-aside fade-up fade-delay-1">
          <div className="instrument-stamp"><span>LEVANTAMENTO</span><b>TIC</b><small>NECESSIDADES DAS UNIDADES</small><div className="stamp-line" /><small>UFRR · DGTI</small></div>
          <p>O foco são os processos e os objetivos da unidade — não a compra de equipamentos.</p>
        </aside>
      </section>

      <section className="readiness-band" data-testid="status-survey-readiness">
        <div className={`readiness-icon ${ready ? 'ready' : ''}`}>{ready ? <CheckCircle2 size={21} /> : <LockKeyhole size={20} />}</div>
        <div className="readiness-copy">
          <span className="eyebrow-small">{ready ? 'PRONTO PARA RESPONDER' : 'FORMULÁRIO EM PREPARAÇÃO'}</span>
          <h2>{ready ? 'O levantamento está aberto.' : 'O levantamento ainda não está aberto.'}</h2>
          <p>{ready ? 'Identifique sua unidade e comece. Você pode parar e continuar depois, neste aparelho.' : 'O formulário será liberado quando a equipe do PDTIC conectar a planilha e informar a duração estimada.'}</p>
        </div>
        <div className="readiness-details">
          <div><span>DURAÇÃO</span>{configQuery.isLoading ? <b>Consultando…</b> : config?.estimatedMinutes !== null && config?.estimatedMinutes !== undefined ? <b>{config.estimatedMinutes} min</b> : <b className="unset">Não informada</b>}<small className="readiness-note" data-testid="text-save-note">Salve seu progresso e reinicie de onde parou.</small></div>
        </div>
      </section>
      {ready && returning && <section className="welcome-back" data-testid="banner-welcome-back">
        <div className="welcome-icon"><RotateCcw size={20} /></div>
        <div className="welcome-copy"><span className="eyebrow-small">BEM-VINDO DE VOLTA</span><h2>Suas respostas estão salvas neste aparelho.</h2><p>Você respondeu {answeredCount} de {required.length} perguntas obrigatórias. Continue de onde parou.</p></div>
        <button type="button" className="button button-primary" onClick={continueWhereStopped} data-testid="button-continue">Continuar de onde parei <ArrowRight size={16} /></button>
      </section>}
      {configQuery.isError && <ErrorState retry={() => configQuery.refetch()} message="A configuração do formulário não respondeu. Tente atualizar a página." />}

      <section className="intro-grid">
        <div className="intro-block">
          <span className="section-number">PROPÓSITO</span>
          <h2 className="serif">Quem conhece<br />o trabalho da unidade<br />sabe o que falta.</h2>
          <p>Este levantamento tem por objetivo identificar necessidades institucionais relacionadas aos processos de ensino, pesquisa, extensão, assistência estudantil e gestão acadêmica.</p>
          <p className="intro-note"><Info size={15} /> Solicitações de equipamentos (computadores, notebooks, impressoras, projetores e similares) serão tratadas em planejamento específico de infraestrutura e não constituem o foco principal deste levantamento.</p>
        </div>
        <div className="four-dimensions">
          <span className="section-number">PARTES DO FORMULÁRIO</span>
          <div className="dimension-list">
            {parts.map((part) => <div className="dimension-row" key={part.id}>
              <span className="dimension-index">{part.index}</span><div><b>{part.label}</b><p>{part.description}</p></div><ArrowUpRight size={16} />
            </div>)}
          </div>
          <div className="rating-key"><span className="rating-key-dot" /> A Parte IV muda conforme o tipo de unidade</div>
        </div>
      </section>

      <section className="privacy-strip">
        <div className="privacy-mark"><LockKeyhole size={19} /></div>
        <div><b>Proteção de dados.</b><p>Pedimos o nome e o cargo de quem preenche apenas para eventuais esclarecimentos sobre as respostas. Esses dados são usados somente na elaboração do PDTIC, seguem a LGPD (Lei nº 13.709/2018) e não aparecem nos resultados divulgados, que são apresentados por unidade ou de forma agregada.</p><div className="privacy-tag">USO RESTRITO À EQUIPE DO PDTIC</div></div>
      </section>

      <section className="participate" id="participar">
        <div className="participate-heading">
          <span className="section-number">SUA CONTRIBUIÇÃO</span>
          <h2 className="serif">Pronto para responder?</h2>
        </div>
        {configQuery.isLoading ? <LoadingState label="Preparando o formulário" /> :
          !ready ? <div className="closed-card"><div className="closed-seal"><LockKeyhole size={20} /></div><div><b>Formulário temporariamente indisponível</b><p>Esta página permanecerá aberta para consulta. Nenhuma resposta pode ser enviada antes da abertura do levantamento.</p></div><span className="closed-state">AGUARDANDO CONFIGURAÇÃO</span></div> :
          draft.step === 'profile' ? <ProfileSetup draft={draft} onChange={updateDraft} consent={consent} valid={profileReady} config={config} onStart={() => { setReturning(false); updateDraft({ step: 'survey', activePart: parts[0].id }); }} />
            : <SurveyWorkspace draft={draft} activePart={activePart} answeredCount={answeredCount} total={required.length} allDone={allDone} onAnswer={updateAnswer} onNavigate={goToPart} onEditProfile={() => updateDraft({ step: 'profile' })} onSubmit={submit} submitPending={submitState === 'pending'} submitError={submitState === 'error'} saved={savedNotice} onSave={saveForLater} />}
        {submitState === 'error' && <ErrorState retry={submit} message={`Sua resposta não foi enviada. Verifique sua conexão e tente de novo; as informações continuam salvas neste aparelho.${submitErrorDetail ? ` Detalhe: ${submitErrorDetail}` : ''}`} />}
      </section>
      <Footer />
    </main>
  );
}

function TextField({ id, label, hint, value, onChange, placeholder }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <div className="experience-field">
    <label htmlFor={id}>{label}</label>
    {hint && <p>{hint}</p>}
    <input id={id} type="text" className="text-input" maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} data-testid={`input-${id}`} />
  </div>;
}

function ProfileSetup({ draft, onChange, consent, valid, config, onStart }: {
  draft: Draft; onChange: (patch: Partial<Draft>) => void; consent: boolean; valid: boolean;
  config: FormConfig | undefined; onStart: () => void;
}) {
  return <div className="setup-card fade-up">
    <div className="setup-head"><div><span className="section-number">PRIMEIRO, SUA UNIDADE</span><h3>Identificação da unidade</h3></div></div>
    <div className="setup-grid">
      <fieldset className="form-fieldset"><legend>Unidade</legend>
        <div className="profile-options">
          {unitTypes.map((unit) => <label key={unit} className={`profile-option ${draft.unitType === unit ? 'selected' : ''}`}>
            <input type="radio" name="unit-type" value={unit} checked={draft.unitType === unit} onChange={() => onChange({ unitType: unit })} data-testid={`input-unit-${unit}`} />
            <span className="radio-custom" /><span>{unitTypeNames[unit]}</span>{draft.unitType === unit && <Check size={15} />}
          </label>)}
        </div>
        {draft.unitType === 'outra' && <input type="text" className="text-input other-input" maxLength={200} value={draft.unitTypeOther} onChange={(e) => onChange({ unitTypeOther: e.target.value })} placeholder="Qual? Ex.: Pró-Reitoria, Diretoria, Núcleo" aria-label="Qual outro tipo de unidade" data-testid="input-unit-other" />}
      </fieldset>
      <div className="field-stack">
        <TextField id="unit-name" label="Nome da unidade" value={draft.unitName} onChange={(v) => onChange({ unitName: v })} placeholder="Ex.: Coordenação do Curso de Administração" />
        <TextField id="respondent-name" label="Responsável pelo preenchimento" value={draft.respondentName} onChange={(v) => onChange({ respondentName: v })} placeholder="Nome completo" />
        <TextField id="respondent-role" label="Cargo/Função" value={draft.respondentRole} onChange={(v) => onChange({ respondentRole: v })} placeholder="Ex.: Coordenador(a) de curso" />
      </div>
    </div>
    <div className="consent-panel">
      <div className="consent-title"><FileText size={18} /><div><b>Antes de começar</b><p>Leia o Termo de Uso dos Dados e confirme abaixo.</p></div></div>
      <a href={`${basePath}/termo`} target="_blank" rel="noreferrer" className="tcle-link">Abrir termo ({TERM_VERSION}) <ArrowUpRight size={14} /></a>
      <label className="consent-check"><input type="checkbox" checked={consent} onChange={(e) => onChange({ consentAccepted: e.target.checked })} data-testid="input-consent" /><span className="check-box">{consent && <Check size={13} />}</span><span>Li o Termo de Uso dos Dados ({TERM_VERSION}) e respondo em nome da unidade indicada.</span></label>
    </div>
    <div className="setup-actions"><span><LockKeyhole size={14} /> Progresso salvo neste aparelho{config?.estimatedMinutes ? ` · cerca de ${config.estimatedMinutes} min` : ''}</span><button className="button button-primary" disabled={!valid || !consent} onClick={onStart} data-testid="button-begin-survey">{draft.step === 'profile' && Object.keys(draft.answers).length ? 'Voltar às perguntas' : 'Começar'} <ArrowRight size={16} /></button></div>
  </div>;
}

function OpenAnswer({ q, value, onChange }: { q: Extract<Question, { kind: 'open' }>; value: string; onChange: (v: string) => void }) {
  return <label className="additional-label question-textarea">{q.label ? <span className="sub-label">{q.label}</span> : <span className="sr-only">Resposta</span>}
    <textarea maxLength={4000} value={value} onChange={(e) => onChange(e.target.value)} placeholder={q.placeholder ?? 'Escreva sua resposta.'} data-testid={`input-${q.id}`} />
  </label>;
}

function MultiAnswer({ q, value, onChange }: { q: Extract<Question, { kind: 'multi' }>; value: { selected: string[]; other: string }; onChange: (v: { selected: string[]; other: string }) => void }) {
  const options = q.other ? [...q.options, 'Outro'] : q.options;
  const full = q.max !== undefined && value.selected.length >= q.max;
  function toggle(option: string) {
    const has = value.selected.includes(option);
    if (!has && full) return;
    onChange({ ...value, selected: has ? value.selected.filter((o) => o !== option) : [...value.selected, option] });
  }
  return <div>
    <div className="choice-grid">
      {options.map((option) => {
        const checked = value.selected.includes(option);
        const disabled = !checked && full;
        return <label key={option} className={`profile-option choice-option ${checked ? 'selected' : ''} ${disabled ? 'disabled' : ''}`}>
          <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggle(option)} data-testid={`input-${q.id}-${option}`} />
          <span className="check-box">{checked && <Check size={13} />}</span><span>{option}</span>
        </label>;
      })}
    </div>
    {q.max !== undefined && <p className="choice-count">{value.selected.length} de até {q.max} selecionadas</p>}
    {value.selected.includes('Outro') && <input type="text" className="text-input other-input" maxLength={300} value={value.other} onChange={(e) => onChange({ ...value, other: e.target.value })} placeholder="Qual?" aria-label="Descreva a opção Outro" data-testid={`input-${q.id}-other`} />}
  </div>;
}

function YesNoAnswer({ q, value, onChange }: { q: Extract<Question, { kind: 'yesno' }>; value: { yes: boolean | null; detail: string }; onChange: (v: { yes: boolean | null; detail: string }) => void }) {
  return <div>
    <div className="rating-options yesno-options">
      {[true, false].map((option) => <label key={String(option)} className={`rating-choice ${value.yes === option ? 'selected' : ''}`}>
        <input type="radio" name={q.id} checked={value.yes === option} onChange={() => onChange({ ...value, yes: option })} data-testid={`input-${q.id}-${option ? 'sim' : 'nao'}`} />
        <span className="rating-number">{option ? 'Sim' : 'Não'}</span>
      </label>)}
    </div>
    {value.yes === true && <label className="additional-label question-textarea"><span className="sub-label">{q.followUp}</span>
      <textarea maxLength={4000} value={value.detail} onChange={(e) => onChange({ ...value, detail: e.target.value })} placeholder="Descreva." data-testid={`input-${q.id}-detalhe`} />
    </label>}
  </div>;
}

function SingleAnswer({ q, value, onChange }: { q: Extract<Question, { kind: 'single' }>; value: string; onChange: (v: string) => void }) {
  return <div className="rating-options" style={{ gridTemplateColumns: `repeat(${q.options.length},minmax(0,1fr))` }}>
    {q.options.map((option) => <label key={option} className={`rating-choice ${value === option ? 'selected' : ''}`}>
      <input type="radio" name={q.id} checked={value === option} onChange={() => onChange(option)} data-testid={`input-${q.id}-${option}`} />
      <span className="rating-number">{option}</span>
    </label>)}
  </div>;
}

function MatrixAnswer({ q, value, onChange }: { q: Extract<Question, { kind: 'matrix' }>; value: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  return <div className="matrix-list">
    {q.rows.map((row) => <fieldset className="rating-field matrix-row" key={row}>
      <legend>{row}</legend>
      <div className="rating-options" style={{ gridTemplateColumns: `repeat(${q.levels.length},minmax(0,1fr))` }}>
        {q.levels.map((level) => <label key={level} className={`rating-choice ${value[row] === level ? 'selected' : ''}`}>
          <input type="radio" name={`${q.id}-${row}`} checked={value[row] === level} onChange={() => onChange({ ...value, [row]: level })} aria-label={`${row}: ${level}`} data-testid={`input-${q.id}-${row}-${level}`} />
          <span className="rating-caption">{level}</span>
        </label>)}
      </div>
    </fieldset>)}
  </div>;
}

function QuestionCard({ q, answer, onAnswer, position }: { q: Question; answer: Answer | undefined; onAnswer: (id: string, v: Answer) => void; position: string }) {
  const done = isAnswered(q, answer);
  const set = (v: Answer) => onAnswer(q.id, v);
  return <article className="requirement-card" data-testid={`card-question-${q.id}`}>
    <div className="requirement-topline"><span className="requirement-code">{String(q.number).padStart(2, '0')}</span><span className="requirement-position">{position}</span></div>
    <h3>{q.text}</h3>
    <div className="requirement-source"><span className="normativity-tag">{q.required ? 'Obrigatória' : 'Opcional'}</span>{'hint' in q && q.hint && <span className="legal-basis">{q.hint}</span>}{q.required && done && <span className="legal-basis answered-tag"><CheckCircle2 size={13} /> Respondida</span>}</div>
    <div className="question-body">
      {q.kind === 'open' && <OpenAnswer q={q} value={(answer as string) ?? ''} onChange={set} />}
      {q.kind === 'multi' && <MultiAnswer q={q} value={(answer as { selected: string[]; other: string }) ?? { selected: [], other: '' }} onChange={set} />}
      {q.kind === 'yesno' && <YesNoAnswer q={q} value={(answer as { yes: boolean | null; detail: string }) ?? { yes: null, detail: '' }} onChange={set} />}
      {q.kind === 'single' && <SingleAnswer q={q} value={(answer as string) ?? ''} onChange={set} />}
      {q.kind === 'matrix' && <MatrixAnswer q={q} value={(answer as Record<string, string>) ?? {}} onChange={set} />}
    </div>
  </article>;
}

function SurveyWorkspace({ draft, activePart, answeredCount, total, allDone, onAnswer, onNavigate, onEditProfile, onSubmit, submitPending, submitError, saved, onSave }: {
  draft: Draft; activePart: Part; answeredCount: number; total: number; allDone: boolean;
  onAnswer: (id: string, v: Answer) => void; onNavigate: (index: number) => void; onEditProfile: () => void;
  onSubmit: () => void; submitPending: boolean; submitError: boolean; saved: boolean; onSave: () => void;
}) {
  const currentIndex = parts.indexOf(activePart);
  const [showMenu, setShowMenu] = useState(false);
  const completion = Math.round((answeredCount / Math.max(total, 1)) * 100);
  const groups = visibleQuestions(activePart, draft.unitType);
  const partQuestions = groups.flatMap((g) => g.questions);
  return <div className="survey-layout fade-up">
    <aside className="survey-rail">
      <div className="rail-progress"><div className="rail-progress-top"><span>SEU PROGRESSO</span><b>{completion}%</b></div><div className="progress-track"><span style={{ width: `${completion}%` }} /></div><small>{answeredCount} de {total} perguntas obrigatórias</small></div>
      <nav className="dimension-nav" aria-label="Partes do formulário">
        <span className="nav-label">PARTES</span>
        {parts.map((part, index) => {
          const qs = questionsFor(part, draft.unitType);
          const req = qs.filter((q) => q.required);
          const done = req.filter((q) => isAnswered(q, draft.answers[q.id])).length;
          return <button key={part.id} className={`dimension-nav-item ${activePart.id === part.id ? 'active' : ''}`} onClick={() => { onNavigate(index); setShowMenu(false); }} data-testid={`button-part-${part.id}`}>
            <span className="dimension-nav-index">{part.index}</span><span className="dimension-nav-copy"><b>{part.label}</b><small>{req.length ? `${done}/${req.length} obrigatórias` : `${qs.length} opcionais`}</small></span>
            {req.length > 0 && done === req.length ? <CheckCircle2 size={16} className="nav-complete" /> : <span className="nav-chevron">{activePart.id === part.id ? 'EM CURSO' : ''}</span>}
          </button>;
        })}
      </nav>
      <div className="rail-privacy"><LockKeyhole size={15} /><p>{draft.unitName || 'Sua unidade'}<br /><button type="button" className="link-button" onClick={onEditProfile} data-testid="button-edit-profile">Alterar identificação</button></p></div>
    </aside>
    <section className="survey-content">
      <div className="survey-mobile-top">
        <button className="mobile-dimension-button" onClick={() => setShowMenu((current) => !current)} aria-expanded={showMenu} data-testid="button-toggle-parts"><Menu size={17} />{activePart.label}<ChevronDown size={14} /></button>
        {showMenu && <div className="mobile-dimension-menu">{parts.map((part, index) => <button key={part.id} onClick={() => { onNavigate(index); setShowMenu(false); }}>{part.index} — {part.label}</button>)}</div>}
        <span>{answeredCount}/{total}</span>
      </div>
      <div className="survey-heading"><div><span className="section-number">PARTE {activePart.index} / VII</span><h2 className="serif">{activePart.label}</h2><p>{activePart.description}</p></div><span className="dimension-count">{partQuestions.length} {partQuestions.length === 1 ? 'pergunta' : 'perguntas'}</span></div>
      <div className="scale-intro"><CircleHelp size={16} /><span>As perguntas marcadas como <b>Obrigatória</b> precisam ser respondidas para enviar. As demais são opcionais, mas ajudam muito o planejamento.</span></div>
      {groups.length === 0 ? <Notice tone="warning">Não há perguntas desta parte para o tipo de unidade escolhido.</Notice> : <div className="requirement-list">
        {groups.map((group, gi) => <div className="question-group" key={gi}>
          {group.title && <h3 className="subsection-title">{group.title}</h3>}
          {group.questions.map((q) => <QuestionCard key={q.id} q={q} answer={draft.answers[q.id]} onAnswer={onAnswer} position={`${partQuestions.indexOf(q) + 1} / ${partQuestions.length}`} />)}
        </div>)}
      </div>}
      <div className="survey-navigation">
        <button className="button button-outline nav-prev" disabled={currentIndex === 0} onClick={() => onNavigate(currentIndex - 1)} data-testid="button-previous-part"><ArrowLeft size={16} /> Anterior</button>
        <button type="button" className="button button-outline nav-save" onClick={onSave} data-testid="button-save-later"><Save size={16} /> Salvar e continuar depois</button>
        {currentIndex < parts.length - 1 && <button className="button button-primary nav-next" onClick={() => onNavigate(currentIndex + 1)} data-testid="button-next-part">Próxima parte <ArrowRight size={16} /></button>}
      </div>
      <p className={`save-status ${saved ? 'is-saved' : ''}`} role="status" data-testid="text-save-status"><CheckCircle2 size={15} /> {saved ? 'Respostas salvas neste aparelho. Pode fechar a página: ao voltar a este site, neste mesmo navegador, você continua de onde parou.' : 'Suas respostas são salvas automaticamente neste aparelho.'}</p>
      {currentIndex === parts.length - 1 && <div className="final-submit" id="survey-final-submit">
        <div className="final-submit-copy"><span className="section-number">ENVIO</span><h3>Uma última confirmação</h3><p>{allDone ? 'Todas as perguntas obrigatórias estão respondidas. Você pode enviar as necessidades da sua unidade.' : `Faltam perguntas obrigatórias. Respondidas: ${answeredCount} de ${total}.`}</p></div>
        <button className="button button-submit" disabled={!allDone || submitPending} onClick={onSubmit} data-testid="button-submit-survey">{submitPending ? 'Enviando resposta…' : 'Enviar respostas'}{!submitPending && <ArrowRight size={16} />}</button>
        {submitError && <p className="inline-error">Não foi possível enviar. Seu rascunho continua salvo.</p>}
      </div>}
    </section>
  </div>;
}

function SubmissionSuccess({ receipt, onHome }: { receipt: string; onHome: () => void }) {
  return <main className="success-page"><Topbar /><section className="success-card fade-up">
    <div className="success-icon"><Check size={27} /></div><span className="section-number">RESPOSTA REGISTRADA</span>
    <h1 className="serif">Obrigado pela<br />contribuição da sua unidade.</h1>
    <p>As necessidades informadas vão orientar a elaboração do PDTIC da UFRR.</p>
    <div className="receipt"><span>PROTOCOLO</span><b>{receipt}</b></div>
    <Notice tone="success">Guarde o protocolo caso precise falar com a equipe do PDTIC sobre esta resposta.</Notice>
    <button type="button" className="button button-primary" onClick={onHome} data-testid="button-success-home">Voltar à página inicial <ArrowRight size={16} /></button>
  </section><Footer /></main>;
}

function Footer() {
  return <footer className="footer"><div className="footer-row"><Wordmark /><span className="topbar-tag" data-testid="text-footer-tag">DGTI-UFRR</span></div><p className="footer-inpi" data-testid="text-footer-inpi">Levantamento de Necessidades de TIC · Elaboração do PDTIC · Diretoria de Gestão de Tecnologia da Informação · Universidade Federal de Roraima</p></footer>;
}

function Routes() {
  return <Switch>
    <Route path="/" component={HomePage} />
    <Route path="/termo" component={TermoPage} />
    <Route component={NotFound} />
  </Switch>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return <WouterRouter base={basePath}><RoutedErrorBoundary><Routes /></RoutedErrorBoundary></WouterRouter>;
}

export default App;
