const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const startButton = document.getElementById("start");
const ui = {
  wave: document.getElementById("wave"),
  score: document.getElementById("score"),
  fps: document.getElementById("fps"),
  hp: document.getElementById("hp"),
  crystal: document.getElementById("crystal")
};

ctx.imageSmoothingEnabled = false;

const W = canvas.width;
const H = canvas.height;
const FOV = Math.PI / 3;
const MAX_DEPTH = 18;
const LEVEL_SCALE = 1;

// =====================
// PERFORMANCE SETTINGS
// =====================
// 2 = sharper, heavier. 3-4 = faster. 4 is a good browser default for this raycaster.
const WALL_STRIP = 4;
// Floor/ceiling are rendered into a low-res pixel buffer, then scaled up once.
const PLANE_W = 320;
const PLANE_H = 180;

let frameCounter = 0;
let skyCacheKey = "";
let skyGradientCache = null;
let floorShadeGradientCache = null;
let vignetteGradientCache = null;
const planeCanvas = document.createElement("canvas");
planeCanvas.width = PLANE_W;
planeCanvas.height = PLANE_H;
const planeCtx = planeCanvas.getContext("2d");
const planeImage = planeCtx.createImageData(PLANE_W, PLANE_H);
const planePixels = new Uint32Array(planeImage.data.buffer);
const PLANE_TEX = 64;
let planeTextures = null;
let doorTexture = null;
let openDoorTexture = null;

const enemyPrefixes = ["enemy", "head", "portrait", "sailor", "raider", "masker", "bruiser", "whipper", "gunner"];
const requiredEnemyFrames = ["walk_0", "walk_1", "walk_2", "walk_3", "attack_0", "hit_0", "death_0"];
const optionalEnemyFrames = ["back_0", "back_1", "side_0", "side_1", "side_2", "side_3", "corpse_0"];
const propSpriteNames = [
  "prop_desk",
  "prop_chair",
  "prop_monitor",
  "prop_cabinet",
  "prop_watercooler",
  "prop_plant",
  "prop_copier",
  "prop_trash",
  "prop_boxes",
  "prop_lamp",
  "prop_serverrack",
  "prop_clock",
  "prop_coffee",
  "prop_divider",
  "prop_papers",
  "prop_alarm"
];
const baseSpriteNames = [
  "crystal",
  "gem",
  "chest",
  "stone",
  "dirt",
  "office_wall_cubicle",
  "office_wall_wallpaper",
  "office_wall_server",
  "office_wall_glass",
  "office_wall_pipes",
  "office_wall_elevator",
  "office_wall_tile",
  "office_wall_red",
  "office_door",
  "office_door_open",
  "office_floor_carpet",
  "office_floor_tiles",
  "office_floor_concrete",
  "office_floor_parquet",
  "office_floor_wet",
  "office_floor_cables",
  "office_floor_blood",
  "office_floor_broken",
  "weapon_fists_0",
  "weapon_fists_1",
  "weapon_pistol_0",
  "weapon_pistol_1",
  "weapon_shotgun_0",
  "weapon_shotgun_1",
  "weapon_axe_0",
  "weapon_axe_1"
];
const spriteNames = [
  ...baseSpriteNames,
  ...propSpriteNames,
  ...enemyPrefixes.flatMap(prefix => requiredEnemyFrames.map(frame => `${prefix}_${frame}`))
];
const optionalSpriteNames = enemyPrefixes.flatMap(prefix => optionalEnemyFrames.map(frame => `${prefix}_${frame}`));

const weapons = [
  { id: "fists", label: "FISTS", damage: 18, range: 1.25, cone: .24, reload: .34, ammo: 0, flash: false, drawScale: .98, yOffset: 0 },
  { id: "pistol", label: "PISTOL", damage: 34, range: 8.5, cone: .16, reload: .24, reloadTime: 1.1, ammo: 1, clipSize: 7, flash: true, drawScale: .68, yOffset: 4 },
  { id: "shotgun", label: "SHOTGUN", damage: 82, range: 5.2, cone: .32, reload: .72, reloadTime: 1.45, ammo: 1, clipSize: 2, flash: true, drawScale: .78, yOffset: 0 },
  { id: "axe", label: "AXE", damage: 68, range: 1.65, cone: .30, reload: .55, ammo: 0, flash: false, drawScale: .82, yOffset: 0 }
];

