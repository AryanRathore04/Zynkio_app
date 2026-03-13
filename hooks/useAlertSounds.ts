import { useCallback, useEffect, useRef, useState } from "react";
import { EventUrgency } from "@/types/admin-events";

interface AlertSound {
  urgency: EventUrgency;
  frequency: number; // Hz
  duration: number; // ms
  volume: number; // 0-1
}

interface UseAlertSoundsOptions {
  enabled?: boolean;
  volume?: number; // 0-1 (default: 0.5)
  onError?: (error: Error) => void;
}

interface AlertSoundsState {
  enabled: boolean;
  volume: number;
  isMuted: boolean;
}

const SOUND_PRESETS: Record<EventUrgency, AlertSound> = {
  [EventUrgency.LOW]: {
    urgency: EventUrgency.LOW,
    frequency: 440,
    duration: 200,
    volume: 0.3,
  },
  [EventUrgency.MEDIUM]: {
    urgency: EventUrgency.MEDIUM,
    frequency: 554,
    duration: 300,
    volume: 0.4,
  },
  [EventUrgency.HIGH]: {
    urgency: EventUrgency.HIGH,
    frequency: 659,
    duration: 400,
    volume: 0.5,
  },
  [EventUrgency.CRITICAL]: {
    urgency: EventUrgency.CRITICAL,
    frequency: 880,
    duration: 500,
    volume: 0.7,
  },
};

// Critical sounds play a sequence of beeps
const CRITICAL_BEEP_COUNT = 3;
const CRITICAL_BEEP_INTERVAL = 150; // ms between beeps

/**
 * Hook to play alert sounds for critical events
 * Uses Web Audio API for synthesized sounds (no audio files needed)
 */
export function useAlertSounds({
  enabled = true,
  volume = 0.5,
  onError,
}: UseAlertSoundsOptions = {}) {
  const audioContextRef = useRef<AudioContext | null>(null);
  const [settings, setSettings] = useState<AlertSoundsState>(() => {
    // Load settings from localStorage
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("adminAlertSoundsSettings");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.warn("Failed to parse alert sounds settings:", e);
        }
      }
    }
    return {
      enabled: enabled,
      volume: volume,
      isMuted: false,
    };
  });

  // Save settings to localStorage whenever they change
  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem(
        "adminAlertSoundsSettings",
        JSON.stringify(settings),
      );
    }
  }, [settings]);

  // Initialize Audio Context
  useEffect(() => {
    if (typeof window === "undefined" || !settings.enabled) return;

    try {
      // Create audio context on first user interaction (browser requirement)
      const initAudioContext = () => {
        if (!audioContextRef.current) {
          audioContextRef.current = new (
            window.AudioContext || (window as any).webkitAudioContext
          )();
          console.warn("[AlertSounds] Audio context initialized");
        }
      };

      // Initialize on first click
      document.addEventListener("click", initAudioContext, { once: true });

      return () => {
        document.removeEventListener("click", initAudioContext);
      };
    } catch (error: any) {
      console.error("[AlertSounds] Failed to initialize audio context:", error);
      onError?.(error);
    }
  }, [settings.enabled, onError]);

  // Play a beep sound using Web Audio API
  const playBeep = useCallback(
    (frequency: number, duration: number, beepVolume: number) => {
      if (!audioContextRef.current || settings.isMuted || !settings.enabled) {
        return;
      }

      try {
        const audioContext = audioContextRef.current;
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        // Configure oscillator
        oscillator.type = "sine"; // Smooth sine wave
        oscillator.frequency.value = frequency;

        // Configure volume with fade in/out
        const actualVolume = beepVolume * settings.volume;
        gainNode.gain.setValueAtTime(0, audioContext.currentTime);
        gainNode.gain.linearRampToValueAtTime(
          actualVolume,
          audioContext.currentTime + 0.01,
        ); // Fade in
        gainNode.gain.linearRampToValueAtTime(
          actualVolume,
          audioContext.currentTime + duration / 1000 - 0.01,
        );
        gainNode.gain.linearRampToValueAtTime(
          0,
          audioContext.currentTime + duration / 1000,
        ); // Fade out

        // Play sound
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + duration / 1000);
      } catch (error: any) {
        console.error("[AlertSounds] Failed to play beep:", error);
        onError?.(error);
      }
    },
    [settings.enabled, settings.isMuted, settings.volume, onError],
  );

  // Play alert sound for specific urgency level
  const playAlert = useCallback(
    async (urgency: EventUrgency) => {
      if (!settings.enabled || settings.isMuted) {
        console.warn("[AlertSounds] Skipping alert (disabled or muted)");
        return;
      }

      const preset = SOUND_PRESETS[urgency];
      if (!preset) {
        console.warn("[AlertSounds] No preset for urgency:", urgency);
        return;
      }

      console.warn(`[AlertSounds] Playing ${urgency} alert`);

      // Critical events play multiple beeps
      if (urgency === EventUrgency.CRITICAL) {
        for (let i = 0; i < CRITICAL_BEEP_COUNT; i++) {
          playBeep(preset.frequency, preset.duration, preset.volume);
          if (i < CRITICAL_BEEP_COUNT - 1) {
            await new Promise((resolve) =>
              setTimeout(resolve, preset.duration + CRITICAL_BEEP_INTERVAL),
            );
          }
        }
      } else {
        // Single beep for other urgency levels
        playBeep(preset.frequency, preset.duration, preset.volume);
      }
    },
    [settings.enabled, settings.isMuted, playBeep],
  );

  // Control functions
  const toggleMute = useCallback(() => {
    setSettings((prev) => ({ ...prev, isMuted: !prev.isMuted }));
  }, []);

  const setVolume = useCallback((newVolume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, newVolume));
    setSettings((prev) => ({ ...prev, volume: clampedVolume }));
  }, []);

  const setEnabled = useCallback((enabled: boolean) => {
    setSettings((prev) => ({ ...prev, enabled }));
  }, []);

  // Test sound function
  const playTestSound = useCallback(() => {
    playAlert(EventUrgency.MEDIUM);
  }, [playAlert]);

  return {
    playAlert,
    playTestSound,
    toggleMute,
    setVolume,
    setEnabled,
    enabled: settings.enabled,
    isMuted: settings.isMuted,
    volume: settings.volume,
  };
}
