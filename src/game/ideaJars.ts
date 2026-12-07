export const JAR_IDS = ['jar-go', 'jar-watch', 'jar-do'] as const;
export type JarId = typeof JAR_IDS[number];
export const JAR_LABEL = { 'jar-go': 'Đi đâu', 'jar-watch': 'Xem gì', 'jar-do': 'Làm gì' } as const;
export const IDEA_LIMIT = 160;
export const PAPER_FLIGHT_MS = 1100;

export interface IdeaSlip { id: string; jar: JarId; idea: string }
export interface JarDraw { jar: JarId; idea: string; started: number }

export function isIdeaJar(id: string): id is JarId {
  return id === 'jar-go' || id === 'jar-watch' || id === 'jar-do';
}

const sameWriting = (a: string, b: string) => a.trim().normalize('NFC') === b.trim().normalize('NFC');

export function drawIdea(slips: readonly IdeaSlip[], jar: JarId, last: IdeaSlip | undefined, random = Math.random) {
  const inside = slips.filter(slip => slip.jar === jar);
  const different = last ? inside.filter(slip => !sameWriting(slip.idea, last.idea)) : inside;
  const choices = different.length ? different : inside;
  return choices[Math.floor(random() * choices.length)];
}

/** Measure both legs in screen pixels. A pan, a trembling finger or a vertical drag is not a shake. */
export class JarShake {
  private direction = 0;
  private extreme = 0;
  private vertical = false;
  turned = false;
  lean = 0;

  move(dx: number, dy: number) {
    const leg = 10;
    if (!this.direction && Math.abs(dy) >= leg && Math.abs(dy) > Math.abs(dx) * 1.25) this.vertical = true;
    if (this.vertical) return;
    if (!this.direction) {
      this.lean = Math.max(-1, Math.min(1, dx / leg));
      if (Math.abs(dx) < leg || Math.abs(dy) > Math.abs(dx)) return;
      this.direction = Math.sign(dx);
      this.extreme = dx;
      return;
    }
    const back = (this.extreme - dx) * this.direction;
    this.lean = this.direction * (1 - 2 * Math.max(0, Math.min(1, back / leg)));
    if (back < 0) this.extreme = dx;
    if (back >= leg) {
      this.turned = true;
      this.direction *= -1;
      this.extreme = dx;
    }
  }
}
