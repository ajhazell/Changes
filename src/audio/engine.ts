import * as Tone from "tone";
import { Track } from "../llm/schema";
import { buildSchedule } from "./schedule";

export type PlayheadCallback = (pos: { bar: number; section: number; beat: number }) => void;

type Channels = {
  piano: Tone.Channel;
  bass: Tone.Channel;
  drums: Tone.Channel;
  master: Tone.Channel;
};

type Instruments = {
  piano: Tone.PolySynth;
  bass: Tone.MonoSynth;
  kick: Tone.MembraneSynth;
  snare: Tone.NoiseSynth;
  hat: Tone.NoiseSynth;
  ride: Tone.MetalSynth;
  rim: Tone.MembraneSynth;
};

let channels: Channels | null = null;
let instruments: Instruments | null = null;
let scheduledIds: number[] = [];
let onPlayhead: PlayheadCallback | null = null;

function ensureGraph(): { channels: Channels; instruments: Instruments } {
  if (channels && instruments) return { channels, instruments };
  const master = new Tone.Channel({ volume: 0 }).toDestination();
  const piano = new Tone.Channel({ volume: -6 }).connect(master);
  const bass = new Tone.Channel({ volume: -8 }).connect(master);
  const drums = new Tone.Channel({ volume: -10 }).connect(master);
  channels = { piano, bass, drums, master };

  instruments = {
    piano: new Tone.PolySynth(Tone.Synth, {
      envelope: { attack: 0.02, decay: 0.2, sustain: 0.3, release: 0.6 },
      oscillator: { type: "triangle" },
    }).connect(piano),
    bass: new Tone.MonoSynth({
      oscillator: { type: "sawtooth" },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.6, release: 0.2 },
      filter: { Q: 2, type: "lowpass", rolloff: -24 },
      filterEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.5, release: 0.2, baseFrequency: 200, octaves: 2 },
    }).connect(bass),
    kick: new Tone.MembraneSynth({ pitchDecay: 0.04, octaves: 6 }).connect(drums),
    snare: new Tone.NoiseSynth({
      noise: { type: "white" },
      envelope: { attack: 0.001, decay: 0.13, sustain: 0 },
    }).connect(drums),
    hat: new Tone.NoiseSynth({
      noise: { type: "white" },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0 },
    }).connect(drums),
    ride: new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.4, release: 0.2 },
      harmonicity: 5.1,
      modulationIndex: 32,
      resonance: 4000,
      octaves: 1.5,
    }).connect(drums),
    rim: new Tone.MembraneSynth({ pitchDecay: 0.005, octaves: 2 }).connect(drums),
  };
  return { channels, instruments };
}

export function setMute(part: "piano" | "bass" | "drums", muted: boolean) {
  const { channels } = ensureGraph();
  channels[part].mute = muted;
}

export function setVolume(part: "piano" | "bass" | "drums" | "master", db: number) {
  const { channels } = ensureGraph();
  channels[part].volume.value = db;
}

export async function start() {
  await Tone.start();
  Tone.Transport.start();
}

export function stop() {
  Tone.Transport.stop();
  Tone.Transport.cancel();
  scheduledIds = [];
}

export function pause() {
  Tone.Transport.pause();
}

export function setPlayheadCallback(cb: PlayheadCallback | null) {
  onPlayhead = cb;
}

export function loadTrack(track: Track, loop: boolean) {
  const { instruments } = ensureGraph();
  Tone.Transport.cancel();
  scheduledIds = [];
  Tone.Transport.bpm.value = track.tempoBpm;
  Tone.Transport.swing = track.style === "swing" || track.style === "ballad" ? 0.5 : 0;
  Tone.Transport.swingSubdivision = "8n";

  const { events, totalBeats } = buildSchedule(track);
  const beatToSec = (b: number) => (60 / track.tempoBpm) * b;

  for (const e of events) {
    const time = beatToSec(e.time);
    let id = -1;
    switch (e.type) {
      case "piano":
        id = Tone.Transport.schedule((t) => {
          if (e.midis.length === 0) return;
          const freqs = e.midis.map((m) => Tone.Frequency(m, "midi").toFrequency());
          instruments.piano.triggerAttackRelease(freqs, beatToSec(e.durationBeats * 0.95), t);
        }, time);
        break;
      case "bass":
        id = Tone.Transport.schedule((t) => {
          instruments.bass.triggerAttackRelease(
            Tone.Frequency(e.midi, "midi").toFrequency(),
            beatToSec(e.durationBeats),
            t,
          );
        }, time);
        break;
      case "drum":
        id = Tone.Transport.schedule((t) => {
          switch (e.inst) {
            case "kick":
              instruments.kick.triggerAttackRelease("C2", "8n", t, e.velocity);
              break;
            case "snare":
              instruments.snare.triggerAttackRelease("16n", t, e.velocity);
              break;
            case "hat":
              instruments.hat.triggerAttackRelease("32n", t, e.velocity * 0.6);
              break;
            case "ride":
              instruments.ride.triggerAttackRelease("C5", "8n", t, e.velocity * 0.4);
              break;
            case "rim":
              instruments.rim.triggerAttackRelease("C4", "16n", t, e.velocity);
              break;
          }
        }, time);
        break;
      case "barline":
        id = Tone.Transport.schedule((t) => {
          Tone.Draw.schedule(() => {
            onPlayhead?.({ bar: e.bar, section: e.section, beat: 0 });
          }, t);
        }, time);
        break;
    }
    scheduledIds.push(id);
  }

  if (loop) {
    Tone.Transport.loop = true;
    Tone.Transport.loopStart = 0;
    Tone.Transport.loopEnd = beatToSec(totalBeats);
  } else {
    Tone.Transport.loop = false;
  }
}
