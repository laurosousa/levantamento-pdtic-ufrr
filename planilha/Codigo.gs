/**
 * Levantamento de Necessidades de TIC — PDTIC UFRR.
 * Recebe as respostas do site e monta um resumo para a equipe do PDTIC.
 *
 * Como usar (uma vez):
 *   1. Crie uma planilha Google NOVA (não use a da validação da MCN).
 *   2. Na planilha: Extensões > Apps Script. Apague o que houver e cole este arquivo inteiro.
 *   3. Salve. Clique em Implantar > Nova implantação > tipo "App da Web".
 *      Executar como: Eu. Quem pode acessar: Qualquer pessoa.
 *   4. Copie o URL do app da Web (termina em /exec) e coloque em "submitUrl" no config.json do site.
 *
 * Abas criadas automaticamente: "Respostas" (uma linha por unidade) e "Resumo" (contagens).
 */

// ID da planilha: o trecho do endereço da planilha entre /d/ e /edit.
// Só é necessário se o script foi criado fora do menu Extensões > Apps Script da planilha.
var SHEET_ID = '';

function book_() {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  if (book) return book;
  if (!SHEET_ID) throw new Error('O script não está ligado a uma planilha. Preencha SHEET_ID no topo do Codigo.gs.');
  return SpreadsheetApp.openById(SHEET_ID);
}

var UNIT_TYPES = {
  graduacao: 'Coordenação de Curso de Graduação',
  pos_graduacao: 'Coordenação de Programa de Pós-Graduação',
  extensao: 'Coordenação de Extensão',
  assistencia: 'Coordenação de Assistência Estudantil',
  outra: 'Outra'
};

// [id, tipo, rótulo da coluna]. Deve acompanhar src/lib/questions.ts.
var QUESTIONS = [
  ['q1', 'multi', 'Q1 Objetivos do PDI'],
  ['q2', 'open', 'Q2 Desafios'],
  ['q3', 'multi', 'Q3 Processos com dificuldade'],
  ['q4', 'open', 'Q4 Problemas nos processos'],
  ['q5', 'yesno', 'Q5 Atividades manuais a automatizar'],
  ['q6', 'yesno', 'Q6 Novos sistemas ou melhorias'],
  ['q7', 'open', 'Q7 Informações/indicadores indisponíveis'],
  ['q8_ensino', 'open', 'Q8 Ensino'],
  ['q8_pesquisa', 'open', 'Q8 Pesquisa'],
  ['q8_pos', 'open', 'Q8 Pós-graduação'],
  ['q9', 'open', 'Q9 Dificuldades na extensão'],
  ['q10', 'open', 'Q10 Ampliar alcance da extensão'],
  ['q11', 'open', 'Q11 Dificuldades na assistência estudantil'],
  ['q12', 'open', 'Q12 Melhorias na assistência estudantil'],
  ['q13', 'yesno', 'Q13 Relatórios/painéis necessários'],
  ['q14', 'open', 'Q14 Bases a integrar'],
  ['q15', 'yesno', 'Q15 Atividades apoiadas por IA'],
  ['q16', 'open', 'Q16 Iniciativas inovadoras'],
  ['q17', 'matrix', 'Q17 Impacto'],
  ['q18', 'single', 'Q18 Urgência'],
  ['q19', 'multi', 'Q19 Benefício esperado'],
  ['q20', 'open', 'Q20 Iniciativa prioritária']
];
var IMPACT_ROWS = ['Ensino', 'Pesquisa', 'Extensão', 'Assistência Estudantil', 'Gestão Institucional'];
var IMPACT_LEVELS = ['Baixo', 'Médio', 'Alto'];
var URGENCY = ['Baixa', 'Média', 'Alta', 'Crítica'];
var REQUIRED = ['q1', 'q3', 'q5', 'q6', 'q13', 'q15', 'q17', 'q18', 'q19', 'q20'];
var MAX_TEXT = 4000;
var MAX_SHORT = 300;