const LEVELS = [
  {
    name: "LEVEL 1: PHOTO HALLS",
    theme: { wall: "office_wall_cubicle", accent: "office_wall_wallpaper", floor: "office_floor_carpet", ceilingTex: "office_floor_concrete", ceiling: ["#17151e", "#33272f"], floorTint: "#181615" },
    map: [
      "1111111111111111",
      "1....1....2....1",
      "1....1.........1",
      "1....111..111..1",
      "1..............1",
      "1.111..22..111.1",
      "1...1......1...1",
      "1...1......1...1",
      "1.111..11..111.1",
      "1..............1",
      "1..111....111..1",
      "1......2.......1",
      "1..11......11..1",
      "1..............1",
      "1111111111111111"
    ],
    start: [1.5, 1.5, .05],
    enemies: [[7.5, 1.5, "brute"], [9.5, 1.5, "head"], [11.5, 1.5, "gunner"], [14.5, 1.5, "head"], [5.5, 4.5, "raider"], [11.5, 4.5, "bruiser"], [1.5, 5.5, "masker"], [6.5, 7.5, "whipper"], [12.5, 7.5, "head"], [5.5, 8.5, "brute"], [6.5, 9.5, "head"], [12.5, 9.5, "raider"], [4.5, 11.5, "bruiser"], [2.5, 12.5, "masker"], [6.5, 12.5, "brute"], [8.5, 12.5, "gunner"]],
    pickups: [["gem", 9.5, 1.5], ["chest", 2.4, 7.5], ["gem", 6.5, 13.4], ["chest", 10.5, 13.5], ["crystal", 14.25, 13.4, true]],
    props: [["prop_desk", 2.5, 2.5, .58], ["prop_chair", 4.5, 4.5, .42], ["prop_monitor", 12.5, 2.5, .38], ["prop_cabinet", 13.5, 10.5, .52], ["prop_plant", 2.5, 12.5, .42]],
    doors: [[10.5, 2.5], [7.5, 4.5], [14.5, 5.5], [1.5, 8.5], [4.5, 9.5], [11.5, 9.5]]
  },
  {
    name: "LEVEL 2: PORTRAIT BLOCK",
    theme: { wall: "office_wall_wallpaper", accent: "office_wall_glass", floor: "office_floor_tiles", ceilingTex: "office_floor_broken", ceiling: ["#14181b", "#253036"], floorTint: "#16191a" },
    map: [
      "1111111111111111",
      "1....1.......2.1",
      "1....1..111....1",
      "1..111..1......1",
      "1...........11.1",
      "1..11.....1....1",
      "1..11..2221....1",
      "1..............1",
      "1.111....111...1",
      "1...1......1...1",
      "1...1..11..1...1",
      "1..............1",
      "1..111....111..1",
      "1..............1",
      "1111111111111111"
    ],
    start: [1.5, 13.5, -.75],
    enemies: [[4.5, 1.5, "portrait"], [8.5, 1.5, "gunner"], [2.5, 2.5, "portrait"], [6.5, 2.5, "raider"], [11.5, 2.5, "masker"], [14.5, 2.5, "bruiser"], [7.5, 3.5, "head"], [9.5, 4.5, "whipper"], [2.5, 5.5, "head"], [12.5, 5.5, "portrait"], [13.5, 6.5, "raider"], [2.5, 7.5, "masker"], [5.5, 7.5, "bruiser"], [7.5, 8.5, "head"], [12.5, 9.5, "portrait"], [14.5, 9.5, "gunner"], [9.5, 10.5, "portrait"], [8.5, 11.5, "raider"], [12.5, 11.5, "masker"], [14.5, 11.5, "bruiser"], [7.5, 13.5, "whipper"], [14.5, 13.5, "portrait"]],
    pickups: [["chest", 3.5, 4.5], ["gem", 8.5, 13.5], ["gem", 12.5, 1.5], ["chest", 1.5, 11.5], ["chest", 11.5, 13.5], ["crystal", 14.25, 7.5, true]],
    props: [["prop_watercooler", 2.5, 4.5, .43], ["prop_copier", 9.5, 4.5, .55], ["prop_trash", 13.5, 9.5, .45], ["prop_clock", 5.5, 11.5, .35], ["prop_papers", 10.5, 13.5, .42]],
    doors: [[9.5, 1.5], [14.5, 1.5], [4.5, 4.5], [3.5, 7.5], [9.5, 7.5], [4.5, 11.5]]
  },
  {
    name: "LEVEL 3: SAILOR PIT",
    theme: { wall: "office_wall_pipes", accent: "office_wall_elevator", floor: "office_floor_wet", ceilingTex: "office_floor_cables", ceiling: ["#101414", "#202926"], floorTint: "#111714" },
    map: [
      "1111111111111111",
      "1......1.......1",
      "1..11..1..11...1",
      "1..11.....11...1",
      "1..............1",
      "1.111..22..111.1",
      "1.1..........1.1",
      "1.1....22....1.1",
      "1.1..........1.1",
      "1..............1",
      "1..111....111..1",
      "1.....1..1.....1",
      "1..11......11..1",
      "1..............1",
      "1111111111111111"
    ],
    start: [1.5, 1.5, .25],
    enemies: [[4.5, 1.5, "sailor"], [6.5, 1.5, "head"], [10.5, 1.5, "gunner"], [13.5, 2.5, "raider"], [3.5, 4.5, "masker"], [8.5, 4.5, "bruiser"], [12.5, 4.5, "sailor"], [1.5, 5.5, "sailor"], [6.5, 5.5, "head"], [14.5, 5.5, "whipper"], [8.5, 6.5, "raider"], [10.5, 6.5, "masker"], [4.5, 7.5, "bruiser"], [14.5, 7.5, "sailor"], [5.5, 8.5, "sailor"], [7.5, 8.5, "head"], [9.5, 9.5, "sailor"], [2.5, 11.5, "raider"], [5.5, 11.5, "masker"], [10.5, 11.5, "bruiser"], [12.5, 11.5, "gunner"], [14.5, 11.5, "sailor"], [6.5, 12.5, "head"], [8.5, 12.5, "sailor"], [3.5, 13.5, "raider"], [5.5, 13.5, "whipper"]],
    pickups: [["gem", 6.5, 5.5], ["chest", 1.5, 13.5], ["chest", 11.5, 1.5], ["chest", 13.5, 13.5], ["gem", 9.5, 4.5], ["crystal", 14.25, 9.5, true]],
    props: [["prop_serverrack", 12.5, 2.5, .58], ["prop_lamp", 5.5, 5.5, .48], ["prop_divider", 11.5, 9.5, .52], ["prop_boxes", 2.5, 10.5, .52], ["prop_coffee", 13.5, 13.5, .36]],
    doors: [[4.5, 4.5], [11.5, 4.5], [1.5, 6.5], [7.5, 6.5], [14.5, 6.5], [3.5, 11.5]]
  },
  {
    name: "LEVEL 4: FAMILY VAULT",
    theme: { wall: "office_wall_server", accent: "office_wall_tile", floor: "office_floor_cables", ceilingTex: "office_floor_concrete", ceiling: ["#11131a", "#222431"], floorTint: "#121217" },
    map: [
      "1111111111111111",
      "1..............1",
      "1..111....111..1",
      "1..1........1..1",
      "1..1..2222..1..1",
      "1..............1",
      "1.111.1..1.111.1",
      "1.1..........1.1",
      "1.1..111111..1.1",
      "1..............1",
      "1..111....111..1",
      "1......11......1",
      "1..11......11..1",
      "1..............1",
      "1111111111111111"
    ],
    start: [14.5, 1.5, 2.9],
    enemies: [[1.5, 1.5, "portrait"], [3.5, 1.5, "sailor"], [5.5, 1.5, "masker"], [10.5, 1.5, "bruiser"], [7.5, 2.5, "raider"], [1.5, 3.5, "portrait"], [6.5, 3.5, "sailor"], [11.5, 3.5, "portrait"], [14.5, 4.5, "sailor"], [7.5, 5.5, "masker"], [12.5, 5.5, "bruiser"], [5.5, 6.5, "raider"], [14.5, 6.5, "portrait"], [4.5, 7.5, "sailor"], [10.5, 7.5, "portrait"], [11.5, 8.5, "sailor"], [3.5, 9.5, "masker"], [6.5, 9.5, "bruiser"], [8.5, 9.5, "raider"], [1.5, 10.5, "portrait"], [7.5, 10.5, "sailor"], [10.5, 11.5, "portrait"], [2.5, 12.5, "sailor"], [5.5, 12.5, "masker"], [8.5, 12.5, "bruiser"], [1.5, 13.5, "raider"], [3.5, 13.5, "portrait"], [6.5, 13.5, "sailor"], [9.5, 13.5, "portrait"], [13.5, 13.5, "sailor"]],
    pickups: [["chest", 14.5, 7.5], ["gem", 1.5, 1.5], ["gem", 8.5, 9.5], ["chest", 13.5, 1.5], ["chest", 4.5, 11.5], ["gem", 12.5, 13.5], ["crystal", 1.5, 11.5, true]],
    props: [["prop_cabinet", 13.5, 1.5, .50], ["prop_desk", 4.5, 5.5, .56], ["prop_chair", 11.5, 5.5, .42], ["prop_papers", 5.5, 9.5, .42], ["prop_alarm", 12.5, 11.5, .38]],
    doors: [[4.5, 1.5], [3.5, 5.5], [9.5, 5.5], [6.5, 7.5], [1.5, 8.5], [14.5, 8.5]]
  },
  {
    name: "LEVEL 5: EXIT SLAUGHTER",
    theme: { wall: "office_wall_red", accent: "office_wall_glass", floor: "office_floor_blood", ceilingTex: "office_floor_broken", ceiling: ["#190d0d", "#351313"], floorTint: "#160b0b" },
    map: [
      "1111111111111111",
      "1..............1",
      "1..111....111..1",
      "1..1........1..1",
      "1..1..1111..1..1",
      "1..............1",
      "1.111......111.1",
      "1.....2222.....1",
      "1.111......111.1",
      "1..............1",
      "1..1..1111..1..1",
      "1..1........1..1",
      "1..111....111..1",
      "1..............1",
      "1111111111111111"
    ],
    start: [1.5, 13.5, -.35],
    enemies: [[2.5, 1.5, "brute"], [4.5, 1.5, "sailor"], [9.5, 1.5, "bruiser"], [12.5, 1.5, "masker"], [1.5, 2.5, "raider"], [7.5, 2.5, "brute"], [6.5, 3.5, "sailor"], [8.5, 3.5, "portrait"], [10.5, 3.5, "brute"], [1.5, 4.5, "sailor"], [4.5, 4.5, "bruiser"], [11.5, 4.5, "masker"], [13.5, 4.5, "raider"], [5.5, 5.5, "brute"], [8.5, 5.5, "sailor"], [14.5, 5.5, "portrait"], [1.5, 6.5, "brute"], [10.5, 6.5, "sailor"], [3.5, 7.5, "bruiser"], [5.5, 8.5, "masker"], [7.5, 8.5, "raider"], [14.5, 8.5, "brute"], [4.5, 9.5, "sailor"], [8.5, 9.5, "portrait"], [11.5, 9.5, "brute"], [2.5, 10.5, "sailor"], [5.5, 10.5, "bruiser"], [13.5, 10.5, "masker"], [8.5, 11.5, "raider"], [10.5, 11.5, "brute"], [7.5, 12.5, "sailor"], [9.5, 12.5, "portrait"], [4.5, 13.5, "brute"], [6.5, 13.5, "sailor"], [8.5, 13.5, "bruiser"], [11.5, 13.5, "masker"]],
    pickups: [["chest", 14.5, 13.5], ["chest", 1.5, 1.5], ["gem", 7.5, 1.5], ["gem", 14.5, 1.5], ["chest", 1.5, 8.5], ["chest", 11.5, 11.5], ["gem", 6.5, 6.5], ["crystal", 14.25, 7.5, true]],
    props: [["prop_alarm", 4.5, 1.5, .42], ["prop_trash", 2.5, 9.5, .46], ["prop_papers", 11.5, 9.5, .44], ["prop_serverrack", 13.5, 1.5, .58], ["prop_boxes", 4.5, 13.5, .52], ["prop_plant", 12.5, 13.5, .42]],
    doors: [[3.5, 1.5], [10.5, 1.5], [3.5, 5.5], [12.5, 5.5], [3.5, 9.5], [12.5, 9.5]]
  },
  {
    name: "LEVEL 6: GLASS GAUNTLET",
    theme: { wall: "office_wall_glass", accent: "office_wall_server", floor: "office_floor_tiles", ceilingTex: "office_floor_concrete", ceiling: ["#10161c", "#24313a"], floorTint: "#121719" },
    map: [
      "1111111111111111",
      "1..............1",
      "1.111.1111.111.1",
      "1...1......1...1",
      "111.1.1221.1.111",
      "1.....1..1.....1",
      "1.111......111.1",
      "1....22..22....1",
      "1.111......111.1",
      "1.....1..1.....1",
      "111.1.1221.1.111",
      "1...1......1...1",
      "1.111.1111.111.1",
      "1..............1",
      "1111111111111111"
    ],
    start: [1.5, 13.5, -.45],
    enemies: [[2.5, 1.5, "gunner"], [5.5, 1.5, "raider"], [10.5, 1.5, "gunner"], [13.5, 1.5, "whipper"], [3.5, 3.5, "masker"], [7.5, 3.5, "portrait"], [12.5, 3.5, "bruiser"], [5.5, 5.5, "whipper"], [10.5, 5.5, "gunner"], [1.5, 6.5, "head"], [14.5, 6.5, "raider"], [4.5, 7.5, "bruiser"], [11.5, 7.5, "masker"], [1.5, 8.5, "gunner"], [14.5, 8.5, "whipper"], [5.5, 9.5, "raider"], [10.5, 9.5, "gunner"], [3.5, 11.5, "portrait"], [7.5, 11.5, "whipper"], [12.5, 11.5, "bruiser"], [2.5, 13.5, "head"], [5.5, 13.5, "gunner"], [10.5, 13.5, "masker"], [13.5, 13.5, "whipper"]],
    pickups: [["chest", 14.5, 13.5], ["gem", 2.5, 1.5], ["gem", 13.5, 1.5], ["chest", 7.5, 7.5], ["gem", 8.5, 7.5], ["chest", 1.5, 1.5], ["crystal", 14.25, 1.5, true]],
    props: [["prop_serverrack", 6.5, 1.5, .58], ["prop_monitor", 9.5, 1.5, .38], ["prop_divider", 4.5, 7.5, .52], ["prop_copier", 11.5, 7.5, .55], ["prop_plant", 2.5, 13.5, .42], ["prop_alarm", 13.5, 13.5, .38]],
    doors: [[4.5, 1.5], [11.5, 1.5], [5.5, 6.5], [10.5, 6.5], [4.5, 13.5], [11.5, 13.5]]
  },
  {
    name: "LEVEL 7: CABLE MAZE",
    theme: { wall: "office_wall_pipes", accent: "office_wall_elevator", floor: "office_floor_cables", ceilingTex: "office_floor_wet", ceiling: ["#0d1212", "#1f2825"], floorTint: "#0f1413" },
    map: [
      "1111111111111111",
      "1....1....1....1",
      "1.11.1.11.1.11.1",
      "1.1..........1.1",
      "1.1.111..111.1.1",
      "1.....1..1.....1",
      "11111.1..1.11111",
      "1......22......1",
      "11111.1..1.11111",
      "1.....1..1.....1",
      "1.1.111..111.1.1",
      "1.1..........1.1",
      "1.11.1.11.1.11.1",
      "1....1....1....1",
      "1111111111111111"
    ],
    start: [1.5, 1.5, .2],
    enemies: [[4.5, 1.5, "head"], [9.5, 1.5, "gunner"], [14.5, 1.5, "whipper"], [3.5, 3.5, "raider"], [7.5, 3.5, "masker"], [12.5, 3.5, "gunner"], [5.5, 5.5, "whipper"], [10.5, 5.5, "bruiser"], [1.5, 7.5, "sailor"], [6.5, 7.5, "gunner"], [9.5, 7.5, "raider"], [14.5, 7.5, "sailor"], [5.5, 9.5, "masker"], [10.5, 9.5, "whipper"], [3.5, 11.5, "gunner"], [7.5, 11.5, "bruiser"], [12.5, 11.5, "raider"], [1.5, 13.5, "whipper"], [6.5, 13.5, "head"], [9.5, 13.5, "gunner"], [14.5, 13.5, "masker"]],
    pickups: [["gem", 4.5, 1.5], ["chest", 14.5, 1.5], ["gem", 1.5, 7.5], ["chest", 14.5, 7.5], ["gem", 6.5, 13.5], ["chest", 9.5, 13.5], ["crystal", 14.25, 13.5, true]],
    props: [["prop_lamp", 6.5, 7.5, .48], ["prop_boxes", 9.5, 7.5, .52], ["prop_serverrack", 4.5, 13.5, .58], ["prop_clock", 11.5, 1.5, .34], ["prop_trash", 2.5, 11.5, .45], ["prop_cabinet", 13.5, 3.5, .52]],
    doors: [[4.5, 3.5], [11.5, 3.5], [5.5, 7.5], [10.5, 7.5], [4.5, 11.5], [11.5, 11.5]]
  },
  {
    name: "LEVEL 8: PARQUET OFFICES",
    theme: { wall: "office_wall_wallpaper", accent: "office_wall_red", floor: "office_floor_parquet", ceilingTex: "office_floor_broken", ceiling: ["#171018", "#302025"], floorTint: "#17110d" },
    map: [
      "1111111111111111",
      "1......11......1",
      "1.111..11..111.1",
      "1...1......1...1",
      "1...1.1221.1...1",
      "1..............1",
      "1.111.1111.111.1",
      "1..............1",
      "1.111.1111.111.1",
      "1..............1",
      "1...1.1221.1...1",
      "1...1......1...1",
      "1.111..11..111.1",
      "1......11......1",
      "1111111111111111"
    ],
    start: [14.5, 13.5, -2.75],
    enemies: [[1.5, 1.5, "portrait"], [5.5, 1.5, "gunner"], [10.5, 1.5, "whipper"], [14.5, 1.5, "portrait"], [3.5, 3.5, "masker"], [7.5, 3.5, "gunner"], [12.5, 3.5, "bruiser"], [2.5, 5.5, "whipper"], [6.5, 5.5, "raider"], [9.5, 5.5, "gunner"], [13.5, 5.5, "masker"], [1.5, 7.5, "brute"], [5.5, 7.5, "whipper"], [10.5, 7.5, "gunner"], [14.5, 7.5, "brute"], [2.5, 9.5, "raider"], [6.5, 9.5, "gunner"], [9.5, 9.5, "whipper"], [13.5, 9.5, "masker"], [3.5, 11.5, "bruiser"], [7.5, 11.5, "portrait"], [12.5, 11.5, "gunner"], [1.5, 13.5, "whipper"], [5.5, 13.5, "portrait"], [10.5, 13.5, "gunner"]],
    pickups: [["chest", 1.5, 1.5], ["gem", 14.5, 1.5], ["gem", 1.5, 7.5], ["chest", 14.5, 7.5], ["gem", 5.5, 13.5], ["chest", 10.5, 13.5], ["crystal", 1.5, 13.5, true]],
    props: [["prop_desk", 3.5, 5.5, .56], ["prop_chair", 12.5, 5.5, .42], ["prop_papers", 5.5, 7.5, .42], ["prop_coffee", 10.5, 7.5, .36], ["prop_plant", 2.5, 13.5, .42], ["prop_clock", 13.5, 1.5, .35]],
    doors: [[4.5, 1.5], [11.5, 1.5], [1.5, 5.5], [14.5, 5.5], [4.5, 13.5], [11.5, 13.5]]
  },
  {
    name: "LEVEL 9: BLOOD ARCHIVE",
    theme: { wall: "office_wall_red", accent: "office_wall_tile", floor: "office_floor_blood", ceilingTex: "office_floor_cables", ceiling: ["#1a0909", "#351112"], floorTint: "#150806" },
    map: [
      "1111111111111111",
      "1..............1",
      "1.11.111111.11.1",
      "1.11........11.1",
      "1....111111....1",
      "1111.1....1.1111",
      "1....1.22.1....1",
      "1..............1",
      "1....1.22.1....1",
      "1111.1....1.1111",
      "1....111111....1",
      "1.11........11.1",
      "1.11.111111.11.1",
      "1..............1",
      "1111111111111111"
    ],
    start: [1.5, 7.5, 0],
    enemies: [[2.5, 1.5, "gunner"], [5.5, 1.5, "whipper"], [10.5, 1.5, "bruiser"], [13.5, 1.5, "masker"], [4.5, 3.5, "raider"], [7.5, 3.5, "gunner"], [11.5, 3.5, "whipper"], [1.5, 4.5, "sailor"], [14.5, 4.5, "sailor"], [4.5, 6.5, "gunner"], [11.5, 6.5, "whipper"], [7.5, 7.5, "bruiser"], [8.5, 7.5, "masker"], [4.5, 8.5, "raider"], [11.5, 8.5, "gunner"], [1.5, 10.5, "sailor"], [14.5, 10.5, "whipper"], [4.5, 11.5, "masker"], [7.5, 11.5, "gunner"], [11.5, 11.5, "bruiser"], [2.5, 13.5, "whipper"], [5.5, 13.5, "gunner"], [10.5, 13.5, "raider"], [13.5, 13.5, "masker"]],
    pickups: [["chest", 13.5, 1.5], ["gem", 2.5, 1.5], ["chest", 7.5, 7.5], ["gem", 8.5, 7.5], ["chest", 1.5, 13.5], ["gem", 13.5, 13.5], ["crystal", 14.25, 7.5, true]],
    props: [["prop_alarm", 1.5, 4.5, .42], ["prop_trash", 14.5, 4.5, .46], ["prop_cabinet", 4.5, 6.5, .52], ["prop_boxes", 11.5, 8.5, .52], ["prop_papers", 7.5, 11.5, .42], ["prop_lamp", 8.5, 3.5, .46]],
    doors: [[4.5, 1.5], [11.5, 1.5], [1.5, 7.5], [14.5, 7.5], [4.5, 13.5], [11.5, 13.5]]
  },
  {
    name: "LEVEL 10: FINAL STORAGE",
    theme: { wall: "office_wall_server", accent: "office_wall_elevator", floor: "office_floor_broken", ceilingTex: "office_floor_concrete", ceiling: ["#0d0f14", "#202533"], floorTint: "#101014" },
    map: [
      "1111111111111111",
      "1..1..........11",
      "1..1.1111.11...1",
      "1......1..1....1",
      "11111..1..1.11.1",
      "1......1.......1",
      "1.111111.11111.1",
      "1......222.....1",
      "1.11111.111111.1",
      "1.......1......1",
      "1.11.1..1..11111",
      "1....1..1......1",
      "1...11.1111.1..1",
      "11..........1..1",
      "1111111111111111"
    ],
    start: [1.5, 1.5, .15],
    enemies: [[5.5, 1.5, "gunner"], [8.5, 1.5, "whipper"], [12.5, 1.5, "bruiser"], [1.5, 3.5, "raider"], [6.5, 3.5, "gunner"], [11.5, 3.5, "masker"], [14.5, 3.5, "whipper"], [5.5, 5.5, "sailor"], [9.5, 5.5, "gunner"], [13.5, 5.5, "bruiser"], [1.5, 7.5, "whipper"], [6.5, 7.5, "gunner"], [10.5, 7.5, "masker"], [14.5, 7.5, "raider"], [2.5, 9.5, "gunner"], [6.5, 9.5, "whipper"], [11.5, 9.5, "bruiser"], [14.5, 9.5, "gunner"], [1.5, 11.5, "sailor"], [4.5, 11.5, "masker"], [9.5, 11.5, "gunner"], [13.5, 11.5, "whipper"], [3.5, 13.5, "raider"], [6.5, 13.5, "gunner"], [10.5, 13.5, "bruiser"], [14.5, 13.5, "whipper"]],
    pickups: [["chest", 5.5, 1.5], ["gem", 12.5, 1.5], ["chest", 1.5, 7.5], ["gem", 14.5, 7.5], ["chest", 2.5, 13.5], ["gem", 10.5, 13.5], ["chest", 14.5, 13.5], ["crystal", 14.25, 13.5, true]],
    props: [["prop_serverrack", 12.5, 1.5, .58], ["prop_cabinet", 5.5, 5.5, .52], ["prop_monitor", 9.5, 5.5, .38], ["prop_boxes", 11.5, 9.5, .52], ["prop_copier", 4.5, 11.5, .55], ["prop_alarm", 14.5, 3.5, .38]],
    doors: [[6.5, 1.5], [13.5, 3.5], [3.5, 7.5], [12.5, 7.5], [1.5, 11.5], [9.5, 13.5]]
  }
];

