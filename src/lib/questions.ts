/**
 * Perguntas do Levantamento de Necessidades de TIC para o PDTIC UFRR.
 * Para mudar uma pergunta, edite este arquivo e o arquivo planilha/Codigo.gs (lista COLUMNS).
 */

export type UnitType = 'graduacao' | 'pos_graduacao' | 'extensao' | 'assistencia' | 'outra';

export const unitTypeNames: Record<UnitType, string> = {
  graduacao: 'Coordenação de Curso de Graduação',
  pos_graduacao: 'Coordenação de Programa de Pós-Graduação',
  extensao: 'Coordenação de Extensão',
  assistencia: 'Coordenação de Assistência Estudantil',
  outra: 'Outra',
};

export type Question =
  | { kind: 'multi'; id: string; number: number; text: string; hint?: string; options: string[]; max?: number; other?: boolean; required: boolean }
  | { kind: 'single'; id: string; number: number; text: string; options: string[]; required: boolean }
  | { kind: 'open'; id: string; number: number; text: string; label?: string; placeholder?: string; required: boolean }
  | { kind: 'yesno'; id: string; number: number; text: string; followUp: string; required: boolean }
  | { kind: 'matrix'; id: string; number: number; text: string; rows: string[]; levels: string[]; required: boolean };

export interface Part {
  id: string;
  index: string;
  label: string;
  description: string;
  /** Subgrupos com título opcional e tipos de unidade que veem o subgrupo. */
  groups: { title?: string; units?: UnitType[]; questions: Question[] }[];
}

const pdiObjectives = [
  'Ampliar a Atuação na Sociedade',
  'Ampliar a Oferta de Ensino de Qualidade',
  'Ampliar o Impacto do Conhecimento Produzido',
  'Aprimorar a Maturidade em Governança e Gestão',
];

