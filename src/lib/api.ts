import { useEffect, useState } from 'react';
import type { Answers, UnitType } from './questions';

export interface SubmissionInput {
  consentAccepted: true;
  termVersion: string;
  unitType: UnitType;
  unitTypeOther: string | null;
  unitName: string;
  respondentName: string;
  respondentRole: string;
  answers: Answers;
}
export interface FormConfig {
  surveyReady: boolean;
  estimatedMinutes: number | null;
  submitUrl: string | null;
  contactEmail: string;
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    const localTest = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
    return url.protocol === 'https:' || localTest ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Lê public/config.json, que a equipe do PDTIC edita para abrir a coleta. */
export async function loadConfig(): Promise<FormConfig> {
  const response = await fetch(`${import.meta.env.BASE_URL}config.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`config.json: ${response.status}`);
  const raw = (await response.json()) as Record<string, unknown>;
  const submitUrl = httpsUrl(raw.submitUrl);
  const minutes = Number(raw.estimatedMinutes);
  const estimatedMinutes = Number.isSafeInteger(minutes) && minutes > 0 ? minutes : null;
  const contactEmail = typeof raw.contactEmail === 'string' && raw.contactEmail.trim() ? raw.contactEmail.trim() : 'lauro.sousa@ufrr.br';
  return { submitUrl, estimatedMinutes, contactEmail, surveyReady: Boolean(submitUrl && estimatedMinutes) };
}

export function useConfig() {
  const [state, setState] = useState<{ data?: FormConfig; isLoading: boolean; isError: boolean }>({ isLoading: true, isError: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setState((current) => ({ ...current, isLoading: true, isError: false }));
    loadConfig()
      .then((data) => active && setState({ data, isLoading: false, isError: false }))
      .catch(() => active && setState({ isLoading: false, isError: true }));
    return () => { active = false; };
  }, [attempt]);
  return { ...state, refetch: () => setAttempt((n) => n + 1) };
}

/**
 * Envia a resposta ao app da Web do Google Apps Script ligado à planilha do levantamento.
 * O corpo vai como text/plain para o navegador fazer um pedido simples (sem CORS preflight).
 */
export async function sendSubmission(submitUrl: string, payload: SubmissionInput): Promise<{ id: string; submittedAt: string }> {
  const response = await fetch(submitUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });
  if (!response.ok) throw new Error(`Envio: ${response.status}`);
  const result = (await response.json()) as { ok?: boolean; id?: string; submittedAt?: string; error?: string };
  if (!result.ok || !result.id) throw new Error(result.error || 'Resposta inesperada da planilha.');
  return { id: result.id, submittedAt: result.submittedAt ?? new Date().toISOString() };
}
