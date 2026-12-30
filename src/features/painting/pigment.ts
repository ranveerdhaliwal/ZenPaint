import { clamp, type Medium } from "./materials";

const wave = Math.sin;
const cell = (x: number) => x - Math.floor(x) - 0.5;
const sq = (x: number) => x * x;
// Surface patterns use document coordinates. Directional marks follow the
// across-brush coordinate instead. Reuse one result per stroke.
export class Pigment {
  shade = 0;
  sample(
    id: Medium,
    x: number,
    y: number,
    r: number,
    d: number,
    cross: number,
    g: number,
    strand: number,
    speed: number,
  ) {
    const edge = d / r,
      fade = clamp(r + 0.5 - d),
      u = cross / r;
    const size = Math.max(3, r * 0.33),
      a = x / size,
      b = y / size;
    const tooth = g / 12;
    this.shade = g * 0.7;
    switch (id) {
      case "watercolor": {
        const tide =
          wave(0.05 * x + wave(y * 0.03)) + wave(y * 0.09 + x * 0.08) * 0.5;
        const rim = clamp(1 - Math.abs(r - d - 1 + g * 0.12) / (r * 0.1 + 1));
        this.shade = g * 1.7 + tide * 15;
        return (
          clamp(r - d + 0.5 + g * 0.19) *
          (0.29 + rim * 0.22 + tide * 0.047 + 0.1 * (1 - speed))
        );
      }
      case "oil": {
        const ridge = wave(cross * 1.1 + strand * 2) * 14 + wave(u * 16) * 13;
        this.shade =
          ridge +
          strand * 31 -
          18 +
          g * 0.5 +
          clamp(1 - Math.abs(u + 0.61) * 8) * 32;
        return (
          clamp(r - d + strand * 0.17 * r + g * 0.025) * (0.92 + strand * 0.08)
        );
      }
      case "pastel":
        return fade * clamp(0.72 - tooth * 0.68 - 0.33 * edge ** 3);
      case "acrylic":
        this.shade += strand * 40 - 18;
        return fade * clamp((strand - 0.34 - tooth * 0.3) * 4);
      case "glaze":
        return fade * (0.11 + 0.16 * (1 - edge));
      case "graphite":
        this.shade += wave(cross * 3) * 15;
        return fade * clamp(0.45 - tooth * 0.48 + 0.15 * strand - edge * 0.21);
      case "charcoal":
        return fade * clamp(1.24 - edge * edge - tooth * 0.74 - 0.23 * speed);
      case "crayon":
        return (
          fade * clamp((0.42 - tooth + 0.17 * wave(x * 0.55 + y * 0.72)) * 3)
        );
      case "chalk":
        return (
          fade * clamp(0.63 + tooth * 0.97 + wave(u * 18) * 0.14 - edge * 0.24)
        );
      case "marker":
        return fade * 0.57;
      case "fountain":
        return fade * (0.82 + 0.17 * clamp(edge * edge));
      case "ballpoint":
        return fade * clamp(0.65 + tooth * 0.42 + edge * 0.22);
      case "airbrush":
        return 0.53 * clamp(1 - edge * edge) ** 3;
      case "neon":
        this.shade += clamp(1 - edge * 6) * 186;
        return clamp(1 - edge) ** 2 * 0.7 + clamp(1 - edge * 5) * 0.55;
      case "sponge":
        return (
          fade *
          clamp(
            0.55 +
              wave(x * 0.25 + wave(y * 0.31)) *
                wave(y * 0.19 + x * 0.12) *
                0.86 +
              tooth,
          )
        );
      case "halftone":
        return (
          fade *
          clamp(
            (0.46 - edge * 0.26 - Math.sqrt(sq(cell(a)) + sq(cell(b)))) * size,
          )
        );
      case "hatch":
        return fade * clamp(1.5 - Math.abs(cell(a + b)) * size * 0.84);
      case "crosshatch":
        return (
          fade *
          clamp(
            1.3 -
              Math.min(Math.abs(cell(a + b)), Math.abs(cell(a - b))) *
                size *
                0.79,
          )
        );
      case "woodcut":
        return (
          fade *
          clamp(
            (wave(0.19 * x + 0.35 * y + wave(x * 0.13) * 0.65) +
              0.62 +
              tooth * 0.3) *
              5,
          )
        );
      case "riso":
        return (
          fade * clamp(0.58 + 0.27 * wave(x * 1.2 + y * 0.54) + tooth * 0.6)
        );
      case "mezzotint":
        return fade * clamp((0.72 - edge * 0.9 + tooth) * 4);
      case "dither":
        return (
          fade *
          ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0
            ? 1
            : edge < 0.46
              ? 0.55
              : 0)
        );
      case "brick":
        return (
          fade *
          (Math.abs(cell(a * 0.42 + Math.floor(b) * 0.5)) < 0.465 &&
          Math.abs(cell(b)) < 0.42
            ? 0.91
            : 0)
        );
      case "marble": {
        const bend =
          wave(x * 0.028 + wave(y * 0.02)) * 6 + wave(0.09 * y + 0.037 * x);
        return fade * (0.18 + 0.82 * Math.abs(wave(y * 0.14 + bend)) ** 0.55);
      }
      case "copper":
        this.shade +=
          38 * wave(a * 4 + wave(b * 6)) * wave(b * 5 + wave(a * 3)) +
          tooth * 47;
        return fade;
      case "clay":
        this.shade +=
          90 * u -
          78 * Math.abs(u) ** 3 +
          clamp(1 - Math.abs(u - 0.63) * 7) * 48;
        return fade;
      case "corduroy":
        this.shade += 27 * wave(x * 0.78);
        return fade * (0.68 + 0.31 * wave(x * 0.78));
      case "burlap":
        return (
          fade *
          clamp(0.32 + 0.43 * (wave(x * 1.33) + wave(y * 1.35)) + tooth * 0.37)
        );
      case "denim":
        this.shade += 16 * wave(x * 0.8);
        return (
          fade * clamp(0.68 + wave(x * 1.38 + y * 0.97) * 0.29 + tooth * 0.21)
        );
      case "scales": {
        const v = cell(b + Math.sqrt(0.26 - sq(cell(a))));
        return fade * (0.26 + 0.68 * clamp(1 - Math.abs(v) * 5));
      }
      case "pebble":
        return (
          fade *
          clamp(
            (0.46 -
              Math.sqrt(sq(cell(a + Math.floor(b) * 0.5)) + sq(cell(b)))) *
              size,
          ) *
          (0.68 +
            wave(Math.floor(b) + Math.floor(a + Math.floor(b) * 0.5) * 7) *
              0.25)
        );
      case "lace":
        return (
          fade * clamp(1.3 - Math.abs(wave(a * 4) + wave(b * 4) - 0.16) * 2)
        );
      case "plaid":
        return (
          fade *
          (0.14 +
            (Math.abs(cell(a * 0.67)) < 0.24 ? 0.38 : 0) +
            (Math.abs(cell(b * 0.67)) < 0.21 ? 0.37 : 0))
        );
      case "silk":
        this.shade += 42 * wave(u * 11) + 15 * wave(u * 38);
        return fade * (0.74 + wave(u * 11) * 0.25);
      case "grain":
        return (
          fade *
          (0.45 +
            0.5 *
              Math.abs(
                wave(
                  y * 0.43 + wave(0.046 * x + 0.012 * y) + 0.9 * wave(y * 0.13),
                ),
              ))
        );
      default:
        throw Error("Unsupported pigment " + id);
    }
  }
}
