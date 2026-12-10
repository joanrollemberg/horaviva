import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSpeechRate,
  isSpeechSynthesisSupported,
  pickBestSpanishVoice,
  stopSpanishSpeech,
} from '../lib/speech';
import type { SpeechSpeed } from '../types/app';

export interface UseSpanishSpeechResult {
  speak: (text: string) => boolean;
  stop: () => void;
  isSpeaking: boolean;
  speakingText: string | null;
  isSupported: boolean;
}

export function useSpanishSpeech(speed: SpeechSpeed): UseSpanishSpeechResult {
  const isSupported = isSpeechSynthesisSupported();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingText, setSpeakingText] = useState<string | null>(null);

  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const utteranceSeqRef = useRef(0);

  const refreshVoices = useCallback(() => {
    if (!isSupported) return;
    try {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        voiceRef.current = pickBestSpanishVoice(available);
      }
    } catch {
      // Ignore browser voice enumeration errors
    }
  }, [isSupported]);

  useEffect(() => {
    if (!isSupported) return;

    refreshVoices();
    const synth = window.speechSynthesis;

    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', refreshVoices);
      return () => {
        synth.removeEventListener('voiceschanged', refreshVoices);
      };
    }

    const previousHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = refreshVoices;

    return () => {
      if (synth.onvoiceschanged === refreshVoices) {
        synth.onvoiceschanged = previousHandler;
      }
    };
  }, [isSupported, refreshVoices]);

  const stop = useCallback(() => {
    utteranceSeqRef.current += 1;
    stopSpanishSpeech();
    setIsSpeaking(false);
    setSpeakingText(null);
  }, []);

  const speak = useCallback(
    (text: string): boolean => {
      const trimmed = text.trim();
      if (!isSupported || !trimmed) {
        return false;
      }

      if (!voiceRef.current) {
        refreshVoices();
      }

      utteranceSeqRef.current += 1;
      const currentSeq = utteranceSeqRef.current;

      stopSpanishSpeech();

      try {
        const utterance = new window.SpeechSynthesisUtterance(trimmed);
        const preferredVoice = voiceRef.current;

        if (preferredVoice) {
          utterance.voice = preferredVoice;
          utterance.lang = preferredVoice.lang || 'es-ES';
        } else {
          utterance.lang = 'es-ES';
        }

        utterance.rate = getSpeechRate(speed);
        utterance.pitch = 1;
        utterance.volume = 1;

        utterance.onstart = () => {
          if (utteranceSeqRef.current !== currentSeq) return;
          setIsSpeaking(true);
          setSpeakingText(trimmed);
        };

        utterance.onend = () => {
          if (utteranceSeqRef.current !== currentSeq) return;
          setIsSpeaking(false);
          setSpeakingText(null);
        };

        utterance.onerror = () => {
          if (utteranceSeqRef.current !== currentSeq) return;
          setIsSpeaking(false);
          setSpeakingText(null);
        };

        // Optimistically update UI right away so mobile browsers without instant onstart still animate
        setIsSpeaking(true);
        setSpeakingText(trimmed);
        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        setIsSpeaking(false);
        setSpeakingText(null);
        return false;
      }
    },
    [isSupported, refreshVoices, speed],
  );

  useEffect(() => {
    return () => {
      utteranceSeqRef.current += 1;
      stopSpanishSpeech();
    };
  }, []);

  return {
    speak,
    stop,
    isSpeaking,
    speakingText,
    isSupported,
  };
}