let sprites = {};
let keys = new Set();
let state = null;
let last = 0;
let fpsTime = 0;
let fpsFrames = 0;
let fpsValue = 0;
let mouseTurn = 0;
let zBuffer = new Float32Array(W);
let objectDrawList = [];


// =====================
// PROCEDURAL GAME AUDIO
// =====================
let audioCtx = null;
let masterGain = null;
let ambienceGain = null;
let ambienceNodes = null;
let lastHurtSfxTime = 0;

function initAudio() {
  if (audioCtx) return;

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.42;
  masterGain.connect(audioCtx.destination);

  ambienceGain = audioCtx.createGain();
  ambienceGain.gain.value = 0.055;
  ambienceGain.connect(masterGain);
}

function unlockAudio() {
  initAudio();

  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
startMusic();
 // startAmbience();
}

function audioNow() {
  return audioCtx ? audioCtx.currentTime : 0;
}

function safeRamp(gainParam, time, value) {
  gainParam.cancelScheduledValues(time);
  gainParam.setValueAtTime(Math.max(0.0001, gainParam.value || 0.0001), time);
  gainParam.exponentialRampToValueAtTime(Math.max(0.0001, value), time + 0.01);
}

function makeOsc(type, freq, startTime, duration, volume = 0.5, destination = masterGain) {
  if (!audioCtx) return null;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), startTime + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.04);

  return osc;
}

function makeNoise(startTime, duration, volume = 0.5, filterFreq = 1200, filterType = "lowpass", destination = masterGain) {
  if (!audioCtx) return;

  const bufferSize = Math.max(1, Math.floor(audioCtx.sampleRate * duration));
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = audioCtx.createBufferSource();
  source.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, startTime);

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0001, volume), startTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  source.start(startTime);
  source.stop(startTime + duration + 0.04);
}

function pitchDrop(osc, from, to, startTime, duration) {
  if (!osc) return;
  osc.frequency.setValueAtTime(from, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), startTime + duration);
}

function playNote(freq, delay, duration, volume, type = "square") {
  if (!audioCtx) return;
  makeOsc(type, freq, audioNow() + delay, duration, volume);
}