function doGet() {
  return json_({ ok: true, status: 'Planilha conectada. Envie as respostas pelo site.' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var input = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var row = validate_(input);
    lock.waitLock(20000);
    var sheet = responsesSheet_();
    var id = Utilities.getUuid().slice(0, 8).toUpperCase();
    var submittedAt = new Date();
    sheet.appendRow([id, submittedAt].concat(row));
    atualizarResumo();
    return json_({ ok: true, id: id, submittedAt: submittedAt.toISOString() });
  } catch (error) {
    return json_({ ok: false, error: String(error && error.message ? error.message : error) });
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

function json_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

function headers_() {
  var head = ['protocolo', 'enviado_em', 'tipo_unidade', 'tipo_unidade_outra', 'nome_unidade', 'responsavel', 'cargo_funcao'];
  QUESTIONS.forEach(function (q) {
    if (q[1] === 'multi') head.push(q[2], q[2] + ' — Outro');
    else if (q[1] === 'yesno') head.push(q[2], q[2] + ' — Detalhe');
    else if (q[1] === 'matrix') IMPACT_ROWS.forEach(function (r) { head.push(q[2] + ' — ' + r); });
    else head.push(q[2]);
  });
  head.push('versao_termo');
  return head;
}

function responsesSheet_() {
  var book = book_();
  var sheet = book.getSheetByName('Respostas');
  var head = headers_();
  if (!sheet) {
    sheet = book.insertSheet('Respostas');
    sheet.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < head.length) {
    sheet.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  }
  return sheet;
}

// Texto guardado como texto; um = + - @ no início é neutralizado para nunca virar fórmula.
function text_(value, max) {
  if (value === null || value === undefined) return '';
  var s = String(value).slice(0, max || MAX_TEXT).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function required_(value, label) {
  var s = text_(value, MAX_SHORT);
  if (!s) throw new Error('Preencha: ' + label + '.');
  return s;
}

function validate_(input) {
  if (input.consentAccepted !== true) throw new Error('É necessário confirmar o Termo de Uso dos Dados.');
  if (!UNIT_TYPES[input.unitType]) throw new Error('Tipo de unidade inválido.');
  var row = [
    UNIT_TYPES[input.unitType],
    input.unitType === 'outra' ? required_(input.unitTypeOther, 'qual o tipo de unidade') : '',
    required_(input.unitName, 'nome da unidade'),
    required_(input.respondentName, 'responsável pelo preenchimento'),
    required_(input.respondentRole, 'cargo/função')
  ];
  var answers = input.answers || {};
  QUESTIONS.forEach(function (q) {
    var id = q[0], kind = q[1], a = answers[id];
    var mustAnswer = REQUIRED.indexOf(id) >= 0;
    if (kind === 'multi') {
      var selected = a && Array.isArray(a.selected) ? a.selected.map(function (s) { return text_(s, MAX_SHORT); }) : [];
      if (mustAnswer && !selected.length) throw new Error('Responda a pergunta ' + id.slice(1) + '.');
      if (id === 'q3' && selected.length > 5) throw new Error('Na pergunta 3, selecione até 5 opções.');
      row.push(selected.join('; '), selected.indexOf('Outro') >= 0 ? text_(a.other, MAX_SHORT) : '');
    } else if (kind === 'yesno') {
      var yes = a ? a.yes : null;
      if (mustAnswer && yes !== true && yes !== false) throw new Error('Responda Sim ou Não na pergunta ' + id.slice(1) + '.');
      row.push(yes === true ? 'Sim' : yes === false ? 'Não' : '', yes === true ? text_(a.detail) : '');
    } else if (kind === 'matrix') {
      IMPACT_ROWS.forEach(function (r) {
        var level = a ? a[r] : '';
        if (IMPACT_LEVELS.indexOf(level) < 0) throw new Error('Na pergunta 17, indique o impacto em ' + r + '.');
        row.push(level);
      });
    } else if (kind === 'single') {
      if (URGENCY.indexOf(a) < 0) throw new Error('Indique a urgência na pergunta 18.');
      row.push(a);
    } else {
      var t = text_(a);
      if (mustAnswer && !t) throw new Error('Responda a pergunta ' + id.slice(1) + '.');
      row.push(t);
    }
  });
  row.push(typeof input.termVersion === 'string' ? input.termVersion.slice(0, 20) : 'não informado');
  return row;
}

/** Recalcula a aba "Resumo". Roda sozinho a cada resposta; também pode ser executado pelo menu do Apps Script. */
function atualizarResumo() {
  var book = book_();
  var data = responsesSheet_().getDataRange().getValues();
  var head = data[0];
  var rows = data.slice(1);
  var col = {};
  head.forEach(function (h, i) { col[h] = i; });
  var out = [];
  var blank = ['', '', ''];

  function countList(columnName) {
    var counts = {};
    rows.forEach(function (r) {
      String(r[col[columnName]] || '').split('; ').forEach(function (v) { if (v) counts[v] = (counts[v] || 0) + 1; });
    });
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).map(function (k) { return [k, counts[k]]; });
  }
  function section(title, pairs) {
    out.push([title, 'Unidades', '% das respostas']);
    pairs.forEach(function (p) { out.push(['  ' + p[0], p[1], rows.length ? p[1] / rows.length : 0]); });
    out.push(blank);
  }

  out.push(['Levantamento de Necessidades de TIC — PDTIC UFRR', '', '']);
  out.push(['Respostas recebidas', rows.length, '']);
  out.push(blank);
  section('TIPO DE UNIDADE', countList('tipo_unidade'));
  section('Q1 OBJETIVOS DO PDI', countList('Q1 Objetivos do PDI'));
  section('Q3 PROCESSOS COM DIFICULDADE', countList('Q3 Processos com dificuldade'));
  section('Q5 / Q6 / Q13 / Q15 — RESPONDERAM SIM', [
    ['Q5 Atividades manuais a automatizar', countList('Q5 Atividades manuais a automatizar').filter(function (p) { return p[0] === 'Sim'; }).map(function (p) { return p[1]; })[0] || 0],
    ['Q6 Novos sistemas ou melhorias', countList('Q6 Novos sistemas ou melhorias').filter(function (p) { return p[0] === 'Sim'; }).map(function (p) { return p[1]; })[0] || 0],
    ['Q13 Relatórios/painéis necessários', countList('Q13 Relatórios/painéis necessários').filter(function (p) { return p[0] === 'Sim'; }).map(function (p) { return p[1]; })[0] || 0],
    ['Q15 Atividades apoiadas por IA', countList('Q15 Atividades apoiadas por IA').filter(function (p) { return p[0] === 'Sim'; }).map(function (p) { return p[1]; })[0] || 0]
  ]);
  IMPACT_ROWS.forEach(function (r) {
    var name = 'Q17 Impacto — ' + r;
    section('Q17 IMPACTO — ' + r.toUpperCase(), IMPACT_LEVELS.map(function (l) {
      return [l, rows.filter(function (x) { return x[col[name]] === l; }).length];
    }));
  });
  section('Q18 URGÊNCIA', URGENCY.map(function (u) { return [u, rows.filter(function (x) { return x[col['Q18 Urgência']] === u; }).length]; }));
  section('Q19 BENEFÍCIO ESPERADO', countList('Q19 Benefício esperado'));
  out.push(['As respostas abertas (inclusive a Q20) ficam na aba Respostas.', '', '']);

  var sheet = book.getSheetByName('Resumo') || book.insertSheet('Resumo');
  sheet.clear();
  sheet.getRange(1, 1, out.length, 3).setValues(out);
  sheet.getRange(1, 1).setFontWeight('bold').setFontSize(13);
  sheet.getRange(1, 3, out.length, 1).setNumberFormat('0%');
  sheet.setColumnWidth(1, 380);
  out.forEach(function (r, i) {
    if (/^[A-Z0-9Q][A-ZÇÃÉÊÍÓÚ0-9 \/—\-]+$/.test(String(r[0])) && r[1] === 'Unidades') sheet.getRange(i + 1, 1, 1, 3).setFontWeight('bold');
  });
}
