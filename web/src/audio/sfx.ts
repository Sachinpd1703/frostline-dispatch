import { soundEngine, type AudioMix, type AudioSpeakerId } from './soundEngine';

/**
 * Backwards-compatible SFX facade backed by the procedural Web Audio `soundEngine`.
 */
export const sfx = {
  get muted(): boolean {
    return soundEngine.muted;
  },
  set muted(next: boolean) {
    soundEngine.setMuted(next);
  },
  get mix(): AudioMix {
    return soundEngine.mix;
  },
  setMix(partial: Partial<AudioMix>) {
    soundEngine.setMix(partial);
  },
  unlock() {
    soundEngine.unlock();
  },
  pack() {
    soundEngine.pack();
  },
  claim() {
    soundEngine.claim();
  },
  conflict() {
    soundEngine.conflict();
  },
  deliver(streak = 1) {
    soundEngine.deliver(streak);
  },
  chime(base = 523.25) {
    soundEngine.chime(base);
  },
  horn() {
    soundEngine.horn();
  },
  tirePop() {
    soundEngine.tirePop();
  },
  ratchet() {
    soundEngine.ratchet();
  },
  thud() {
    soundEngine.thud();
  },
  vanDoor() {
    soundEngine.vanDoor();
  },
  alert() {
    soundEngine.alert();
  },
  radioBlip(speakerId: AudioSpeakerId) {
    soundEngine.radioBlip(speakerId);
  },
  footstep(sprint = false) {
    soundEngine.footstep(sprint);
  },
};