const sfx = {
  pistol() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc = makeOsc("square", 220, t, 0.09, 0.42);
    pitchDrop(osc, 260, 70, t, 0.09);
    makeNoise(t, 0.075, 0.34, 1900);
    makeNoise(t + 0.012, 0.035, 0.18, 4600, "highpass");
  },

  shotgun() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc = makeOsc("sawtooth", 125, t, 0.18, 0.52);
    pitchDrop(osc, 175, 42, t, 0.18);
    makeNoise(t, 0.18, 0.78, 1050);
    makeNoise(t + 0.02, 0.12, 0.48, 2600);
    makeNoise(t + 0.08, 0.18, 0.18, 420, "lowpass");
  },

  fists() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc = makeOsc("triangle", 90, t, 0.07, 0.26);
    pitchDrop(osc, 125, 48, t, 0.07);
    makeNoise(t, 0.04, 0.27, 720);
  },

  axe() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc = makeOsc("sawtooth", 185, t, 0.12, 0.32);
    pitchDrop(osc, 250, 62, t, 0.12);
    makeNoise(t, 0.08, 0.38, 1500);
    makeNoise(t + 0.025, 0.04, 0.16, 3000, "highpass");
  },

  hit() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc = makeOsc("triangle", 130, t, 0.075, 0.22);
    pitchDrop(osc, 170, 66, t, 0.075);
    makeNoise(t, 0.055, 0.28, 850);
  },

  enemyDie() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc1 = makeOsc("sawtooth", 190, t, 0.48, 0.34);
    pitchDrop(osc1, 230, 38, t, 0.48);
    const osc2 = makeOsc("square", 92, t + 0.035, 0.36, 0.18);
    pitchDrop(osc2, 120, 30, t + 0.035, 0.36);
    makeNoise(t, 0.34, 0.34, 760);
  },

  pickup() {
    if (!audioCtx) return;
    const t = audioNow();
    makeOsc("square", 520, t, 0.07, 0.18);
    makeOsc("square", 780, t + 0.055, 0.09, 0.2);
  },

  hurt() {
    if (!audioCtx) return;
    const t = audioNow();
    if (t - lastHurtSfxTime < 0.08) return;
    lastHurtSfxTime = t;

    const osc = makeOsc("sawtooth", 112, t, 0.18, 0.32);
    pitchDrop(osc, 155, 45, t, 0.18);
    makeNoise(t, 0.13, 0.32, 680);
  },

  enemyShoot() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc = makeOsc("square", 185, t, 0.065, 0.24);
    pitchDrop(osc, 230, 82, t, 0.065);
    makeNoise(t, 0.055, 0.24, 2400);
    makeNoise(t + 0.01, 0.035, 0.12, 5200, "highpass");
  },

  noAmmo() {
    if (!audioCtx) return;
    const t = audioNow();
    makeOsc("square", 88, t, 0.075, 0.16);
    makeOsc("square", 68, t + 0.085, 0.095, 0.16);
  },

  level() {
    if (!audioCtx) return;
    playNote(220, 0, 0.11, 0.18);
    playNote(330, 0.105, 0.11, 0.2);
    playNote(440, 0.21, 0.16, 0.22);
  },

  win() {
    if (!audioCtx) return;
    playNote(330, 0, 0.13, 0.2, "triangle");
    playNote(440, 0.12, 0.13, 0.22, "triangle");
    playNote(660, 0.24, 0.32, 0.24, "triangle");
  },

  death() {
    if (!audioCtx) return;
    const t = audioNow();
    const osc = makeOsc("sawtooth", 160, t, 0.78, 0.4);
    pitchDrop(osc, 180, 24, t, 0.78);
    makeNoise(t, 0.55, 0.38, 620);
  },

  switchWeapon() {
    if (!audioCtx) return;
    const t = audioNow();
    makeOsc("square", 300, t, 0.035, 0.08);
    makeOsc("square", 210, t + 0.035, 0.045, 0.07);
  },

  reload() {
    if (!audioCtx) return;
    const t = audioNow();
    makeNoise(t, 0.055, 0.16, 1700, "highpass");
    makeOsc("square", 120, t + 0.05, 0.04, 0.08);
    makeNoise(t + 0.18, 0.06, 0.18, 900);
  }
};

function playSfx(name) {
  if (!audioCtx || !sfx[name]) return;
  sfx[name]();
}

function startAmbience() {
  if (!audioCtx || ambienceNodes) return;

  const low = audioCtx.createOscillator();
  const lowGain = audioCtx.createGain();
  low.type = "sawtooth";
  low.frequency.value = 37;
  lowGain.gain.value = 0.34;
  low.connect(lowGain);
  lowGain.connect(ambienceGain);
  low.start();

  const lfo = audioCtx.createOscillator();
  const lfoGain = audioCtx.createGain();
  lfo.frequency.value = 0.18;
  lfoGain.gain.value = 0.018;
  lfo.connect(lfoGain);
  lfoGain.connect(ambienceGain.gain);
  lfo.start();

  ambienceNodes = { low, lowGain, lfo, lfoGain };
}
let lastHud = {
  wave: "",
  score: "",
  fps: "",
  hp: "",
  crystal: ""
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rand = (min, max) => Math.random() * (max - min) + min;
const packRgb = (r, g, b, shade = 1) =>
  (255 << 24) | (((b * shade) & 255) << 16) | (((g * shade) & 255) << 8) | ((r * shade) & 255);
const currentMap = () => scaledMapFor(LEVELS[state?.levelIndex || 0]);
const currentTheme = () => LEVELS[state?.levelIndex || 0].theme;
const doorKey = (x, y) => `${x},${y}`;
const cell = (x, y, visual = false) => {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const door = state?.doorCells?.get(doorKey(cx, cy));
  if (door && (visual || door.anim < .96)) return "3";
  return currentMap()[cy]?.[cx] || "1";
};
const isWall = (x, y) => cell(x, y) !== ".";
const canStand = (x, y, r = .26) =>
  !isWall(x - r, y - r) &&
  !isWall(x + r, y - r) &&
  !isWall(x - r, y + r) &&
  !isWall(x + r, y + r);
const playerCanSee = (x, y, padding = .76) => {
  if (!state) return false;
  const angle = normAngle(Math.atan2(y - state.player.y, x - state.player.x) - state.player.a);
  return Math.abs(angle) < FOV * padding;
};

function scaledMapFor(level) {
  if (level.scaledMap) return level.scaledMap;
  if (LEVEL_SCALE === 1) {
    level.scaledMap = level.map;
    return level.scaledMap;
  }

  level.scaledMap = [];
  for (const row of level.map) {
    let wide = "";
    for (const tile of row) wide += tile.repeat(LEVEL_SCALE);
    for (let i = 0; i < LEVEL_SCALE; i++) level.scaledMap.push(wide);
  }
  return level.scaledMap;
}

function scaleCoord(value) {
  return LEVEL_SCALE === 1 ? value : value * LEVEL_SCALE;
}

function seededNoise(seed) {
  let value = seed | 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePlaneTexture(seed, draw) {
  const data = new Uint32Array(PLANE_TEX * PLANE_TEX);
  const random = seededNoise(seed);
  for (let y = 0; y < PLANE_TEX; y++) {
    for (let x = 0; x < PLANE_TEX; x++) {
      data[y * PLANE_TEX + x] = draw(x, y, random);
    }
  }
  return { width: PLANE_TEX, height: PLANE_TEX, data };
}

function createPlaneTextures() {
  const seam = (x, y, size = 16) => x % size < 2 || y % size < 2;
  const panel = (x, y, w = 32, h = 16) => x % w < 2 || y % h < 2;

  return {
    carpet: makePlaneTexture(11, (x, y, random) => {
      const n = random() * 28 - 14;
      const stripe = x % 18 < 2 ? 18 : 0;
      return packRgb(58 + n + stripe, 34 + n * .55, 38 + n * .45);
    }),
    tiles: makePlaneTexture(22, (x, y, random) => {
      const s = seam(x, y, 16);
      const n = random() * 24 - 12;
      const v = s ? 28 : 78 + n;
      return packRgb(v * .86, v * .9, v);
    }),
    wet: makePlaneTexture(33, (x, y, random) => {
      const s = seam(x, y, 16);
      const ripple = Math.sin(x * .35 + y * .12) * 10;
      const n = random() * 16 - 8;
      return packRgb(s ? 12 : 34 + n, s ? 22 : 52 + ripple + n, s ? 20 : 48 + ripple + n);
    }),
    cables: makePlaneTexture(44, (x, y, random) => {
      const n = random() * 18 - 9;
      let r = 28 + n, g = 30 + n, b = 36 + n;
      if (y % 19 < 3 || (x + y) % 31 < 3) { r = 82; g = 22; b = 18; }
      if ((x * 2 + y) % 37 < 2) { r = 26; g = 82; b = 72; }
      return packRgb(r, g, b);
    }),
    blood: makePlaneTexture(55, (x, y, random) => {
      const s = seam(x, y, 16);
      const pool = Math.sin(x * .22) + Math.cos(y * .31) > .75;
      const n = random() * 24 - 12;
      return packRgb(s ? 18 : pool ? 94 + n : 42 + n, s ? 10 : pool ? 10 : 18, s ? 8 : pool ? 8 : 14);
    }),
    concrete: makePlaneTexture(66, (x, y, random) => {
      const s = panel(x, y, 32, 16);
      const n = random() * 34 - 17;
      const v = s ? 24 : 64 + n;
      return packRgb(v, v * .96, v * .88);
    }),
    broken: makePlaneTexture(77, (x, y, random) => {
      const crack = (x * 3 + y * 5) % 47 < 2 || Math.abs((x % 32) - (y % 32)) < 2;
      const n = random() * 32 - 16;
      const v = crack ? 14 : 52 + n;
      return packRgb(v * .9, v * .86, v * .78);
    }),
    darkPanels: makePlaneTexture(88, (x, y, random) => {
      const s = panel(x, y, 32, 16);
      const n = random() * 16 - 8;
      return packRgb(s ? 8 : 30 + n, s ? 10 : 32 + n, s ? 12 : 38 + n);
    })
  };
}

planeTextures = createPlaneTextures();

function planeTextureFor(name) {
  if (!name) return planeTextures.concrete;
  if (name.includes("carpet")) return planeTextures.carpet;
  if (name.includes("tiles")) return planeTextures.tiles;
  if (name.includes("wet")) return planeTextures.wet;
  if (name.includes("cables")) return planeTextures.cables;
  if (name.includes("blood")) return planeTextures.blood;
  if (name.includes("broken")) return planeTextures.broken;
  if (name.includes("concrete")) return planeTextures.concrete;
  return planeTextures.darkPanels;
}

function resetGame() {
  unlockAudio();

  state = {
    over: false,
    win: false,
    score: 0,
    kills: 0,
    totalKills: 0,
    levelIndex: 0,
    hurt: 0,
    flash: 0,
    message: "",
    messageTimer: 0,
    shake: 0,
    kick: 0,
    player: {
      x: 1.5,
      y: 1.5,
      a: 0.05,
      hp: 100,
      ammo: 42,
      clips: { pistol: 7, shotgun: 2 },
      weapon: 1,
      reload: 0,
      reloading: null,
      bob: 0
    },
    enemies: [],
    pickups: [],
    props: [],
    doors: [],
    doorCells: new Map(),
    shots: [],
    enemyShots: [],
    impacts: [],
    corpses: []
  };
  loadLevel(0, true);
  overlay.classList.add("hidden");
  canvas.focus();
  canvas.requestPointerLock?.();
}

function loadLevel(index, fresh = false) {
  const data = LEVELS[index];
  const p = state.player;
  state.levelIndex = index;
  state.kills = 0;
  state.corpses = [];
  state.shots = [];
  state.enemyShots = [];
  state.impacts = [];
  state.doors = (data.doors || []).map(([x, y]) => door(x, y));
  state.doorCells = new Map();
  for (const d of state.doors) {
    for (const cell of d.cells) state.doorCells.set(doorKey(cell.x, cell.y), d);
  }
  state.enemies = data.enemies.map(([x, y, variant]) => enemy(scaleCoord(x), scaleCoord(y), variant));
  state.pickups = data.pickups.map(([type, x, y, exit]) => pickup(type, scaleCoord(x), scaleCoord(y), Boolean(exit)));
  state.props = (data.props || []).map(([type, x, y, scale]) => prop(type, scaleCoord(x), scaleCoord(y), scale));
  p.x = scaleCoord(data.start[0]);
  p.y = scaleCoord(data.start[1]);
  p.a = data.start[2];
  p.reload = 0;
  p.reloading = null;
  p.hp = fresh ? 100 : clamp(p.hp + 25, 0, 100);
  p.ammo += fresh ? 0 : 16;
  state.message = data.name;
  state.messageTimer = 2.6;
}

function enemy(x, y, variant = "brute") {
  const presets = {
    brute: { prefix: "enemy", hp: 64, speed: .56, damage: 11, score: 100, scale: .46, heightRatio: 1.35, float: 0, contact: .50 },
    head: { prefix: "head", hp: 38, speed: .82, damage: 8, score: 130, scale: .34, heightRatio: 1.05, float: .38, contact: .34 },
    portrait: { prefix: "portrait", hp: 76, speed: .51, damage: 13, score: 150, scale: .44, heightRatio: 1.42, float: 0, contact: .52 },
    sailor: { prefix: "sailor", hp: 98, speed: .44, damage: 17, score: 210, scale: .50, heightRatio: 1.36, float: 0, contact: .58 },
    raider: { prefix: "raider", hp: 52, speed: .68, damage: 9, score: 160, scale: .38, heightRatio: 1.12, float: .30, contact: .42, shootRange: 7.2, preferredRange: 4.0, shootCooldown: 1.45, bulletDamage: 6, spread: .20 },
    masker: { prefix: "masker", hp: 82, speed: .52, damage: 13, score: 180, scale: .47, heightRatio: 1.36, float: 0, contact: .54, shootRange: 7.6, preferredRange: 4.8, shootCooldown: 1.25, bulletDamage: 9, spread: .16 },
    bruiser: { prefix: "bruiser", hp: 104, speed: .46, damage: 12, score: 230, scale: .49, heightRatio: 1.37, float: 0, contact: .58, shootRange: 6.4, preferredRange: 3.5, shootCooldown: 1.65, bulletDamage: 10, spread: .24, projectile: "bag" },
    whipper: { prefix: "whipper", hp: 88, speed: .64, damage: 15, score: 220, scale: .50, heightRatio: 1.34, float: 0, contact: .54, attackRange: 1.55 },
    gunner: { prefix: "gunner", hp: 68, speed: .58, damage: 9, score: 190, scale: .47, heightRatio: 1.30, float: 0, contact: .52, shootRange: 8.4, preferredRange: 5.4, shootCooldown: 1.05, bulletDamage: 8, spread: .12 }
  };
  const stats = presets[variant] || presets.brute;
  return {
    type: variant,
    x,
    y,
    ...stats,
    cool: 0,
    shotCool: rand(.25, 1.2),
    hit: 0,
    anim: rand(0, 1),
    face: rand(-Math.PI, Math.PI),
    death: 0,
    dead: false
  };
}

function pickup(type, x, y, exit = false) {
  return { type, x, y, exit, taken: false, scale: type === "crystal" ? .45 : .28 };
}

function prop(type, x, y, scale = .45) {
  return { type, x, y, scale, decorative: true };
}

function door(x, y) {
  const baseX = Math.floor(x) * LEVEL_SCALE;
  const baseY = Math.floor(y) * LEVEL_SCALE;
  const cells = [];
  for (let yy = 0; yy < LEVEL_SCALE; yy++) {
    for (let xx = 0; xx < LEVEL_SCALE; xx++) cells.push({ x: baseX + xx, y: baseY + yy });
  }
  return {
    x: scaleCoord(x),
    y: scaleCoord(y),
    cells,
    open: false,
    anim: 0
  };
}

function updateDoors(dt) {
  for (const d of state.doors) {
    const playerNear = Math.hypot(d.x - state.player.x, d.y - state.player.y) < 1.35;
    const occupied = state.enemies.some(e => !e.dead && Math.hypot(d.x - e.x, d.y - e.y) < 1.15);
    d.open = playerNear || occupied;
    d.anim = clamp(d.anim + (d.open ? dt * 6 : -dt * 5), 0, 1);
  }
}

function movePlayer(dt) {
  const p = state.player;
  let forward = 0;
  let side = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) forward += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) forward -= 1;
  if (keys.has("KeyA")) side -= 1;
  if (keys.has("KeyD")) side += 1;
  if (keys.has("ArrowLeft")) p.a -= 2.35 * dt;
  if (keys.has("ArrowRight")) p.a += 2.35 * dt;
  p.a += mouseTurn * .0025;
  mouseTurn = 0;

  const speed = (keys.has("ShiftLeft") ? 2.35 : 1.55) * dt;
  const nx = Math.cos(p.a) * forward * speed + Math.cos(p.a + Math.PI / 2) * side * speed;
  const ny = Math.sin(p.a) * forward * speed + Math.sin(p.a + Math.PI / 2) * side * speed;
  tryMove(p.x + nx, p.y);
  tryMove(p.x, p.y + ny);
  p.bob += (Math.abs(forward) + Math.abs(side)) * dt * 10;
}

