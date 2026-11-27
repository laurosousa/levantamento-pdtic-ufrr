# Levantamento de Necessidades de TIC · PDTIC UFRR

Formulário para as unidades da UFRR informarem suas necessidades de tecnologia da informação, como subsídio à elaboração do PDTIC.
Tem 20 perguntas em 7 partes. A Parte IV muda conforme o tipo de unidade escolhido na identificação.

Usa o mesmo visual e o mesmo funcionamento do formulário de [Validação da MCN-PDTIC](https://github.com/laurosousa/validacao-mcn-pdtic), mas é um site separado, com planilha separada.

## Como abrir a coleta

1. Crie uma planilha Google nova e instale o script [`planilha/Codigo.gs`](planilha/Codigo.gs) (as instruções estão no topo do arquivo).
2. Edite o arquivo [`public/config.json`](public/config.json) aqui no GitHub (ícone de lápis) e preencha:

| Campo | O que colocar |
|---|---|
| `estimatedMinutes` | Duração estimada, em minutos (ex.: `20`) |
| `submitUrl` | URL do app da Web da planilha (termina em `/exec`) |
| `contactEmail` | E-mail de contato |

Ao salvar ("Commit changes"), o site é publicado de novo sozinho em 1 a 2 minutos.
Enquanto `submitUrl` ou `estimatedMinutes` estiver vazio, o site mostra "O levantamento ainda não está aberto".

## Mudar as perguntas

As perguntas ficam em [`src/lib/questions.ts`](src/lib/questions.ts). Ao mudar uma pergunta, ajuste também a lista `QUESTIONS` em `planilha/Codigo.gs` e cole o script de novo na planilha.

O Termo de Uso dos Dados fica em [`src/pages/termo.tsx`](src/pages/termo.tsx) e é publicado em `/termo`. Ao mudar o texto, suba a versão em [`src/lib/termo.ts`](src/lib/termo.ts).

## Salvar e continuar depois

As respostas são salvas automaticamente no navegador de quem preenche. Ao voltar ao site no mesmo aparelho, a pessoa vê "Bem-vindo de volta" e o botão **Continuar de onde parei**.

## Onde ficam as respostas

Na planilha Google privada, aba **Respostas** (uma linha por unidade, com protocolo). A aba **Resumo** é recalculada a cada envio, com as contagens das perguntas fechadas.

## Para desenvolvedores

```
npm ci
npm run dev
```
