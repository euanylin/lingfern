export const defaultPageWidth = 11906;
export const defaultPageHeight = 16838;
export const defaultPageMargin = 1080;
export const maxPageLength = 31680;
export const twipsToCentimeters = (twips: number) => twips * 2.54 / 1440;
export const centimetersToTwips = (centimeters: number) => Math.round(centimeters * 1440 / 2.54);