function tryMove(x, y) {
  const p = state.player;
  if (canStand(x, p.y)) p.x = x;
  if (canStand(p.x, y)) p.y = y;
}

function weaponClip(weapon) {
  return weapon.clipSize ? state.player.clips?.[weapon.id] || 0 : 0;
}

function weaponHudText(weapon = weapons[state.player.weapon]) {
  if (!weapon.clipSize) return `${weapon.label} ${state.player.ammo}`;
  return `${weapon.label} ${weaponClip(weapon)}/${state.player.ammo}`;
}

function startWeaponReload(weapon) {
  const p = state.player;
  if (!weapon.clipSize || p.reloading || weaponClip(weapon) >= weapon.clipSize) return false;
  if (p.ammo <= 0) {
    state.message = "NO AMMO. USE FISTS OR AXE";
    state.messageTimer = 1.2;
    playSfx("noAmmo");
    return false;
  }

  p.reloading = weapon.id;
  p.reload = weapon.reloadTime;
  state.message = `RELOADING ${weapon.label}`;
  state.messageTimer = Math.max(state.messageTimer, .75);
  playSfx("reload");
  return true;
}

function finishWeaponReload() {
  const p = state.player;
  const weapon = weapons.find(item => item.id === p.reloading);
  if (!weapon) {
    p.reloading = null;
    return;
  }

  const missing = weapon.clipSize - weaponClip(weapon);
  const loaded = Math.min(missing, p.ammo);
  p.clips[weapon.id] += loaded;
  p.ammo -= loaded;
  p.reloading = null;
  state.message = weaponHudText(weapon);
  state.messageTimer = .65;
}

function updateWeaponTimers(dt) {
  const p = state.player;
  if (p.reload <= 0) return;
  p.reload = Math.max(0, p.reload - dt);
  if (p.reload <= 0 && p.reloading) finishWeaponReload();
}

function switchWeapon(index) {
  const p = state.player;
  p.reloading = null;
  p.reload = 0;
  p.weapon = index;
  state.message = weaponHudText();
  state.messageTimer = .85;
  playSfx("switchWeapon");
}

function shoot() {
  const p = state.player;
  const weapon = weapons[p.weapon];
  if (!state || state.over || p.reload > 0) return;
  if (weapon.clipSize) {
    if (weaponClip(weapon) <= 0) {
      startWeaponReload(weapon);
      return;
    }
    p.clips[weapon.id] -= 1;
  } else if (weapon.ammo && p.ammo < weapon.ammo) {
    if (!startWeaponReload(weapon)) {
      state.message = "NO AMMO. USE FISTS OR AXE";
      state.messageTimer = 1.2;
      playSfx("noAmmo");
    }
    return;
  }
  p.reload = weapon.reload;
  if (!weapon.clipSize) p.ammo -= weapon.ammo;
  state.flash = weapon.flash ? .08 : 0;
  state.shake = Math.max(state.shake, weapon.id === "shotgun" ? .18 : weapon.id === "pistol" ? .08 : .05);
  state.kick = Math.max(state.kick, weapon.id === "shotgun" ? .22 : weapon.id === "pistol" ? .12 : .08);
  state.shots.push({ life: .12 });
  playSfx(weapon.id);

  let best = null;
  for (const e of state.enemies) {
    if (e.dead || e.death > 0) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const dist = Math.hypot(dx, dy);
    const angle = normAngle(Math.atan2(dy, dx) - p.a);
    const size = weapon.cone + e.scale * .08;
    if (dist <= weapon.range && Math.abs(angle) < size && hasLine(p.x, p.y, e.x, e.y) && (!best || dist < best.dist)) {
      best = { e, dist };
    }
  }
  if (best) {
    const falloff = weapon.id === "shotgun" ? clamp(1.25 - best.dist / weapon.range, .45, 1) : 1;
    const damage = Math.floor(weapon.damage * falloff);
    best.e.hp -= damage;
    best.e.hit = .16;
    addImpact(
      best.e.x + rand(-.07, .07),
      best.e.y + rand(-.07, .07),
      weapon.id === "shotgun" ? "blast" : weapon.id === "axe" ? "slash" : "hit",
      rand(.38, .54)
    );
    playSfx("hit");
    state.score += weapon.id === "fists" || weapon.id === "axe" ? 2 : 5;
    if (best.e.hp <= 0) {
      playSfx("enemyDie");
      best.e.death = .55;
      state.kills++;
      state.totalKills++;
      state.score += best.e.score;
      if (Math.random() < .45) state.pickups.push(pickup(Math.random() < .65 ? "gem" : "chest", best.e.x, best.e.y));
    }
  } else if (weapon.flash) {
    const wall = raycast(p.a);
    if (wall.dist <= weapon.range) addImpact(wall.hitX, wall.hitY, "wall", .52);
  }

  if (weapon.clipSize && weaponClip(weapon) <= 0 && p.ammo > 0) startWeaponReload(weapon);
}

function hasLine(x1, y1, x2, y2) {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 14);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isWall(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
  }
  return true;
}

function addImpact(x, y, type = "hit", height = .55) {
  state.impacts.push({
    x,
    y,
    type,
    height,
    life: type === "slash" ? .18 : .24,
    duration: type === "slash" ? .18 : .24,
    seed: Math.random() * Math.PI * 2
  });
}

function enemyShoot(e, dist) {
  const p = state.player;
  const isBag = e.projectile === "bag";
  const angle = Math.atan2(p.y - e.y, p.x - e.x);
  const miss = rand(-e.spread, e.spread) * dist;
  const missX = Math.cos(angle + Math.PI / 2) * miss;
  const missY = Math.sin(angle + Math.PI / 2) * miss;
  const hitChance = clamp(1 - dist / e.shootRange * (isBag ? .50 : .42), isBag ? .42 : .48, isBag ? .68 : .74);
  const hit = Math.random() < hitChance;
  const duration = isBag ? .54 : .34;

  state.enemyShots.push({
    x1: e.x,
    y1: e.y,
    x2: p.x + (hit ? 0 : missX),
    y2: p.y + (hit ? 0 : missY),
    life: duration,
    duration,
    type: isBag ? "bag" : "tracer",
    damage: e.bulletDamage,
    hit,
    damaged: false
  });

  e.cool = isBag ? .74 : .68;
  e.shotCool = e.shootCooldown + rand(-.12, .28);
  e.anim = 100;
  playSfx("enemyShoot");
}

function applyEnemyShotDamage(shot) {
  const p = state.player;
  const closeEnough = Math.hypot(shot.x2 - p.x, shot.y2 - p.y) < (shot.type === "bag" ? .72 : .56);
  if (!shot.hit || !closeEnough || !hasLine(shot.x2, shot.y2, p.x, p.y)) {
    addImpact(shot.x2, shot.y2, "wall", .52);
    return;
  }

  p.hp -= shot.damage;
  state.hurt = .22;
  state.shake = Math.max(state.shake, shot.type === "bag" ? .16 : .10);
  playSfx("hurt");
  if (p.hp <= 0) finish(false);
}

