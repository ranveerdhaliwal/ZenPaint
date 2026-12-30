declare module "spectral.js" {
  export class Color {
    constructor(rgb: number[]);
    readonly sRGB: number[];
  }
  export function mix(a: [Color, number], b: [Color, number]): Color;
}
