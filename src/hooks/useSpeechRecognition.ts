import { useCallback, useEffect, useRef, useState } from 'react';
import { stopSpanishSpeech } from '../lib/speech';

export type SpeechRecognitionStatus =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'error';

export type SpeechErrorCode =
  | 'insecure-context'
  | 'unsupported'
  | 'not-allowed'
  | 'service-not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'aborted'
  | 'unknown';

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
  readonly confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: ((event: Event) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((event: Event) => void) | null;
  onspeechend: ((event: Event) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

export interface UseSpeechRecognitionOptions {
  onFinalAlternatives?: (alternatives: string[]) => void;
  timeoutMs?: number;
}

export interface UseSpeechRecognitionResult {
  status: SpeechRecognitionStatus;
  interimTranscript: string;
  finalAlternatives: string[];
  errorCode: SpeechErrorCode | null;
  errorMessagePtBr: string | null;
  isSupported: boolean;
  isSecureContext: boolean;
  startListening: () => boolean;
  stopListening: () => void;
  reset: () => void;
}

const DEFAULT_TIMEOUT_MS = 9000;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const win = window as WindowWithSpeechRecognition;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function mapErrorToPtBr(code: SpeechErrorCode): string {
  switch (code) {
    case 'insecure-context':
      return 'No celular, o microfone precisa de HTTPS ou localhost. Você ainda pode treinar digitando o que falou:';
    case 'unsupported':
      return 'Este navegador não suporta reconhecimento de voz nativo. Você ainda pode treinar digitando o que falou em espanhol:';
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Permissão do microfone bloqueada. Libere o acesso nas configurações do navegador ou digite sua resposta abaixo:';
    case 'no-speech':
      return 'Não ouvi nenhuma fala. Toque em Falar e diga a hora em espanhol mais perto do microfone.';
    case 'audio-capture':
      return 'Não encontrei um microfone ativo neste dispositivo. Verifique o áudio ou digite abaixo:';
    case 'network':
      return 'Falha de conexão com o reconhecimento de voz. Verifique sua internet ou digite sua resposta abaixo:';
    case 'aborted':
      return 'Captura de voz interrompida. Toque em Falar para tentar novamente.';
    default:
      return 'Não foi possível iniciar o microfone agora. Tente novamente ou digite sua resposta em espanhol abaixo:';
  }
}

function normalizeErrorCode(rawError: string): SpeechErrorCode {
  switch (rawError) {
    case 'not-allowed':
      return 'not-allowed';
    case 'service-not-allowed':
      return 'service-not-allowed';
    case 'no-speech':
      return 'no-speech';
    case 'audio-capture':
      return 'audio-capture';
    case 'network':
      return 'network';
    case 'aborted':
      return 'aborted';
    default:
      return 'unknown';
  }
}

export function useSpeechRecognition(
  options: UseSpeechRecognitionOptions = {},
): UseSpeechRecognitionResult {
  const { onFinalAlternatives, timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  const isSecureContext =
    typeof window !== 'undefined' ? Boolean(window.isSecureContext) : true;
  const isSupported = Boolean(getSpeechRecognitionConstructor());

  const [status, setStatus] = useState<SpeechRecognitionStatus>('idle');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalAlternatives, setFinalAlternatives] = useState<string[]>([]);
  const [errorCode, setErrorCode] = useState<SpeechErrorCode | null>(null);
  const [errorMessagePtBr, setErrorMessagePtBr] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const sessionIdRef = useRef(0);
  const resolvedRef = useRef(false);
  const manualStopRef = useRef(false);
  const lastInterimRef = useRef('');
  const onFinalRef = useRef(onFinalAlternatives);

  useEffect(() => {
    onFinalRef.current = onFinalAlternatives;
  }, [onFinalAlternatives]);

  const clearSafetyTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const teardownInstance = useCallback(() => {
    clearSafetyTimer();
    const instance = recognitionRef.current;
    if (instance) {
      instance.onstart = null;
      instance.onresult = null;
      instance.onerror = null;
      instance.onend = null;
      instance.onspeechend = null;
      try {
        instance.abort();
      } catch {
        // Ignore abort errors on already-stopped recognition instances
      }
      recognitionRef.current = null;
    }
  }, [clearSafetyTimer]);

  const reset = useCallback(() => {
    sessionIdRef.current += 1;
    resolvedRef.current = true;
    manualStopRef.current = false;
    lastInterimRef.current = '';
    teardownInstance();
    setStatus('idle');
    setInterimTranscript('');
    setFinalAlternatives([]);
    setErrorCode(null);
    setErrorMessagePtBr(null);
  }, [teardownInstance]);

  const stopListening = useCallback(() => {
    clearSafetyTimer();
    manualStopRef.current = true;
    const instance = recognitionRef.current;
    if (instance) {
      setStatus((prev) => (prev === 'listening' ? 'processing' : prev));
      try {
        instance.stop();
      } catch {
        teardownInstance();
        setStatus('idle');
      }
    } else {
      setStatus('idle');
    }
  }, [clearSafetyTimer, teardownInstance]);

  const startListening = useCallback((): boolean => {
    // Always stop TTS first so the microphone never captures app playback
    stopSpanishSpeech();

    if (!isSecureContext) {
      teardownInstance();
      setStatus('error');
      setErrorCode('insecure-context');
      setErrorMessagePtBr(mapErrorToPtBr('insecure-context'));
      return false;
    }

    const Constructor = getSpeechRecognitionConstructor();
    if (!Constructor) {
      teardownInstance();
      setStatus('error');
      setErrorCode('unsupported');
      setErrorMessagePtBr(mapErrorToPtBr('unsupported'));
      return false;
    }

    teardownInstance();

    sessionIdRef.current += 1;
    const currentSessionId = sessionIdRef.current;
    resolvedRef.current = false;
    manualStopRef.current = false;
    lastInterimRef.current = '';

    setStatus('listening');
    setInterimTranscript('');
    setFinalAlternatives([]);
    setErrorCode(null);
    setErrorMessagePtBr(null);

    try {
      const recognition = new Constructor();
      recognition.lang = 'es-ES';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 5;

      recognitionRef.current = recognition;

      recognition.onstart = () => {
        if (sessionIdRef.current !== currentSessionId) return;
        setStatus('listening');
      };

      recognition.onspeechend = () => {
        if (sessionIdRef.current !== currentSessionId || resolvedRef.current) {
          return;
        }
        setStatus('processing');
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (sessionIdRef.current !== currentSessionId) return;

        let interimPieces = '';
        const finalSet: string[] = [];

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (!result || result.length === 0) continue;

          if (result.isFinal) {
            for (let alt = 0; alt < result.length; alt += 1) {
              const transcript = result[alt]?.transcript?.trim();
              if (transcript && !finalSet.includes(transcript)) {
                finalSet.push(transcript);
              }
            }
          } else {
            const interimText = result[0]?.transcript?.trim();
            if (interimText) {
              interimPieces = interimPieces
                ? `${interimPieces} ${interimText}`
                : interimText;
            }
          }
        }

        if (interimPieces) {
          lastInterimRef.current = interimPieces;
          setInterimTranscript(interimPieces);
        }

        if (finalSet.length > 0) {
          resolvedRef.current = true;
          clearSafetyTimer();
          setInterimTranscript(finalSet[0]);
          setFinalAlternatives(finalSet);
          setStatus('idle');
          onFinalRef.current?.(finalSet);
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (sessionIdRef.current !== currentSessionId) return;
        clearSafetyTimer();

        const mappedCode = normalizeErrorCode(event.error);

        // If user manually stopped after speaking something, evaluate captured interim text
        if (
          mappedCode === 'aborted' &&
          manualStopRef.current &&
          !resolvedRef.current
        ) {
          const fallbackInterim = lastInterimRef.current.trim();
          resolvedRef.current = true;
          recognitionRef.current = null;
          setStatus('idle');
          if (fallbackInterim) {
            setFinalAlternatives([fallbackInterim]);
            onFinalRef.current?.([fallbackInterim]);
          }
          return;
        }

        resolvedRef.current = true;
        recognitionRef.current = null;
        setStatus('error');
        setErrorCode(mappedCode);
        setErrorMessagePtBr(mapErrorToPtBr(mappedCode));
      };

      recognition.onend = () => {
        if (sessionIdRef.current !== currentSessionId) return;
        clearSafetyTimer();
        recognitionRef.current = null;

        if (!resolvedRef.current) {
          const fallbackInterim = lastInterimRef.current.trim();
          resolvedRef.current = true;

          if (fallbackInterim) {
            setStatus('idle');
            setFinalAlternatives([fallbackInterim]);
            onFinalRef.current?.([fallbackInterim]);
            return;
          }

          if (manualStopRef.current) {
            setStatus('idle');
            return;
          }

          setStatus('error');
          setErrorCode('no-speech');
          setErrorMessagePtBr(mapErrorToPtBr('no-speech'));
        }
      };

      timeoutRef.current = window.setTimeout(() => {
        if (sessionIdRef.current !== currentSessionId || resolvedRef.current) {
          return;
        }
        try {
          recognition.stop();
        } catch {
          teardownInstance();
          setStatus('error');
          setErrorCode('no-speech');
          setErrorMessagePtBr(mapErrorToPtBr('no-speech'));
        }
      }, timeoutMs);

      recognition.start();
      return true;
    } catch {
      teardownInstance();
      setStatus('error');
      setErrorCode('unknown');
      setErrorMessagePtBr(mapErrorToPtBr('unknown'));
      return false;
    }
  }, [clearSafetyTimer, isSecureContext, teardownInstance, timeoutMs]);

  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      teardownInstance();
    };
  }, [teardownInstance]);

  return {
    status,
    interimTranscript,
    finalAlternatives,
    errorCode,
    errorMessagePtBr,
    isSupported,
    isSecureContext,
    startListening,
    stopListening,
    reset,
  };
}