function update(dt) {
  if (!state || state.over) return;
  const p = state.player;
  updateDoors(dt);
  movePlayer(dt);
  updateWeaponTimers(dt);
  state.hurt = Math.max(0, state.hurt - dt);
  state.flash = Math.max(0, state.flash - dt);
  state.shake = Math.max(0, state.shake - dt);
  state.kick = Math.max(0, state.kick - dt * 1.8);
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  state.shots.forEach(s => s.life -= dt);
  state.shots = state.shots.filter(s => s.life > 0);
  for (const shot of state.enemyShots) {
    shot.life -= dt;
    if (!shot.damaged && shot.life <= 0) {
      shot.damaged = true;
      applyEnemyShotDamage(shot);
    }
  }
  state.enemyShots = state.enemyShots.filter(s => s.life > -.08);
  state.impacts.forEach(i => i.life -= dt);
  state.impacts = state.impacts.filter(i => i.life > 0);

  for (const item of state.pickups) {
    if (item.taken) continue;
    const d = Math.hypot(item.x - p.x, item.y - p.y);
    if (d < .55) {
      item.taken = true;
      playSfx("pickup");
      if (item.exit) return completeLevel();
      if (item.type === "chest") {
        p.ammo += 18;
        p.hp = clamp(p.hp + 18, 0, 100);
        state.message = "Пакетик Снюса: AMMO + HEALTH";
      } else {
        p.ammo += 6;
        state.score += 60;
        state.message = "AMMO";
      }
      state.messageTimer = 1.8;
    }
  }

  for (const e of state.enemies) {
    if (e.dead) continue;
    e.anim += dt;
    if (e.death > 0) {
      e.death -= dt;
      if (e.death <= 0) {
        e.dead = true;
        state.corpses.push({
          x: e.x,
          y: e.y,
          type: `${e.prefix}_corpse_0`,
          scale: e.scale * .92,
          heightRatio: e.type === "head" ? .58 : .62
        });
      }
      continue;
    }
    e.cool = Math.max(0, e.cool - dt);
    e.shotCool = Math.max(0, e.shotCool - dt);
    e.hit = Math.max(0, e.hit - dt);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy);
    const reach = e.attackRange || e.contact + .38;
    const aggroRange = e.shootRange ? e.shootRange + 2.2 : 9.5;
    const awake = d < aggroRange || e.hit > 0 || e.cool > 0;
    const visible = awake && hasLine(e.x, e.y, p.x, p.y);
    const shooting = e.shootRange && d < e.shootRange && visible && playerCanSee(e.x, e.y);

    if (shooting) {
      e.face = Math.atan2(dy, dx);
      if (e.shotCool <= 0 && d > e.contact) enemyShoot(e, d);
    }

    if ((d < 7.5 || shooting) && visible && d > .001) {
      e.face = Math.atan2(dy, dx);
      if (e.shootRange && d < e.preferredRange) {
        const step = e.speed * dt * .52;
        const nx = e.x - dx / d * step;
        const ny = e.y - dy / d * step;
        if (canStand(nx, e.y, .14)) e.x = nx;
        if (canStand(e.x, ny, .14)) e.y = ny;
      } else if ((!e.shootRange && d > reach * .96) || (e.shootRange && d > Math.max(e.preferredRange * 1.08, reach * .96))) {
        const step = e.speed * dt;
        const nx = e.x + dx / d * step;
        const ny = e.y + dy / d * step;
        if (canStand(nx, e.y, .14)) e.x = nx;
        if (canStand(e.x, ny, .14)) e.y = ny;
      }
    }
    if (d < reach && e.cool <= 0 && visible) {
      p.hp -= e.damage;
      state.hurt = .22;
      e.cool = .75;
      e.anim = 100;
      playSfx("hurt");
      if (p.hp <= 0) finish(false);
    }
  }

  if (state.enemies.every(e => e.dead) && state.messageTimer <= 0) {
    state.message = "ALL CLEAR. TAKE THE EXIT CRYSTAL";
    state.messageTimer = 2;
  }
}
let music = null;
let musicVolume = 0.28;

function startMusic() {
  if (music) {
    music.play().catch(() => {});
    return;
  }

  music = new Audio("assets/audio/doomgate-circuit.mp3");
  music.loop = true;
  music.volume = musicVolume;

  music.play().catch(error => {
    console.warn("Music play blocked:", error);
  });
}
function completeLevel() {
  playSfx("level");
  state.score += 250 + state.levelIndex * 150;
  if (state.levelIndex >= LEVELS.length - 1) {
    finish(true);
    return;
  }
  loadLevel(state.levelIndex + 1);
}

function finish(win) {
  playSfx(win ? "win" : "death");
  state.over = true;
  state.win = win;
  document.exitPointerLock?.();
  const best = Math.max(Number(localStorage.getItem("doomKeepBest") || 0), state.score);
  localStorage.setItem("doomKeepBest", best);
  overlay.querySelector("h1").textContent = win ? "EXIT FOUND" : "YOU DIED";
  overlay.querySelector("p").textContent = `Score ${state.score}. Best ${best}. Click play to rip through the dungeon again.`;
  startButton.textContent = "PLAY AGAIN";
  overlay.classList.remove("hidden");
}

function raycast(angle) {
  const p = state.player;
  const rayDirX = Math.cos(angle);
  const rayDirY = Math.sin(angle);
  let mapX = Math.floor(p.x);
  let mapY = Math.floor(p.y);
  const deltaDistX = Math.abs(1 / (rayDirX || .000001));
  const deltaDistY = Math.abs(1 / (rayDirY || .000001));
  const stepX = rayDirX < 0 ? -1 : 1;
  const stepY = rayDirY < 0 ? -1 : 1;
  let sideDistX = rayDirX < 0 ? (p.x - mapX) * deltaDistX : (mapX + 1 - p.x) * deltaDistX;
  let sideDistY = rayDirY < 0 ? (p.y - mapY) * deltaDistY : (mapY + 1 - p.y) * deltaDistY;
  let side = 0;
  let dist = MAX_DEPTH;
  let wall = "1";
  let doorHit = null;

  while (dist >= MAX_DEPTH) {
    if (sideDistX < sideDistY) {
      sideDistX += deltaDistX;
      mapX += stepX;
      side = 0;
    } else {
      sideDistY += deltaDistY;
      mapY += stepY;
      side = 1;
    }
    wall = cell(mapX, mapY, false);
    if (wall !== ".") {
      doorHit = wall === "3" ? state?.doorCells?.get(doorKey(mapX, mapY)) || null : null;
      dist = side === 0
        ? (mapX - p.x + (1 - stepX) / 2) / rayDirX
        : (mapY - p.y + (1 - stepY) / 2) / rayDirY;
    }
  }
  const hitX = p.x + rayDirX * dist;
  const hitY = p.y + rayDirY * dist;
  const fx = hitX - Math.floor(hitX);
  const fy = hitY - Math.floor(hitY);
  const tex = side === 0 ? fy : fx;
  return { dist, tex: clamp(tex, 0, .99), wall, hitX, hitY, door: doorHit };
}

function draw() {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (state?.shake > 0) {
    const amount = state.shake * 24;
    ctx.translate(Math.sin(frameCounter * 1.7) * amount, Math.cos(frameCounter * 1.13) * amount);
  }
  drawSkyFloor();
  if (state) {
    drawWalls();
    drawObjects();
    drawEnemyShots();
    drawImpacts();
    drawWeapon();
    drawMinimap();
    drawVignette();
    updateHud();
  }
  ctx.restore();
}

function drawSkyFloor() {
  const theme = currentTheme();
  const key = theme.ceiling.join("|");

  if (!skyGradientCache || skyCacheKey !== key) {
    skyCacheKey = key;
    skyGradientCache = ctx.createLinearGradient(0, 0, 0, H / 2);
    skyGradientCache.addColorStop(0, theme.ceiling[0]);
    skyGradientCache.addColorStop(1, theme.ceiling[1]);
  }

  ctx.fillStyle = skyGradientCache;
  ctx.fillRect(0, 0, W, H / 2);
  if (state && drawPixelPlanes(theme)) return;
  drawFloorFallback(theme);
}

function drawFloorFallback(theme) {
  ctx.fillStyle = theme.floorTint;
  ctx.fillRect(0, H / 2, W, H / 2);

  for (let y = H / 2; y < H; y += 8) {
    const t = (y - H / 2) / (H / 2);
    ctx.fillStyle = `rgba(255,255,255,${0.026 * (1 - t)})`;
    ctx.fillRect(0, y, W, 1);
  }

  if (!floorShadeGradientCache) {
    floorShadeGradientCache = ctx.createLinearGradient(0, H / 2, 0, H);
    floorShadeGradientCache.addColorStop(0, "rgba(0,0,0,0)");
    floorShadeGradientCache.addColorStop(.58, "rgba(0,0,0,.08)");
    floorShadeGradientCache.addColorStop(1, "rgba(0,0,0,.32)");
  }

  ctx.fillStyle = floorShadeGradientCache;
  ctx.fillRect(0, H / 2, W, H / 2);
}

