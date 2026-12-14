import { z } from 'zod';
export const hex = z.string().regex(/^#[\da-fA-F]{6}$/);
export const identifier = z.string().regex(/^(?!(?:constructor|prototype)$)[a-z][a-z0-9_-]{0,47}$/);
export const palette = z.record(identifier, hex).refine(colors => Object.keys(colors).length <= 16).meta({maxProperties:16});
// Presentation options live in the profile. A portable work still declares
// only its own standard/alternate layers in the v1 parts format.
export const choices = {
  base:['bare','bowl','pot','celadon','porcelain','planter','basket','glass','rock','footed','ceramic','bronzePot','fluted','catPot','barrel','bag','moonPot','terrarium','teacup','boat'],
  accessory:['none','scarf','star','bow','bandana','bell','camellia','pendant','leafPin','pearls','tie','key','clover','heart','moon','medal','ribbonKnot','orange','beads','featherPin'],
  scene:['clear','dawn','night','glade','mist','drizzle','sunset','aurora','snowfall','coast','dunes','clouds','forest','lake','cherry','bambooGrove','lanterns','meadow','cosmos','rainbow','waterfall','city'],
  ground:['none','shadow','stones','grass','moss','petals','autumn','water','snow','beach','cloverPatch','mushrooms','daisies','path','deck','cloudBank','pond','crystals','blanket','bricks'],
} as const;
export const plantStyles=['cluster','breeze','bouquet','twins','trellis','arch','butterflies','ribbon','ivy','sprouts','bonsai'] as const;
export const expressions=['smile','dream','starEyes','wink','heartEyes','tears','glasses','lashes','brightEyes','freckles','sunglasses'] as const;
export const lineStyles=['outline','stitch','gilded'] as const;
export const appearanceSchema = z.strictObject({
  colors: palette.optional(),
  variant: z.enum(['standard','alternate','inkWash',...lineStyles,...plantStyles,...expressions]).optional(),
  base: z.enum(choices.base).optional(),
  accessory: z.enum(choices.accessory).optional(),
  scene: z.enum(choices.scene).optional(),
  ground: z.enum(choices.ground).optional(),
  intensity: z.number().min(0).max(1.5).optional(),
  idle: z.boolean().optional(), effects: z.number().min(0).max(1).optional(),
});
export type Appearance = z.infer<typeof appearanceSchema>;
export const defaultLook = { colors: {}, variant: 'standard', base: 'bare', accessory: 'none', scene: 'clear',
  ground: 'shadow', intensity: 1, idle: true, effects: .75 } satisfies Required<Appearance>;
