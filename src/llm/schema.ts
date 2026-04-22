import { z } from "zod";

export const StyleSchema = z.enum([
  "swing",
  "bossa",
  "ballad",
  "latin",
  "funk",
]);

export const TimeSigSchema = z.union([
  z.tuple([z.literal(4), z.literal(4)]),
  z.tuple([z.literal(3), z.literal(4)]),
]);

export const ChordSegmentSchema = z.object({
  symbol: z.string().min(1),
  beats: z.number().positive(),
});

export const BarSchema = z.object({
  id: z.string().min(1),
  chords: z.array(ChordSegmentSchema).min(1),
});

export const SectionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  bars: z.array(BarSchema).min(1),
  repeats: z.number().int().min(1).max(16).default(1),
});

export const TrackSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    composer: z.string().optional(),
    key: z.string().min(1),
    style: StyleSchema,
    tempoBpm: z.number().int().min(40).max(320),
    timeSig: TimeSigSchema,
    sections: z.array(SectionSchema).min(1),
    version: z.literal(1),
  })
  .superRefine((track, ctx) => {
    const beatsPerBar = track.timeSig[0];
    track.sections.forEach((section, si) => {
      section.bars.forEach((bar, bi) => {
        const sum = bar.chords.reduce((a, c) => a + c.beats, 0);
        if (Math.abs(sum - beatsPerBar) > 1e-6) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `bar beats ${sum} != time sig ${beatsPerBar}`,
            path: ["sections", si, "bars", bi],
          });
        }
      });
    });
  });

export type Style = z.infer<typeof StyleSchema>;
export type TimeSig = z.infer<typeof TimeSigSchema>;
export type ChordSegment = z.infer<typeof ChordSegmentSchema>;
export type Bar = z.infer<typeof BarSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type Track = z.infer<typeof TrackSchema>;