function drawPixelPlanes(theme) {
  const floorTex = planeTextureFor(theme.floor);
  const ceilingTex = planeTextureFor(theme.ceilingTex || "darkPanels");
  if (!floorTex || !ceilingTex) return false;

  const p = state.player;
  const rayLeftX = Math.cos(p.a - FOV / 2);
  const rayLeftY = Math.sin(p.a - FOV / 2);
  const rayRightX = Math.cos(p.a + FOV / 2);
  const rayRightY = Math.sin(p.a + FOV / 2);
  const horizon = PLANE_H / 2;

  for (let y = 0; y < PLANE_H; y++) {
    const floorSide = y > horizon;
    const rowOffset = floorSide ? y - horizon : horizon - y;
    const base = y * PLANE_W;

    if (rowOffset <= 0) {
      for (let x = 0; x < PLANE_W; x++) planePixels[base + x] = 0xff11100e;
      continue;
    }

    const distance = (PLANE_H * .52) / rowOffset;
    const stepX = distance * (rayRightX - rayLeftX) / PLANE_W;
    const stepY = distance * (rayRightY - rayLeftY) / PLANE_W;
    let worldX = p.x + distance * rayLeftX;
    let worldY = p.y + distance * rayLeftY;
    const tex = floorSide ? floorTex : ceilingTex;
    const shade = floorSide
      ? clamp(1.08 / (1 + distance * .18), .16, .9)
      : clamp(.72 / (1 + distance * .22), .08, .46);

    for (let x = 0; x < PLANE_W; x++) {
      const tx = Math.floor(((worldX % 1 + 1) % 1) * tex.width);
      const ty = Math.floor(((worldY % 1 + 1) % 1) * tex.height);
      const color = tex.data[ty * tex.width + tx];
      const r = (color & 255) * shade;
      const g = ((color >>> 8) & 255) * shade;
      const b = ((color >>> 16) & 255) * shade;
      planePixels[base + x] = (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
      worldX += stepX;
      worldY += stepY;
    }
  }

  planeCtx.putImageData(planeImage, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(planeCanvas, 0, 0, PLANE_W, PLANE_H, 0, 0, W, H);
  return true;
}

function createDoorTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;

  const metal = g.createLinearGradient(0, 0, 0, 256);
  metal.addColorStop(0, "#4c443a");
  metal.addColorStop(.45, "#1f211f");
  metal.addColorStop(1, "#12110f");
  g.fillStyle = metal;
  g.fillRect(0, 0, 256, 256);

  g.fillStyle = "#161514";
  g.fillRect(57, 8, 142, 240);
  g.fillStyle = "#2f302c";
  g.fillRect(64, 14, 128, 226);
  g.fillStyle = "#141414";
  g.fillRect(126, 18, 4, 218);
  g.fillStyle = "rgba(220,220,190,.18)";
  g.fillRect(76, 18, 3, 210);
  g.fillRect(178, 18, 2, 210);

  for (const x of [7, 202]) {
    g.fillStyle = "#3a3027";
    g.fillRect(x, 0, 47, 256);
    g.fillStyle = "#271f18";
    g.fillRect(x + 4, 12, 39, 72);
    g.fillRect(x + 4, 102, 39, 48);
    g.fillRect(x + 4, 166, 39, 62);
    g.strokeStyle = "#817463";
    g.lineWidth = 2;
    g.strokeRect(x + 3, 10, 41, 76);
    g.strokeRect(x + 3, 100, 41, 52);
    g.strokeRect(x + 3, 164, 41, 66);
  }

  g.strokeStyle = "#0b0a09";
  g.lineWidth = 5;
  g.strokeRect(5, 3, 246, 250);
  g.strokeStyle = "#6c6254";
  g.lineWidth = 2;
  g.strokeRect(8, 6, 240, 244);
  g.fillStyle = "#050505";
  g.fillRect(0, 86, 58, 7);
  g.fillRect(198, 86, 58, 7);
  g.fillRect(0, 153, 58, 8);
  g.fillRect(198, 153, 58, 8);

  for (const x of [14, 207]) {
    g.fillStyle = "#140f0b";
    g.fillRect(x, 220, 34, 24);
    g.strokeStyle = "#66513a";
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(x + 3 + i * 5, 222);
      g.lineTo(x + 1 + i * 5, 242);
      g.stroke();
    }
  }

  const random = seededNoise(31337);
  for (let i = 0; i < 1100; i++) {
    const x = Math.floor(random() * 256);
    const y = Math.floor(random() * 256);
    const rust = random() > .72;
    g.fillStyle = rust ? "rgba(138,76,35,.34)" : "rgba(235,230,205,.16)";
    g.fillRect(x, y, random() > .8 ? 2 : 1, random() > .7 ? 3 : 1);
  }

  g.fillStyle = "rgba(255,255,230,.18)";
  g.fillRect(112, 24, 28, 5);
  g.fillStyle = "rgba(0,0,0,.42)";
  g.fillRect(12, 248, 232, 8);
  return c;
}

function createOpenDoorTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;

  const back = g.createLinearGradient(0, 0, 0, 256);
  back.addColorStop(0, "#080909");
  back.addColorStop(.55, "#020202");
  back.addColorStop(1, "#11100d");
  g.fillStyle = back;
  g.fillRect(0, 0, 256, 256);

  g.fillStyle = "#050505";
  g.fillRect(54, 6, 148, 242);
  g.fillStyle = "rgba(120,95,62,.18)";
  g.fillRect(76, 0, 10, 256);
  g.fillRect(170, 0, 7, 256);
  g.fillStyle = "rgba(255,170,70,.10)";
  g.fillRect(88, 44, 82, 3);
  g.fillRect(84, 178, 88, 2);

  for (const x of [7, 202]) {
    g.fillStyle = "#342b23";
    g.fillRect(x, 0, 47, 256);
    g.fillStyle = "#211a15";
    g.fillRect(x + 4, 12, 39, 72);
    g.fillRect(x + 4, 102, 39, 48);
    g.fillRect(x + 4, 166, 39, 62);
    g.strokeStyle = "#746858";
    g.lineWidth = 2;
    g.strokeRect(x + 3, 10, 41, 76);
    g.strokeRect(x + 3, 100, 41, 52);
    g.strokeRect(x + 3, 164, 41, 66);
  }

  g.fillStyle = "#191716";
  g.fillRect(56, 0, 16, 256);
  g.fillRect(184, 0, 16, 256);
  g.fillStyle = "#5f5548";
  g.fillRect(58, 0, 4, 256);
  g.fillRect(194, 0, 3, 256);
  g.strokeStyle = "#0b0a09";
  g.lineWidth = 5;
  g.strokeRect(5, 3, 246, 250);
  g.strokeStyle = "#6c6254";
  g.lineWidth = 2;
  g.strokeRect(8, 6, 240, 244);

  g.fillStyle = "rgba(0,0,0,.46)";
  g.fillRect(12, 248, 232, 8);
  return c;
}

function drawWalls() {
  const theme = currentTheme();
  const wallTex = sprites[theme.wall];
  const accentTex = sprites[theme.accent];
  const closedDoorTex = sprites.office_wall_elevator || doorTexture || accentTex;

  for (let x = 0; x < W; x += WALL_STRIP) {
    const angle = state.player.a - FOV / 2 + (x / W) * FOV;
    const hit = raycast(angle);
    const corrected = hit.dist * Math.cos(angle - state.player.a);

    for (let i = 0; i < WALL_STRIP && x + i < W; i++) {
      zBuffer[x + i] = corrected;
    }

    const wallH = Math.min(H * 1.55, H / Math.max(.1, corrected));
    const y = H / 2 - wallH / 2;
    const opening = hit.wall === "3" && (hit.door?.anim || 0) > .46;
    const tex = hit.wall === "3" ? (opening ? openDoorTexture || closedDoorTex : closedDoorTex) : hit.wall === "2" ? accentTex : wallTex;
    const sx = Math.floor(hit.tex * tex.width);

    ctx.globalAlpha = 1;
    ctx.drawImage(tex, sx, 0, 1, tex.height, x, y, WALL_STRIP, wallH);

    const shade = clamp(corrected / MAX_DEPTH, 0, .78);
    ctx.fillStyle = `rgba(0,0,0,${shade})`;
    ctx.fillRect(x, y, WALL_STRIP, wallH);
    if (hit.wall === "3" && !opening && hit.tex > .48 && hit.tex < .52) {
      ctx.fillStyle = "rgba(255,72,28,.28)";
      ctx.fillRect(x, y, WALL_STRIP, wallH);
    }
  }
}

function drawObjects() {
  objectDrawList.length = 0;
  for (const item of state.pickups) {
    if (!item.taken) {
      item.kind = "pickup";
      objectDrawList.push(item);
    }
  }
  for (const prop of state.props) {
    prop.kind = "prop";
    objectDrawList.push(prop);
  }
  for (const corpse of state.corpses) {
    corpse.kind = "corpse";
    objectDrawList.push(corpse);
  }
  for (const enemy of state.enemies) {
    if (!enemy.dead) {
      enemy.kind = "enemy";
      objectDrawList.push(enemy);
    }
  }
  objectDrawList.sort((a, b) => distanceSqTo(b) - distanceSqTo(a));
  for (const obj of objectDrawList) drawBillboard(obj);
}

function drawBillboard(obj) {
  const p = state.player;
  const dx = obj.x - p.x;
  const dy = obj.y - p.y;
  const dist = Math.hypot(dx, dy);
  const angle = normAngle(Math.atan2(dy, dx) - p.a);
  if (Math.abs(angle) > FOV * .72) return;
  const screenX = W / 2 + Math.tan(angle) * (W / 2) / Math.tan(FOV / 2);
  const depthSize = H / Math.max(.2, dist);
  const size = depthSize * obj.scale;
  const spriteName = obj.kind === "enemy" ? enemyFrame(obj) : obj.type;
  const sprite = sprites[spriteName];
  const aspect = sprite ? sprite.width / sprite.height : 1;
  const w = obj.kind === "corpse" ? size * 1.35 : obj.kind === "prop" ? size * aspect : size;
  const h = obj.kind === "prop" ? size : size * (obj.kind === "pickup" ? 1.05 : obj.heightRatio || 1.35);
  const x = screenX - w / 2;
  const floorY = H / 2 + depthSize * .5;
  const bob = obj.kind === "enemy" && obj.death <= 0 ? Math.sin(obj.anim * 8 + obj.x) * 2 : 0;
  const y = floorY - h + bob - depthSize * (obj.float || 0);
  if (x + w < 0 || x > W) return;
  const center = clamp(Math.floor(screenX), 0, W - 1);
  if (dist > zBuffer[center] + .2) return;
  if (obj.kind === "enemy" || obj.kind === "corpse" || obj.kind === "prop") drawShadow(screenX, floorY, w, dist);
  ctx.globalAlpha = obj.hit ? .62 : 1;
  drawSprite(spriteName, x, y, w, h);
  ctx.globalAlpha = 1;
}

