import { Link } from 'wouter';
import { ArrowLeft, Download } from 'lucide-react';
import { TERM_DATE, TERM_VERSION } from '@/lib/termo';

/** Termo de Uso dos Dados. Mudou o texto? Suba TERM_VERSION em src/lib/termo.ts. */
export default function TermoPage() {
  return (
    <main className="term-page">
      <div className="term-wrap">
        <div className="term-actions no-print">
          <Link href="/" className="button button-outline button-small" data-testid="link-term-back"><ArrowLeft size={15} /> Voltar ao formulário</Link>
          <button type="button" className="button button-primary button-small" onClick={() => window.print()} data-testid="button-term-pdf"><Download size={15} /> Salvar cópia em PDF</button>
        </div>
        <article className="term-doc" data-testid="term-doc">
          <span className="section-number">VERSÃO {TERM_VERSION.replace('v', '')} · {TERM_DATE}</span>
          <h1 className="serif">Termo de Uso dos Dados</h1>
          <p className="term-subtitle">Levantamento de Necessidades de TIC para o Plano Diretor de Tecnologia da Informação e Comunicação (PDTIC) da UFRR</p>

          <h2>Responsável</h2>
          <p>Diretoria de Gestão de Tecnologia da Informação (DGTI) da Universidade Federal de Roraima (UFRR), por meio da equipe responsável pela elaboração do PDTIC.</p>

          <h2>Finalidade</h2>
          <p>Identificar as necessidades de tecnologia da informação das unidades da UFRR relacionadas ao ensino, à pesquisa, à extensão, à assistência estudantil e à gestão acadêmica, para subsidiar a elaboração do PDTIC.</p>

          <h2>Dados coletados</h2>
          <p>Tipo e nome da unidade, nome e cargo ou função de quem preenche e as respostas ao formulário. O nome e o cargo servem apenas para que a equipe do PDTIC possa pedir esclarecimentos sobre as respostas, se necessário.</p>

          <h2>Base legal</h2>
          <p>Execução de atribuições legais e de políticas públicas pela administração pública (Lei nº 13.709/2018 – LGPD, arts. 7º, III, e 23).</p>

          <h2>Uso e compartilhamento</h2>
          <p>As respostas são usadas apenas na elaboração, no acompanhamento e na revisão do PDTIC. Os resultados são apresentados por unidade ou de forma agregada, sem o nome de quem preencheu. Os dados não são compartilhados com terceiros.</p>

          <h2>Guarda</h2>
          <p>As respostas ficam em planilha institucional da UFRR, com acesso restrito à equipe do PDTIC, durante a vigência do plano.</p>

          <h2>Seus direitos</h2>
          <p>Você pode pedir acesso, correção ou informações sobre o uso dos seus dados pelo contato abaixo, informando o protocolo exibido após o envio.</p>

          <h2>Contato</h2>
          <p>lauro.sousa@ufrr.br</p>

          <h2>Ciência</h2>
          <p>Ao marcar a confirmação e enviar o formulário, você declara que leu este termo e que responde em nome da unidade indicada.</p>

          <p className="term-footer">Termo de Uso dos Dados · {TERM_VERSION} · {TERM_DATE} · Levantamento de Necessidades de TIC · PDTIC UFRR</p>
        </article>
      </div>
    </main>
  );
}
