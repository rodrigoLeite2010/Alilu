export const MAX_TRANSCRIPTION_SECONDS = 120;
export const TRANSCRIPTION_SAMPLE_RATE = 16_000;
export const MAX_TRANSCRIPTION_BYTES = MAX_TRANSCRIPTION_SECONDS * TRANSCRIPTION_SAMPLE_RATE * 2 + 4096;
export const MAX_NARRATION_CHARACTERS = 1_200;

export const narrationVoices = {
  pf_dora: "Dora (voz feminina)",
  pm_alex: "Alex (voz masculina)",
} as const;

export type NarrationVoice = keyof typeof narrationVoices;

export interface VideoCaption {
  start: number;
  end: number;
  text: string;
}

export function captionAt(captions: readonly VideoCaption[], time: number) {
  let first = 0;
  let last = captions.length;
  while (first < last) {
    const middle = Math.floor((first + last) / 2);
    if (captions[middle].start <= time) first = middle + 1;
    else last = middle;
  }
  const caption = captions[first - 1];
  return caption && time < caption.end ? caption.text : "";
}

export function captionsForNarration(text: string, duration: number): VideoCaption[] {
  const lines: string[] = [];
  for (const paragraph of text.trim().split(/\n+/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      if (line && line.length + word.length > 68) {
        lines.push(line);
        line = "";
      }
      line = line ? `${line} ${word}` : word;
      if (/[.!?…]$/.test(word) && line.length >= 28) {
        lines.push(line);
        line = "";
      }
    }
    if (line) lines.push(line);
  }
  const totalWeight = lines.reduce((sum, line) => sum + line.length, 0);
  let elapsedWeight = 0;
  return lines.map((line) => {
    const start = duration * elapsedWeight / totalWeight;
    elapsedWeight += line.length;
    return { start, end: duration * elapsedWeight / totalWeight, text: line };
  });
}