function drawShadow(x, y, width, dist) {
  ctx.save();
  ctx.globalAlpha = clamp(.48 - dist * .035, .14, .42);
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(x, y - 2, width * .36, Math.max(4, width * .055), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function enemyFrame(enemy) {
  if (enemy.death > 0) return `${enemy.prefix}_death_0`;
  if (enemy.hit > 0) return `${enemy.prefix}_hit_0`;
  if (enemy.cool > .48) return `${enemy.prefix}_attack_0`;
  const view = normAngle(Math.atan2(state.player.y - enemy.y, state.player.x - enemy.x) - enemy.face);
  const sideFrame = enemy.anim % .45 < .225 ? `${enemy.prefix}_side_0` : `${enemy.prefix}_side_1`;
  const backFrame = enemy.anim % .45 < .225 ? `${enemy.prefix}_back_0` : `${enemy.prefix}_back_1`;
  if (Math.abs(view) > 2.35 && sprites[`${enemy.prefix}_back_0`]) return backFrame;
  if (Math.abs(view) > 1.05 && sprites[`${enemy.prefix}_side_0`]) return sideFrame;
  return `${enemy.prefix}_walk_${Math.floor(enemy.anim * 6) % 4}`;
}

function drawWeapon() {
  const p = state.player;
  const weapon = weapons[p.weapon];
  const bob = Math.sin(p.bob) * 8;
  const firingFrame = !p.reloading && p.reload > weapon.reload * .55;
  const frame = firingFrame ? 1 : 0;
  const kick = state.kick / (weapon.id === "shotgun" ? .22 : weapon.id === "pistol" ? .12 : .08);
  const recoil = (frame ? 10 : 0) + kick * (weapon.id === "shotgun" ? 26 : weapon.id === "pistol" ? 15 : 10);
  const sprite = sprites[`weapon_${weapon.id}_${frame}`];
  const scale = weapon.drawScale;
  const impactScale = 1 + kick * (weapon.id === "shotgun" ? .035 : .02);
  const w = sprite.width * scale * impactScale;
  const h = sprite.height * scale * impactScale;
  const x = W / 2 - w / 2 + Math.sin(frameCounter * 2.4) * kick * 4;
  const y = H - h + bob + recoil + weapon.yOffset;
  drawSprite(`weapon_${weapon.id}_${frame}`, x, y, w, h);
  if (state.flash > 0 && weapon.flash) drawMuzzleFlash(weapon.id, kick);
  ctx.strokeStyle = "rgba(255,255,255,.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 10, H / 2);
  ctx.lineTo(W / 2 + 10, H / 2);
  ctx.moveTo(W / 2, H / 2 - 10);
  ctx.lineTo(W / 2, H / 2 + 10);
  ctx.stroke();
}

function drawMuzzleFlash(weaponId, kick) {
  const alpha = clamp(state.flash / .08, 0, 1);
  const x = W / 2 + (weaponId === "shotgun" ? 2 : 10);
  const y = H - (weaponId === "shotgun" ? 154 : 132) + kick * 12;
  const size = weaponId === "shotgun" ? 54 : 34;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(frameCounter * .31);
  ctx.fillStyle = "rgba(255,242,170,.95)";
  ctx.strokeStyle = "rgba(255,94,28,.82)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const r = size * (i % 2 ? .34 : 1);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r * .62;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawSprite(name, x, y, w, h) {
  const sprite = sprites[name];
  if (!sprite) return;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, x, y, w, h);
}

function projectWorldPoint(x, y, height = .55) {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  const dist = Math.hypot(dx, dy);
  const angle = normAngle(Math.atan2(dy, dx) - p.a);
  if (Math.abs(angle) > FOV * .78) return null;
  const screenX = W / 2 + Math.tan(angle) * (W / 2) / Math.tan(FOV / 2);
  const depthSize = H / Math.max(.2, dist);
  const floorY = H / 2 + depthSize * .5;
  return { x: screenX, y: floorY - depthSize * height, dist };
}

function drawEnemyShots() {
  for (const shot of state.enemyShots) {
    const alpha = clamp(shot.life / shot.duration, 0, 1);
    if (shot.type === "bag") {
      const t = 1 - alpha;
      const x = shot.x1 + (shot.x2 - shot.x1) * t;
      const y = shot.y1 + (shot.y2 - shot.y1) * t;
      const arc = Math.sin(t * Math.PI) * .42;
      const pos = projectWorldPoint(x, y, .56 + arc);
      if (!pos) continue;

      const prevT = Math.max(0, t - .08);
      const prev = projectWorldPoint(
        shot.x1 + (shot.x2 - shot.x1) * prevT,
        shot.y1 + (shot.y2 - shot.y1) * prevT,
        .56 + Math.sin(prevT * Math.PI) * .42
      );

      ctx.save();
      ctx.globalAlpha = clamp(alpha + .18, 0, 1);
      if (prev) {
        ctx.lineCap = "round";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(236, 181, 104, .42)";
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      }
      drawBagProjectile(pos.x, pos.y, clamp(92 / Math.max(pos.dist, .55), 13, 42), t);
      ctx.restore();
      continue;
    }

    const t = 1 - alpha;
    const tailT = Math.max(0, t - .16);
    const from = projectWorldPoint(
      shot.x1 + (shot.x2 - shot.x1) * tailT,
      shot.y1 + (shot.y2 - shot.y1) * tailT,
      .66
    );
    const to = projectWorldPoint(
      shot.x1 + (shot.x2 - shot.x1) * t,
      shot.y1 + (shot.y2 - shot.y1) * t,
      .56
    );
    if (!from || !to) continue;

    ctx.save();
    ctx.globalAlpha = clamp(alpha + .24, 0, 1);
    ctx.lineCap = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255, 218, 96, .95)";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 70, 30, .82)";
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 246, 178, .98)";
    ctx.beginPath();
    ctx.arc(to.x, to.y, clamp(18 / Math.max(to.dist, .65), 3, 9), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawImpacts() {
  for (const impact of state.impacts) {
    const pos = projectWorldPoint(impact.x, impact.y, impact.height);
    if (!pos) continue;

    const t = 1 - impact.life / impact.duration;
    const alpha = clamp(impact.life / impact.duration, 0, 1);
    const size = clamp((impact.type === "blast" ? 72 : 46) / Math.max(pos.dist, .65), 8, impact.type === "blast" ? 34 : 24);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pos.x, pos.y);
    ctx.rotate(impact.seed + t * 1.6);

    if (impact.type === "slash") {
      ctx.strokeStyle = "rgba(255,255,255,.92)";
      ctx.lineWidth = Math.max(2, size * .16);
      ctx.beginPath();
      ctx.arc(0, 0, size, -1.05, .75);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,65,45,.65)";
      ctx.lineWidth = Math.max(1, size * .08);
      ctx.stroke();
    } else {
      ctx.fillStyle = impact.type === "wall" ? "rgba(255,210,95,.88)" : "rgba(255,245,205,.94)";
      ctx.strokeStyle = impact.type === "blast" ? "rgba(255,80,30,.82)" : "rgba(255,45,35,.72)";
      ctx.lineWidth = Math.max(1, size * .08);
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + impact.seed;
        const r = size * (.32 + t * .85);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * size * .16, Math.sin(a) * size * .16);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, size * (.36 + t * .25), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawBagProjectile(x, y, size, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((spin - .5) * 1.4);

  const w = size * .72;
  const h = size;
  ctx.fillStyle = "#b98243";
  ctx.strokeStyle = "#4b2b16";
  ctx.lineWidth = Math.max(1, size * .055);
  ctx.beginPath();
  ctx.moveTo(-w * .42, -h * .24);
  ctx.lineTo(-w * .26, h * .42);
  ctx.lineTo(w * .38, h * .36);
  ctx.lineTo(w * .46, -h * .18);
  ctx.lineTo(w * .18, -h * .43);
  ctx.lineTo(-w * .28, -h * .39);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#d7a464";
  ctx.lineWidth = Math.max(1, size * .045);
  ctx.beginPath();
  ctx.moveTo(-w * .22, -h * .30);
  ctx.lineTo(w * .28, h * .26);
  ctx.moveTo(w * .20, -h * .24);
  ctx.lineTo(-w * .18, h * .22);
  ctx.stroke();

  ctx.strokeStyle = "#3c2415";
  ctx.lineWidth = Math.max(1, size * .06);
  ctx.beginPath();
  ctx.arc(0, -h * .42, w * .20, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawMinimap() {
  const scale = 5;
  const ox = 18;
  const oy = 76;
  const map = currentMap();
  ctx.fillStyle = "rgba(0,0,0,.55)";
  ctx.fillRect(ox - 5, oy - 5, map[0].length * scale + 10, map.length * scale + 10);
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[y].length; x++) {
      ctx.fillStyle = map[y][x] === "." ? "#252525" : map[y][x] === "2" ? "#5b3d24" : "#777";
      ctx.fillRect(ox + x * scale, oy + y * scale, scale - 1, scale - 1);
    }
  }
  ctx.fillStyle = "#ffe16b";
  ctx.fillRect(ox + state.player.x * scale - 2, oy + state.player.y * scale - 2, 4, 4);
}

function drawVignette() {
  if (state.hurt > 0) {
    ctx.fillStyle = `rgba(160,0,0,${state.hurt * 2.2})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (!vignetteGradientCache) {
    vignetteGradientCache = ctx.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, H * .78);
    vignetteGradientCache.addColorStop(0, "rgba(0,0,0,0)");
    vignetteGradientCache.addColorStop(1, "rgba(0,0,0,.55)");
  }
  ctx.fillStyle = vignetteGradientCache;
  ctx.fillRect(0, 0, W, H);
  if (state.messageTimer > 0) {
    ctx.fillStyle = "rgba(0,0,0,.62)";
    ctx.fillRect(W / 2 - 210, 68, 420, 30);
    ctx.fillStyle = "#ffe16b";
    ctx.font = "18px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.message, W / 2, 90);
  }
}

function updateHud() {
  setHudText("wave", `LEVEL ${state.levelIndex + 1}/${LEVELS.length}  KILLS ${state.kills}/${state.enemies.length}`);
  setHudText("score", `SCORE ${state.score}`);
  setHudText("fps", `FPS ${fpsValue}`);
  setHudText("hp", `HP ${Math.ceil(Math.max(0, state.player.hp))}`);
  setHudText("crystal", weaponHudText());
}

function setHudText(key, value) {
  if (lastHud[key] === value) return;
  lastHud[key] = value;
  ui[key].textContent = value;
}

function distanceSqTo(obj) {
  const dx = obj.x - state.player.x;
  const dy = obj.y - state.player.y;
  return dx * dx + dy * dy;
}

function normAngle(angle) {
  while (angle < -Math.PI) angle += Math.PI * 2;
  while (angle > Math.PI) angle -= Math.PI * 2;
  return angle;
}

function loop(now) {
  if (!last) last = now;

  // rawDt is real frame time for honest FPS.
  // dt is clamped only for gameplay so enemies/player do not jump after lag.
  const rawDt = Math.min(.25, (now - last) / 1000 || 0);
  const dt = Math.min(.033, rawDt);
  last = now;

  frameCounter++;
  fpsTime += rawDt;
  fpsFrames += 1;

  if (fpsTime >= .5) {
    fpsValue = Math.round(fpsFrames / fpsTime);
    fpsTime = 0;
    fpsFrames = 0;
  }

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", event => {
  keys.add(event.code);
  if (["Digit1", "Digit2", "Digit3", "Digit4"].includes(event.code) && state && !state.over) {
    switchWeapon(Number(event.code.slice(-1)) - 1);
  }
  if (event.code === "KeyR" && state && !state.over) {
    event.preventDefault();
    startWeaponReload(weapons[state.player.weapon]);
  }
  if (event.code === "Space") {
    event.preventDefault();
    shoot();
  }
});
window.addEventListener("wheel", event => {
  if (!state || state.over) return;
  switchWeapon((state.player.weapon + (event.deltaY > 0 ? 1 : weapons.length - 1)) % weapons.length);
});
window.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("mousemove", event => {
  if (document.pointerLockElement === canvas) mouseTurn += event.movementX;
});
canvas.addEventListener("pointerdown", () => {
  if (!state || state.over) return;
  canvas.requestPointerLock?.();
  shoot();
});
startButton.addEventListener("click", resetGame);

function loadSprites() {
  const required = spriteNames.map(name => loadSprite(name, true));
  const optional = optionalSpriteNames.map(name => loadSprite(name, false));
  return Promise.all([...required, ...optional]);
}

function loadSprite(name, required) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      sprites[name] = image;
      resolve();
    };
    image.onerror = () => required ? reject(new Error(`Cannot load assets/sprites/${name}.png`)) : resolve();
    image.src = `assets/sprites/${name}.png`;
  });
}

loadSprites()
  .then(() => {
  doorTexture = sprites.office_door || createDoorTexture();
    openDoorTexture = sprites.office_door_open || createOpenDoorTexture();
    requestAnimationFrame(loop);
  })
  .catch(error => {
    overlay.querySelector("h1").textContent = "LOAD ERROR";
    overlay.querySelector("p").textContent = error.message;
    startButton.style.display = "none";
  });
