import type { Medium } from "./materials";
export type Study = {
  id: number;
  title: string;
  artist: string;
  date: string;
  ratio: number;
  medium: Medium;
  colors: string[];
  steps: string[];
};
export const studies: Study[] = [
  {
    id: 16568,
    title: "Water Lilies",
    artist: "Claude Monet",
    date: "1906",
    ratio: 1.04113,
    medium: "oil",
    colors: [
      "#364745",
      "#435d66",
      "#6a8290",
      "#889b89",
      "#b8ba87",
      "#d6d6c1",
      "#cb939b",
      "#f4e3c1",
    ],
    steps: [
      "Cover the pond in broad blue-green strokes. Leave the middle lighter.",
      "Pull the dark reflections down from the top. Soften just their lower edges with Blend.",
      "Group flat oval pads in uneven clusters. Break up the gaps with small blue ripples.",
      "Tap pink and cream into a few pads. Keep the brightest marks tiny.",
    ],
  },
  {
    id: 24645,
    title: "The Great Wave",
    artist: "Katsushika Hokusai",
    date: "1830/33",
    ratio: 1.45925,
    medium: "ink",
    colors: [
      "#182945",
      "#234682",
      "#397d9c",
      "#83acb6",
      "#b49679",
      "#d4c4a8",
      "#eddfc6",
      "#fff6e3",
    ],
    steps: [
      "Lay in a warm sky and mark the small triangle of Fuji low in the distance.",
      "Draw the wave as one sweeping hook. Leave paper showing inside the curl.",
      "Follow the curve with bands of indigo and blue. Tuck slender boats into the troughs.",
      "Split the foam into smaller hooks and scatter pale dots above them.",
    ],
  },
  {
    id: 111436,
    title: "The Basket of Apples",
    artist: "Paul Cezanne",
    date: "c. 1893",
    ratio: 1.25223,
    medium: "gouache",
    colors: [
      "#292f31",
      "#5e4837",
      "#828052",
      "#8a9ca4",
      "#a53d25",
      "#d28031",
      "#e6c782",
      "#f5eed9",
    ],
    steps: [
      "Block in the table and the tilted basket as simple planes.",
      "Anchor the bottle in dark green. Zigzag the pale cloth around its base.",
      "Paint each apple as two or three patches of red, yellow and green.",
      "Add cool shadows under the fruit and warm highlights to the cloth.",
    ],
  },
  {
    id: 56905,
    title: "Southampton Water",
    artist: "James McNeill Whistler",
    date: "1872",
    ratio: 1.51363,
    medium: "glaze",
    colors: [
      "#192831",
      "#233440",
      "#364b54",
      "#54635f",
      "#747c70",
      "#9b9880",
      "#cca358",
      "#fbe3a0",
    ],
    steps: [
      "Sweep blue-grey across the sky and a deeper shade across the water.",
      "Blur the horizon. Let a strip of lighter sky show through.",
      "Use a small brush for a few near-black masts and hulls.",
      "Place tiny gold lights and drag their reflections straight down.",
    ],
  },
  {
    id: 28560,
    title: "The Bedroom",
    artist: "Vincent van Gogh",
    date: "1889",
    ratio: 1.27737,
    medium: "gouache",
    colors: [
      "#263748",
      "#527c77",
      "#7794b4",
      "#b1c9c8",
      "#99624b",
      "#d4a455",
      "#b43b2b",
      "#f2dfad",
    ],
    steps: [
      "Find the back corner of the room. Fan out the lines of the floor from there.",
      "Block in cool walls and a warm floor. Leave room for the bed on the right.",
      "Build the bed from gold rectangles. Contrast the green window with the red blanket.",
      "Use thin dark lines to pick out the chairs and crooked picture frames.",
    ],
  },
  {
    id: 64818,
    title: "Stacks of Wheat",
    artist: "Claude Monet",
    date: "1890–91",
    ratio: 1.69223,
    medium: "pastel",
    colors: [
      "#494b65",
      "#77718e",
      "#8f9359",
      "#b67247",
      "#d39c5b",
      "#e2c379",
      "#b7c6cc",
      "#f6e8c7",
    ],
    steps: [
      "Divide the field and sky with a distant broken line of trees.",
      "Sketch the two stacks as domes with uneven shoulders.",
      "Drag violet shadows away from the stacks across the field.",
      "Layer short warm strokes on the sunlit straw. Let cooler marks peek through.",
    ],
  },
  {
    id: 90048,
    title: "Niagara Falls",
    artist: "Thomas Cole",
    date: "1830",
    ratio: 1.29076,
    medium: "oil",
    colors: [
      "#29352d",
      "#535534",
      "#875536",
      "#b58953",
      "#637e77",
      "#95aeb1",
      "#d3c392",
      "#f5eed7",
    ],
    steps: [
      "Begin with the pale sky and the distant bank. Keep their contrast low.",
      "Set the waterfall into the distance with a light band and rising mist.",
      "Frame the view with dark foreground rocks and trees.",
      "Stipple autumn leaves in ochre. Add tiny figures for scale.",
    ],
  },
  {
    id: 25865,
    title: "The Herring Net",
    artist: "Winslow Homer",
    date: "1885",
    ratio: 1.62524,
    medium: "watercolor",
    colors: [
      "#202b32",
      "#37454a",
      "#52666c",
      "#778986",
      "#a2a89d",
      "#915839",
      "#b9ad89",
      "#e4dfcf",
    ],
    steps: [
      "Wash a grey sky into the choppy water below.",
      "Draw a low dark boat tilted against the waves.",
      "Build two figures from bent shapes. Connect their hands with a sagging net.",
      "Break the waves into pale crests and catch a few silver fish in the net.",
    ],
  },
  {
    id: 14620,
    title: "Cliff Walk at Pourville",
    artist: "Claude Monet",
    date: "1882",
    ratio: 1.24872,
    medium: "oil",
    colors: [
      "#284955",
      "#518282",
      "#7496a8",
      "#a5c9d0",
      "#899452",
      "#c59862",
      "#b27067",
      "#f3e9cf",
    ],
    steps: [
      "Sweep a diagonal from the grassy cliff down toward the sea.",
      "Lay in bands of blue, keeping the sky lighter than the water.",
      "Flick warm grass strokes up across the cliff and dot the sea with sails.",
      "Suggest the two walkers with pale shapes. Add the arc of the parasol.",
    ],
  },
  {
    id: 80607,
    title: "Self-Portrait",
    artist: "Vincent van Gogh",
    date: "1887",
    ratio: 0.78471,
    medium: "pastel",
    colors: [
      "#20323a",
      "#3d595c",
      "#688786",
      "#916044",
      "#c9793d",
      "#dca773",
      "#eec7a2",
      "#d0cba3",
    ],
    steps: [
      "Place a tilted egg shape above dark shoulders. Mark the eye line halfway down.",
      "Separate the light and shadow sides of the face with warm and cool planes.",
      "Follow the cheek and beard with small curved strokes of orange and ochre.",
      "Use cooler dashes around the head and just a few dark marks at the eyes.",
    ],
  },
  {
    id: 109780,
    title: "Love of Winter",
    artist: "George Wesley Bellows",
    date: "1914",
    ratio: 1.26,
    medium: "gouache",
    colors: [
      "#29313c",
      "#59493c",
      "#74657e",
      "#869dae",
      "#b63a2d",
      "#d3984f",
      "#c7c8ce",
      "#f3ecde",
    ],
    steps: [
      "Sketch the rolling hills in pale violet and blue.",
      "Frame the snow with dark trees and long cool shadows.",
      "Cluster the skaters in small groups. Tilt each body in its direction of travel.",
      "Add flashes of red and gold to their coats and light gaps between them.",
    ],
  },
  {
    id: 16487,
    title: "The Bay of Marseille",
    artist: "Paul Cezanne",
    date: "c. 1885",
    ratio: 1.24779,
    medium: "gouache",
    colors: [
      "#233e44",
      "#425946",
      "#5674a0",
      "#498999",
      "#8fa4bc",
      "#b87048",
      "#d1a367",
      "#edd6a9",
    ],
    steps: [
      "Stack the sky, angular hills and bay in three bands.",
      "Cut the coast into the blue using blocks of warm ochre.",
      "Fit pale houses together like cubes and cap them with red roofs.",
      "Anchor the foreground with dark foliage. Echo its green in the distant hills.",
    ],
  },
  {
    id: 16571,
    title: "Arrival of the Normandy Train",
    artist: "Claude Monet",
    date: "1877",
    ratio: 1.33268,
    medium: "oil",
    colors: [
      "#202a35",
      "#3c454c",
      "#62626a",
      "#94725c",
      "#72899d",
      "#a2b7c5",
      "#d5c7b8",
      "#f1e8da",
    ],
    steps: [
      "Bring the tracks and platform edges together toward the distance.",
      "Lay in the roof supports and the solid dark train on the right.",
      "Scumble pale blue and cream over the engine for rising steam.",
      "Sharpen a few rails and figures against the mist. Keep the rest hazy.",
    ],
  },
  {
    id: 27992,
    title: "A Sunday on La Grande Jatte",
    artist: "Georges Seurat",
    date: "1884–86, border added 1888–89",
    ratio: 1.4927,
    medium: "dots",
    colors: [
      "#253642",
      "#405442",
      "#668846",
      "#8eac79",
      "#aacae0",
      "#d89848",
      "#b95b43",
      "#f5dfa8",
    ],
    steps: [
      "Use a broad brush to divide the lawn into cool shade and yellow-green sunlight.",
      "Place the water on the left. Mark tall tree trunks and dark figures on the right.",
      "Switch to a small dotted brush and alternate warm and cool colors over the grass.",
      "Pick out parasols and sails with light dots. Step back to let the colors merge.",
    ],
  },
];
export function localDay(d = new Date()) {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
const dayMs = 86400000;
const anchor = Date.UTC(2026, 11, 29) / dayMs;
// The initial release exposed today and the preceding thirteen days.
// Preserve that earliest accessible date even as the catalog grows.
export const firstDay = anchor - 13;
const originalRotation = [
  16568, 24645, 111436, 56905, 28560, 64818, 90048, 25865, 14620, 80607, 109780,
  16487, 16571, 27992,
];
export function studyFor(day: number) {
  const length = originalRotation.length;
  const id = originalRotation[(((day - anchor) % length) + length) % length];
  return studies.find((study) => study.id === id)!;
}
export function dayLabel(day: number, options: Intl.DateTimeFormatOptions) {
  return new Date(day * dayMs).toLocaleDateString(undefined, {
    ...options,
    timeZone: "UTC",
  });
}
export function archiveMonths(today: number) {
  const months: number[] = [];
  for (let day = today; day >= firstDay; ) {
    const date = new Date(day * dayMs);
    day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) / dayMs;
    months.push(day--);
  }
  return months;
}
export function archiveDays(month: number, today: number) {
  const date = new Date(month * dayMs);
  const last =
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0) / dayMs;
  const end = Math.min(last, today);
  return Array.from(
    { length: Math.max(0, end - Math.max(firstDay, month) + 1) },
    (_, i) => end - i,
  );
}
const sets = [
  ["Coast", "122738 234863 466f84 78a9b7 a5c5b8 d6d5bb eeb778 ffebd7"],
  ["Orchard", "292d21 3b6447 739662 b2bd77 e5b653 d66539 aa3342 f6e8c4"],
  ["Dusk", "292643 524572 796299 9d8399 e28680 f1ae72 ffd6a5 fae8da"],
  ["Graphite", "151518 34343b 50515a 696b72 929297 bdbcb9 e1ded6 fdfbf3"],
  ["Neon", "ff3d70 ff873d fff265 6cffab 50e3fc 6d7aff c787ff fff3fd"],
] as const;
export const palettes = [
  ...sets.map(([name, hex]) => ({
    key: name,
    name,
    colors: hex.split(" ").map((x) => "#" + x),
  })),
  ...studies.map((s) => ({
    key: String(s.id),
    name: s.title,
    colors: s.colors,
  })),
];