export const parts: Part[] = [
  {
    id: 'estrategico', index: 'I', label: 'Planejamento Estratégico',
    description: 'A relação entre as atividades da unidade e os objetivos do PDI.',
    groups: [{ questions: [
      { kind: 'multi', id: 'q1', number: 1, text: 'Quais objetivos do PDI estão diretamente relacionados às atividades desenvolvidas por sua unidade?', options: pdiObjectives, required: true },
      { kind: 'open', id: 'q2', number: 2, text: 'Quais são os maiores desafios enfrentados atualmente para alcançar esses objetivos?', required: false },
    ] }],
  },
  {
    id: 'processos', index: 'II', label: 'Processos de Trabalho',
    description: 'As atividades e os processos que hoje apresentam mais dificuldade.',
    groups: [{ questions: [
      { kind: 'multi', id: 'q3', number: 3, text: 'Quais atividades ou processos da sua unidade apresentam maior dificuldade atualmente?', hint: 'Selecione até 5.', max: 5, other: true, required: true, options: [
        'Atendimento ao estudante', 'Gestão acadêmica', 'Gestão da pesquisa', 'Gestão da extensão', 'Gestão documental',
        'Comunicação com alunos', 'Comunicação com servidores', 'Emissão de relatórios', 'Controle de indicadores',
        'Acompanhamento de projetos', 'Gestão de bolsas', 'Gestão de eventos', 'Processos administrativos',
      ] },
      { kind: 'open', id: 'q4', number: 4, text: 'Descreva os principais problemas encontrados nesses processos.', required: false },
    ] }],
  },
  {
    id: 'digital', index: 'III', label: 'Transformação Digital',
    description: 'Atividades manuais, sistemas e informações que faltam.',
    groups: [{ questions: [
      { kind: 'yesno', id: 'q5', number: 5, text: 'Existem atividades atualmente realizadas manualmente que poderiam ser automatizadas ou digitalizadas?', followUp: 'Se sim, quais?', required: true },
      { kind: 'yesno', id: 'q6', number: 6, text: 'Há necessidade de novos sistemas ou melhorias em sistemas existentes?', followUp: 'Caso positivo, descreva a necessidade.', required: true },
      { kind: 'open', id: 'q7', number: 7, text: 'Existem informações ou indicadores importantes que sua unidade gostaria de acompanhar e que hoje não estão disponíveis?', required: false },
    ] }],
  },
  {
    id: 'finalistica', index: 'IV', label: 'Ensino, Pesquisa e Extensão',
    description: 'Necessidades tecnológicas ligadas à área de atuação da unidade.',
    groups: [
      { title: 'Graduação e Pós-Graduação', units: ['graduacao', 'pos_graduacao', 'outra'], questions: [
        { kind: 'open', id: 'q8_ensino', number: 8, text: 'Quais necessidades tecnológicas poderiam contribuir para melhorar o ensino?', label: 'Ensino', required: false },
        { kind: 'open', id: 'q8_pesquisa', number: 8, text: 'Quais necessidades tecnológicas poderiam contribuir para melhorar a pesquisa?', label: 'Pesquisa', required: false },
        { kind: 'open', id: 'q8_pos', number: 8, text: 'Quais necessidades tecnológicas poderiam contribuir para melhorar a pós-graduação?', label: 'Pós-graduação', required: false },
      ] },
      { title: 'Extensão', units: ['extensao', 'outra'], questions: [
        { kind: 'open', id: 'q9', number: 9, text: 'Quais dificuldades tecnológicas impactam as ações de extensão?', required: false },
        { kind: 'open', id: 'q10', number: 10, text: 'Existem oportunidades de ampliar o alcance das ações de extensão por meio de tecnologias digitais?', required: false },
      ] },
      { title: 'Assistência Estudantil', units: ['assistencia', 'outra'], questions: [
        { kind: 'open', id: 'q11', number: 11, text: 'Existem dificuldades na gestão dos auxílios, bolsas ou atendimento aos estudantes?', required: false },
        { kind: 'open', id: 'q12', number: 12, text: 'Que melhorias tecnológicas poderiam ampliar a efetividade da assistência estudantil?', required: false },
      ] },
    ],
  },
  {
    id: 'dados', index: 'V', label: 'Dados e Tomada de Decisão',
    description: 'Relatórios, painéis, indicadores e integração de sistemas.',
    groups: [{ questions: [
      { kind: 'yesno', id: 'q13', number: 13, text: 'Sua unidade necessita de relatórios, painéis ou indicadores que atualmente não possui?', followUp: 'Descreva.', required: true },
      { kind: 'open', id: 'q14', number: 14, text: 'Existem bases de dados ou sistemas que deveriam estar integrados e atualmente não estão?', required: false },
    ] }],
  },
  {
    id: 'inovacao', index: 'VI', label: 'Inteligência Artificial e Inovação',
    description: 'Onde a IA e a inovação podem apoiar a unidade.',
    groups: [{ questions: [
      { kind: 'yesno', id: 'q15', number: 15, text: 'Existem atividades da unidade que poderiam ser apoiadas por Inteligência Artificial?', followUp: 'Se sim, quais?', required: true },
      { kind: 'open', id: 'q16', number: 16, text: 'Existem iniciativas inovadoras que sua unidade gostaria de desenvolver e que dependem de apoio tecnológico?', required: false },
    ] }],
  },
  {
    id: 'priorizacao', index: 'VII', label: 'Priorização',
    description: 'Impacto, urgência e benefício esperado, e a iniciativa mais importante.',
    groups: [{ questions: [
      { kind: 'matrix', id: 'q17', number: 17, text: 'Indique o nível de impacto institucional da necessidade identificada.', rows: ['Ensino', 'Pesquisa', 'Extensão', 'Assistência Estudantil', 'Gestão Institucional'], levels: ['Baixo', 'Médio', 'Alto'], required: true },
      { kind: 'single', id: 'q18', number: 18, text: 'Qual a urgência da necessidade?', options: ['Baixa', 'Média', 'Alta', 'Crítica'], required: true },
      { kind: 'multi', id: 'q19', number: 19, text: 'Qual o benefício esperado caso a necessidade seja atendida?', other: true, required: true, options: [
        'Melhoria do ensino', 'Melhoria da pesquisa', 'Melhoria da extensão', 'Melhoria da assistência estudantil', 'Redução de custos',
        'Economia de tempo', 'Melhoria na tomada de decisão', 'Melhoria na comunicação', 'Maior transparência', 'Maior segurança',
      ] },
      { kind: 'open', id: 'q20', number: 20, text: 'Se a sua unidade pudesse implementar apenas uma iniciativa tecnológica nos próximos quatro anos, qual seria e por quê?', placeholder: 'A iniciativa e o motivo.', required: true },
    ] }],
  },
];

/** Respostas: textos, listas de opções, sim/não com texto e a matriz de impacto. */
export type Answer = string | { selected: string[]; other: string } | { yes: boolean | null; detail: string } | Record<string, string>;
export type Answers = Record<string, Answer>;

export function visibleQuestions(part: Part, unit: UnitType | undefined): { title?: string; questions: Question[] }[] {
  return part.groups.filter((g) => !g.units || (unit && g.units.includes(unit)));
}

export function isAnswered(q: Question, a: Answer | undefined): boolean {
  if (!a) return false;
  switch (q.kind) {
    case 'open': case 'single': return typeof a === 'string' && a.trim().length > 0;
    case 'multi': {
      const m = a as { selected: string[]; other: string };
      const otherOk = !m.selected.includes('Outro') || m.other.trim().length > 0;
      return m.selected.length > 0 && otherOk && (!q.max || m.selected.length <= q.max);
    }
    case 'yesno': {
      const y = a as { yes: boolean | null; detail: string };
      return y.yes === false || (y.yes === true && y.detail.trim().length > 0);
    }
    case 'matrix': return q.rows.every((row) => Boolean((a as Record<string, string>)[row]));
  }
}
