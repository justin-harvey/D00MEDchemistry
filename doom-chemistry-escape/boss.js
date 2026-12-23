/*
 * THE FOUNDRY: first boss level for DOOM Chemistry, plus the code every boss shares.
 *
 * Everything specific to Ferrum Rex lives in this file: text, difficulty numbers, quiz
 * questions, the level map, the textures, the 3D monster and its behaviour.
 * BossModel (3D drawing) and BossBase (movement, gate, health bar) are shared with
 * boss-geode.js. game.js builds each level from its description, such as FOUNDRY_LEVEL.
 *
 * The chemistry behind the fight:
 *   - Ferrum Rex is solid iron inside a shell of hematite (Fe2O3, the main ore of iron).
 *   - The normal sprayer holds NaOH. Iron oxide is a basic oxide, so a base does nothing to it.
 *   - Solving a station loads the sprayer with hydrochloric acid, which dissolves the shell:
 *       Fe2O3 + 6HCl -> 2FeCl3 + 3H2O
 *   - The bare iron underneath reacts with the acid too:  Fe + 2HCl -> FeCl2 + H2
 *   - Hot bare iron oxidises again, so the shell grows back:  4Fe + 3O2 -> 2Fe2O3
 */

// ===== Text =====
const FOUNDRY_TEXT = {
    bossName: 'FERRUM REX',
    bossTitle: 'THE IRON COLOSSUS',
    wipeTitle: 'THE FOUNDRY',
    start: '{{flame}} THE FOUNDRY: something huge is standing behind that gate...',
    portalPrompt: '{{portal}} Floor complete! The purple teleporter now leads to THE FOUNDRY!',
    arrive: '{{flame}} Teleported to THE FOUNDRY. Something huge is behind that gate...',
    gateOpen: '{{unlock}} The blast gate grinds open...',
    wake: '{{biohazard}} FERRUM REX AWAKENS! Solve a station to load acid!',
    ping: '{{shield}} CLANG! NaOH is a base: it does nothing to iron oxide. Solve a station for acid!',
    acidLoaded: '{{flask}} Sprayer loaded with HCl! Zap Ferrum Rex to dissolve his shell!',
    acidStored: n => `{{flask}} HCl stored! ${n} acid charges ready.`,
    stripped: '{{bolt}} Fe₂O₃ + 6HCl → 2FeCl₃ + 3H₂O. Shell dissolved!',
    rerust: '{{shield}} 4Fe + 3O₂ → 2Fe₂O₃. His hot iron oxidised: the shell is back!',
    enraged: '{{flame}} Ferrum Rex is RED HOT! Dodge the charge so he hits a wall!',
    stunned: '{{star}} He hit the wall! He is stunned, get in there!',
    slam: d => `{{biohazard}} Ground slam! (-${d} HP) Back away when he raises both fists!`,
    boulder: d => `{{biohazard}} Slag boulder! (-${d} HP) Move off the glowing ring!`,
    charge: d => `{{biohazard}} Flattened! (-${d} HP) Sidestep his charge!`,
    hazard: d => `{{flame}} Molten iron! (-${d} HP) Get off the glowing metal!`,
    defeat: '{{retry}} Crushed by Ferrum Rex! Back to the Foundry gate with full health.',
    victory: '{{trophy}} FERRUM REX IS SCRAP METAL! (+1500 pts)',
    statusArmored: 'IRON OXIDE SHELL: SOLVE A STATION FOR ACID',
    statusAcid: 'ACID LOADED: ZAP HIM TO DISSOLVE THE SHELL',
    statusBare: 'BARE IRON: KEEP ZAPPING!',
    statusRerust: 'OXIDISING...',
    statusStunned: 'STUNNED: ZAP HIM!',
    winLine: 'Ferrum Rex: melted down for scrap'
};

// ===== Difficulty (distances in tiles, times in seconds, speeds in tiles per second) =====
const FOUNDRY_TUNING = {
    phases: 3,              // one shell (and one station) per phase
    hitsPerPhase: 16,       // acid hits needed once the shell is gone
    zapRange: 7.5,
    walkSpeed: [1.15, 1.45, 1.75],
    restTime: [2.0, 1.6, 1.25],      // pause between attacks, per phase
    boulders: [1, 2, 3],             // boulders per throw, per phase
    boulderSpeed: 5.2, boulderDamage: 14, boulderSplash: 0.85,
    slamTrigger: 2.6, slamRadius: 3.0, slamWindup: 1.0, slamDamage: 20,
    chargeSpeed: 6.4, chargeRange: 5, chargeDamage: 22, chargeWindup: 1.0, stunTime: 2.2,
    hazardDamage: 5, hazardTick: 0.6,
    scoreStrip: 200, scoreHit: 10, scoreWin: 1500,
    phaseHealthPack: 25
};

// ===== Quiz questions: metals and minerals. Each attempt picks 3 of these at random =====
// (The "Lab Note" is shown before the answer, so it must not give the answer away.)
const FOUNDRY_PUZZLES = [
    {
        id: 25,
        type: 'acid-metal-oxide',
        title: '{{flask}} Dissolving Rust',
        question: 'Rust is mostly iron(III) oxide, Fe₂O₃. What does it form when it reacts with hydrochloric acid?',
        options: ['Iron metal + oxygen', 'Iron(III) chloride + water', 'Iron(II) sulfate + water', 'Iron(III) hydroxide + chlorine'],
        correct: 1,
        explanation: 'Metal oxide + acid → salt + water: Fe₂O₃ + 6HCl → 2FeCl₃ + 3H₂O.',
        reward: 220,
        funFact: 'Steel mills call this step "pickling". It cleans the metal before it is coated or painted.'
    },
    {
        id: 26,
        type: 'metallic-bonding',
        title: '{{atom}} Metallic Bonding',
        question: 'What holds the atoms together in a solid block of iron?',
        options: [
            'Pairs of electrons shared between two atoms',
            'Attraction between metal ions and delocalized electrons',
            'Attraction between positive and negative ions',
            'Weak forces between separate molecules'
        ],
        correct: 1,
        explanation: 'A metal is a lattice of positive ions held together by a "sea" of delocalized electrons.',
        reward: 220,
        funFact: 'Iron does not melt until 1538 °C.'
    },
    {
        id: 27,
        type: 'oxidation-state',
        title: '{{scale}} Oxidation State of Iron',
        question: 'What is the oxidation state of iron in hematite, Fe₂O₃?',
        options: ['+2', '+3', '+6', '−3'],
        correct: 1,
        explanation: 'Three oxygens at −2 give −6, so two irons must total +6. Each iron is +3.',
        reward: 200,
        funFact: 'Hematite is named after the Greek word for blood, because its powder is deep red.'
    },
    {
        id: 28,
        type: 'alloys',
        title: '{{shield}} Why Steel Is Strong',
        question: 'Steel is iron with a little carbon added. Why is it harder than pure iron?',
        options: [
            'Carbon atoms stop the layers of iron atoms from sliding',
            'Carbon atoms form a diamond coating on the surface',
            'Carbon removes all the delocalized electrons from iron',
            'Carbon turns the iron into an ionic compound'
        ],
        correct: 0,
        explanation: 'The small carbon atoms distort the regular lattice, so the layers can no longer slide past each other easily.',
        reward: 200,
        funFact: 'The Eiffel Tower is built from wrought iron, not steel.'
    },
    {
        id: 29,
        type: 'reactivity-series',
        title: '{{bolt}} Displacement Reactions',
        question: 'Which metal can displace iron from a solution of iron(II) sulfate?',
        options: ['Copper', 'Silver', 'Zinc', 'Gold'],
        correct: 2,
        explanation: 'Zinc is more reactive than iron, so it takes its place: Zn + FeSO₄ → ZnSO₄ + Fe.',
        reward: 220,
        funFact: 'Long before smelting was invented, people made iron tools from meteorites.'
    },
    {
        id: 30,
        type: 'blast-furnace',
        title: '{{flame}} Inside the Blast Furnace',
        question: 'In a blast furnace, which gas reduces iron(III) oxide to molten iron?',
        options: ['Carbon dioxide', 'Nitrogen', 'Oxygen', 'Carbon monoxide'],
        correct: 3,
        explanation: 'Carbon monoxide takes the oxygen away: Fe₂O₃ + 3CO → 2Fe + 3CO₂.',
        reward: 240,
        funFact: 'A blast furnace runs day and night for years before it is shut down for repairs.'
    }
];

// ===== Level map =====
//   # iron wall   % ore rock   . foundry floor   ~ molten iron (hurts)   + raised plate
//   G blast gate  S station    H health pack     P player start          B boss
const FOUNDRY_MAP = [
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '%%%%%%%%%%%%%%%++S++%%%%%%%%%%',
    '%%%%%%%%%%%%%%%+++++%%%%%%%%%%',
    '%%%%%%%%#~~~~~.......~~~~~#%%%',
    '%%%%%%%%#~~~~.........~~~~#%%%',
    '%%%%%%%%#~~~....H......~~~#%%%',
    '%%%%%%%%#...##.......##...#%%%',
    '%%%%%%%%#...##.......##...#%%%',
    '#########.................#%%%',
    '#~~~....#.................#%%%',
    '#.......G.................+++#',
    '#P..H...G........B........++S#',
    '#.......G.................+++#',
    '#~~~....#.................#%%%',
    '#########.................#%%%',
    '%%%%%%%%#...##.......##...#%%%',
    '%%%%%%%%#...##.......##...#%%%',
    '%%%%%%%%#~~~......H....~~~#%%%',
    '%%%%%%%%#~~~~.........~~~~#%%%',
    '%%%%%%%%#~~~~~.......~~~~~#%%%',
    '%%%%%%%%%%%%%%%+++++%%%%%%%%%%',
    '%%%%%%%%%%%%%%%++S++%%%%%%%%%%',
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%'
];
const FOUNDRY_STATIONS = [
    { type: 'microscope', name: 'Crystal Lattice Scope' },
    { type: 'computer', name: 'Alloy Assay Terminal' },
    { type: 'periodicTable', name: 'Acid Pickling Bath' }
];

// ===== 64x64 level textures, same style as the ones in game.js =====
const FOUNDRY_TEXTURES = (() => {
    const make = (draw) => () => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        draw(c.getContext('2d'));
        return c;
    };
    // Repeatable random numbers, so the textures look the same on every load
    const rng = (seed) => () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
    const speckle = (ctx, r, n, colors) => {
        for (let i = 0; i < n; i++) {
            ctx.fillStyle = colors[Math.floor(r() * colors.length)];
            ctx.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1 + Math.floor(r() * 2), 1);
        }
    };

    return {
        // Riveted black-iron plates with heat glowing through the seam
        foundryWall: make(ctx => {
            const r = rng(77);
            ctx.fillStyle = '#4a4b52';
            ctx.fillRect(0, 0, 64, 64);
            speckle(ctx, r, 420, ['#3d3e45', '#55565e', '#5c4a44', '#434048']);
            for (const [x, y] of [[0, 0], [32, 0], [0, 35], [32, 35]]) {
                ctx.fillStyle = '#6d6f78';
                ctx.fillRect(x + 1, y + 1, 30, 1);
                ctx.fillRect(x + 1, y + 1, 1, 27);
                ctx.fillStyle = '#25252a';
                ctx.fillRect(x + 1, y + 28, 31, 1);
                ctx.fillRect(x + 31, y, 1, 29);
                for (const [rx, ry] of [[4, 4], [26, 4], [4, 23], [26, 23]]) {
                    ctx.fillStyle = '#1c1c20';
                    ctx.fillRect(x + rx, y + ry, 3, 3);
                    ctx.fillStyle = '#9a9ca6';
                    ctx.fillRect(x + rx, y + ry, 2, 1);
                }
                // Rust streaks under the rivets
                ctx.fillStyle = 'rgba(150, 70, 35, 0.45)';
                ctx.fillRect(x + 5, y + 7, 1, 8 + Math.floor(r() * 8));
                ctx.fillRect(x + 27, y + 7, 1, 6 + Math.floor(r() * 10));
            }
            ctx.fillStyle = '#3a1206';
            ctx.fillRect(0, 29, 64, 6);
            ctx.fillStyle = '#d2521a';
            ctx.fillRect(0, 31, 64, 2);
            ctx.fillStyle = '#ffb347';
            for (let x = 0; x < 64; x += 8) ctx.fillRect(x + Math.floor(r() * 4), 31, 3, 1);
        }),

        // Banded iron ore: red hematite and dark magnetite layers with bright crystals
        oreWall: make(ctx => {
            const r = rng(4242);
            const bands = ['#5a2a22', '#3a2f36', '#6e3426', '#2f2a32', '#7d3f2b', '#443038'];
            for (let x = 0; x < 64; x++) {
                const wob = Math.round(Math.sin(x * Math.PI / 16) * 2 + Math.sin(x * Math.PI / 32 + 1) * 2);
                for (let y = 0; y < 64; y++) {
                    const b = (((y + wob) % 64) + 64) % 64;
                    ctx.fillStyle = bands[Math.floor(b / 64 * 12) % bands.length];
                    ctx.fillRect(x, y, 1, 1);
                }
            }
            speckle(ctx, r, 500, ['#2a2027', '#8a4a34', '#4e2a26', '#5d4a50']);
            // Blocky cracks so it reads as rock and not as stripes
            ctx.strokeStyle = '#1d1519';
            ctx.lineWidth = 1;
            for (const pts of [[[0, 18], [14, 22], [22, 14], [40, 20], [64, 18]], [[10, 64], [16, 48], [30, 42], [34, 30], [22, 14]], [[34, 30], [52, 38], [64, 44]], [[0, 44], [16, 48]]]) {
                ctx.beginPath();
                pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.stroke();
            }
            for (let i = 0; i < 7; i++) {
                const x = 4 + Math.floor(r() * 54);
                const y = 4 + Math.floor(r() * 54);
                ctx.fillStyle = '#6f7488';
                ctx.fillRect(x, y, 4, 4);
                ctx.fillStyle = '#c9cede';
                ctx.fillRect(x, y, 2, 2);
                ctx.fillStyle = '#23222b';
                ctx.fillRect(x + 1, y + 4, 4, 1);
            }
        }),

        foundryFloor: make(ctx => {
            const r = rng(991);
            ctx.fillStyle = '#3f3c40';
            ctx.fillRect(0, 0, 64, 64);
            speckle(ctx, r, 520, ['#353237', '#4a464a', '#54443e', '#2e2b30']);
            ctx.fillStyle = '#232126';
            for (const p of [0, 32]) { ctx.fillRect(p, 0, 2, 64); ctx.fillRect(0, p, 64, 2); }
            ctx.fillStyle = '#5d5a60';
            for (const p of [2, 34]) { ctx.fillRect(p, 0, 1, 64); ctx.fillRect(0, p, 64, 1); }
        }),

        molten: make(ctx => {
            for (let y = 0; y < 64; y++) {
                for (let x = 0; x < 64; x++) {
                    const k = Math.PI / 32;
                    const v = Math.sin(x * k * 2 + Math.sin(y * k * 2) * 1.6) + Math.sin(y * k * 3 + Math.cos(x * k) * 2.1);
                    ctx.fillStyle = v > 1.1 ? '#fff0a0' : v > 0.4 ? '#ffb52e' : v > -0.5 ? '#ff7a18' : v > -1.2 ? '#d9430f' : '#8f2408';
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }),

        // Diamond tread plate for the raised station alcoves
        foundryPlate: make(ctx => {
            ctx.fillStyle = '#5b5f69';
            ctx.fillRect(0, 0, 64, 64);
            for (let y = 0; y < 64; y += 8) {
                for (let x = 0; x < 64; x += 8) {
                    const flip = ((x + y) / 8) % 2;
                    ctx.fillStyle = '#858a96';
                    for (let i = 0; i < 4; i++) ctx.fillRect(x + 2 + i, y + 2 + (flip ? i : 3 - i), 1, 1);
                    ctx.fillStyle = '#3d4049';
                    for (let i = 0; i < 4; i++) ctx.fillRect(x + 2 + i, y + 3 + (flip ? i : 3 - i), 1, 1);
                }
            }
            ctx.fillStyle = '#e0a526';
            ctx.fillRect(0, 0, 64, 2);
        }),

        foundryCeiling: make(ctx => {
            const r = rng(313);
            ctx.fillStyle = '#242227';
            ctx.fillRect(0, 0, 64, 64);
            speckle(ctx, r, 300, ['#1b191e', '#2f2c33', '#33241f']);
            ctx.fillStyle = '#3b3840';
            ctx.fillRect(28, 0, 8, 64);
            ctx.fillStyle = '#56525c';
            ctx.fillRect(28, 0, 1, 64);
            ctx.fillStyle = '#151317';
            ctx.fillRect(35, 0, 1, 64);
        }),

        // Small effect sprites
        ember: make(ctx => {
            for (const [r, col] of [[24, '#d9430f'], [16, '#ff8f1f'], [8, '#fff0a0']]) {
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(32, 32 - r); ctx.lineTo(32 + r * 0.7, 32); ctx.lineTo(32, 32 + r); ctx.lineTo(32 - r * 0.7, 32);
                ctx.fill();
            }
        }),
        acidDrop: make(ctx => {
            for (const [r, col] of [[22, '#7f9c12'], [16, '#d4ee3a'], [7, '#fbffd0']]) {
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(32, 32, r, 0, Math.PI * 2);
                ctx.fill();
            }
        })
    };
})();

// ===== The 3D model =====
// The monster is a real 3D model made of faceted chunks of metal. It is drawn into a small
// pixel buffer whenever it moves, and the raycaster then treats that buffer like any other
// sprite. That gives smooth animation from any angle without any image files.
const BossModel = (() => {
    // --- 3x4 matrices: [r00 r01 r02 r10 r11 r12 r20 r21 r22 tx ty tz] ---
    const mul = (a, b) => [
        a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
        a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
        a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
        a[0] * b[9] + a[1] * b[10] + a[2] * b[11] + a[9],
        a[3] * b[9] + a[4] * b[10] + a[5] * b[11] + a[10],
        a[6] * b[9] + a[7] * b[10] + a[8] * b[11] + a[11]
    ];
    const move = (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
    const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c, 0, 0, 0]; };
    const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c, 0, 0, 0]; };
    const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1, 0, 0, 0]; };
    const chain = (...ms) => ms.reduce(mul);

    const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

    // --- Meshes: a sphere of 80 triangles pushed towards a box and roughened ---
    const sphere = (() => {
        const t = (1 + Math.sqrt(5)) / 2;
        const verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
        const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
        const cache = {};
        const mid = (a, b) => {
            const key = a < b ? `${a}_${b}` : `${b}_${a}`;
            if (cache[key] === undefined) {
                cache[key] = verts.length;
                verts.push([(verts[a][0] + verts[b][0]) / 2, (verts[a][1] + verts[b][1]) / 2, (verts[a][2] + verts[b][2]) / 2]);
            }
            return cache[key];
        };
        const out = [];
        for (const [a, b, c] of faces) {
            const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
            out.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
        }
        return { verts: verts.map(v => { const l = Math.hypot(...v); return v.map(k => k / l); }), faces: out };
    })();

    const finish = (verts, faces, seed) => ({
        n: verts.length,
        v: Float32Array.from(verts.flat()),
        f: Uint16Array.from(faces.flat()),
        // Per-face random values: brightness, and whether the face is a glowing crack
        tone: Float32Array.from(faces, (_, i) => 0.78 + hash(seed * 31 + i) * 0.4),
        crack: Float32Array.from(faces, (_, i) => hash(seed * 57 + i * 3 + 9))
    });
    const chunk = (seed, boxy, rough) => finish(sphere.verts.map((v, i) => {
        const p = v.map(k => Math.sign(k) * Math.pow(Math.abs(k), boxy));
        const s = 1 + (hash(seed * 13 + i) - 0.5) * 2 * rough;
        return p.map(k => k * s);
    }), sphere.faces, seed);
    const crystal = (seed) => finish(
        [[0.5, 0, 0], [0.15, 0, 0.48], [-0.42, 0, 0.28], [-0.42, 0, -0.28], [0.15, 0, -0.48], [0.06, 1, 0.04], [0, -0.5, 0]],
        [[1, 0, 5], [2, 1, 5], [3, 2, 5], [4, 3, 5], [0, 4, 5], [0, 1, 6], [1, 2, 6], [2, 3, 6], [3, 4, 6], [4, 0, 6]], seed);

    const M = {
        torso: chunk(1, 0.55, 0.07), belly: chunk(2, 0.7, 0.08), hump: chunk(3, 0.7, 0.13),
        head: chunk(4, 0.55, 0.05), limbA: chunk(5, 0.6, 0.08), limbB: chunk(6, 0.6, 0.08),
        fist: chunk(7, 0.45, 0.06), foot: chunk(8, 0.45, 0.05), block: chunk(9, 0.25, 0.01),
        plateA: chunk(10, 0.55, 0.13), plateB: chunk(11, 0.55, 0.14), plateC: chunk(12, 0.5, 0.12),
        rock: chunk(13, 0.75, 0.2), crystal: crystal(14), crystalB: crystal(15)
    };

    // Colour, shininess and how often a face glows as a crack
    const MAT = {
        iron: { c: [108, 116, 130], shine: 0.85, crack: 0.16 },
        dark: { c: [62, 64, 74], shine: 0.5, crack: 0.26 },
        ore: { c: [142, 56, 36], shine: 0.22, crack: 0.14 },
        oreDark: { c: [88, 40, 40], shine: 0.3, crack: 0.2 },
        crystal: { c: [112, 116, 146], shine: 1.2, crack: 0 },
        slag: { c: [92, 52, 42], shine: 0.2, crack: 0.7 },
        glow: { c: [255, 158, 40], shine: 0, crack: 0, emit: 1 }
    };
    const RUST = [128, 60, 38];

    // --- Software triangle drawing with a depth buffer ---
    class Raster {
        constructor(size, tiles, baseline) {
            this.size = size;
            this.scale = size / tiles;      // pixels per tile
            this.baseY = size - baseline * this.scale;
            this.rgba = new Uint8ClampedArray(size * size * 4);
            this.depth = new Float32Array(size * size);
            this.sx = new Float32Array(64);
            this.sy = new Float32Array(64);
            this.wx = new Float32Array(64);
            this.wy = new Float32Array(64);
            this.wz = new Float32Array(64);
        }

        clear() {
            this.rgba.fill(0);
            this.depth.fill(-1e9);
        }

        // o: { rust, heat, glow, flash, stone }, all 0..1, plus colours: hot (glowing parts),
        // rim and rimDark (seams), under (light from the floor)
        draw(mesh, m, size3, mat, o) {
            const { sx, sy, wx, wy, wz, size, scale, baseY, rgba, depth } = this;
            const v = mesh.v;
            for (let i = 0; i < mesh.n; i++) {
                const x = v[i * 3] * size3[0], y = v[i * 3 + 1] * size3[1], z = v[i * 3 + 2] * size3[2];
                const X = m[0] * x + m[1] * y + m[2] * z + m[9];
                const Y = m[3] * x + m[4] * y + m[5] * z + m[10];
                const Z = m[6] * x + m[7] * y + m[8] * z + m[11];
                const persp = 1 / (1 - Z * 0.11);   // mild perspective, so fists loom forward
                wx[i] = X; wy[i] = Y; wz[i] = Z;
                sx[i] = size / 2 + X * scale * persp;
                sy[i] = baseY - Y * scale * persp;
            }

            const rust = mat.emit || mat === MAT.crystal ? 0 : o.rust || 0;
            const stone = o.stone || 0;
            const glow = o.glow === undefined ? 1 : o.glow;
            const heat = o.heat || 0;
            const flash = o.flash || 0;
            const hot = o.hot || [255, 170, 36];
            const rimHot = o.rim || [255, 176, 52];
            const rimDark = o.rimDark || [255, 92, 14];
            const floorLight = o.under || [74, 26, 6];
            const base = [0, 1, 2].map(k => mat.c[k] + (RUST[k] - mat.c[k]) * rust * 0.8);

            for (let t = 0; t < mesh.tone.length; t++) {
                const a = mesh.f[t * 3], b = mesh.f[t * 3 + 1], c = mesh.f[t * 3 + 2];
                const ax = sx[a], ay = sy[a], bx = sx[b], by = sy[b], cx = sx[c], cy = sy[c];
                const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
                if (area >= 0) continue; // facing away
                let nx = (wy[b] - wy[a]) * (wz[c] - wz[a]) - (wz[b] - wz[a]) * (wy[c] - wy[a]);
                let ny = (wz[b] - wz[a]) * (wx[c] - wx[a]) - (wx[b] - wx[a]) * (wz[c] - wz[a]);
                let nz = (wx[b] - wx[a]) * (wy[c] - wy[a]) - (wy[b] - wy[a]) * (wx[c] - wx[a]);
                const nl = Math.hypot(nx, ny, nz) || 1;
                nx /= nl; ny /= nl; nz /= nl;

                // Cold key light from above left, hot bounce light from the molten iron below
                const key = Math.max(0, nx * -0.46 + ny * 0.68 + nz * 0.57);
                const under = Math.max(0, -ny * 0.75 + nz * 0.25 + Math.abs(nx) * 0.25);
                const spec = Math.pow(Math.max(0, nx * -0.26 + ny * 0.39 + nz * 0.88), 14) * mat.shine * (1 - rust * 0.7) * (1 - stone);
                const tone = mesh.tone[t];
                // Gems let light through, so their facets vary more and never go fully dark
                const lit = mat.gem ? (0.5 + key * 0.75) * (tone * 1.9 - 0.95) : (0.24 + key * 0.95) * tone;
                let r = base[0] * lit + spec * 190 + under * floorLight[0] * (1 - stone * 0.7);
                let g = base[1] * lit + spec * 195 + under * floorLight[1] * (1 - stone * 0.7);
                let bl = base[2] * lit + spec * 205 + under * floorLight[2];

                const emit = mat.emit ? glow : 0;
                // Cracked faces glow along their edges, like molten metal showing through seams
                const seam = !mat.emit && mesh.crack[t] < mat.crack * (1 + heat * 1.5) ? 0.05 + heat * 0.07 : 0;
                if (heat > 0 && !mat.emit) { r += heat * 62 * tone; g += heat * 12; }
                if (stone > 0) {
                    const grey = (r + g + bl) / 3 * 0.8;
                    r += (grey - r) * stone; g += (grey - g) * stone; bl += (grey * 1.05 - bl) * stone;
                }
                r += (hot[0] - r) * emit; g += (hot[1] - 20 + tone * 40 - g) * emit; bl += (hot[2] - bl) * emit;
                if (flash > 0) { r += (240 - r) * flash; g += (255 - g) * flash; bl += (190 - bl) * flash; }

                const minX = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
                const maxX = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx)));
                const minY = Math.max(0, Math.floor(Math.min(ay, by, cy)));
                const maxY = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy)));
                const inv = 1 / area;
                const step0 = (by - cy) * inv, step1 = (cy - ay) * inv;
                const px = minX + 0.5;
                for (let y = minY; y <= maxY; y++) {
                    const py = y + 0.5;
                    let w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * inv - step0;
                    let w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * inv - step1;
                    for (let x = minX; x <= maxX; x++) {
                        w0 += step0;
                        w1 += step1;
                        const w2 = 1 - w0 - w1;
                        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
                        const z = w0 * wz[a] + w1 * wz[b] + w2 * wz[c];
                        const d = y * size + x;
                        if (z <= depth[d]) continue;
                        depth[d] = z;
                        // Pitted-metal grain that sticks to the surface as it moves
                        const grain = ((((w0 * 7) | 0) * 13 + ((w1 * 7) | 0) * 29 + t * 7) % 11) / 11;
                        const p = d * 4;
                        rgba[p + 3] = 255;
                        const rim = seam > 0 ? Math.min(w0, w1) : 1;
                        if (rim < seam * 2.2) {
                            const q = rim < seam ? glow : glow * 0.45;
                            const c3 = rim < seam ? rimHot : rimDark;
                            rgba[p] = r + (c3[0] - r) * q;
                            rgba[p + 1] = g + (c3[1] - g) * q;
                            rgba[p + 2] = bl + (c3[2] - bl) * q;
                            continue;
                        }
                        const k = emit > 0.5 ? 1 : 0.86 + grain * 0.24;
                        rgba[p] = r * k;
                        rgba[p + 1] = g * k;
                        rgba[p + 2] = bl * k;
                    }
                }
            }
        }

        // Dark outline, so the shape stays readable against dark walls
        outline() {
            const { size, rgba, depth } = this;
            for (let y = 1; y < size - 1; y++) {
                for (let x = 1; x < size - 1; x++) {
                    const d = y * size + x;
                    if (depth[d] < -1e8) continue;
                    const z = depth[d];
                    const edge = depth[d - 1] < z - 0.32 || depth[d + 1] < z - 0.32 || depth[d - size] < z - 0.32 || depth[d + size] < z - 0.32;
                    if (edge) {
                        const p = d * 4;
                        rgba[p] *= 0.42; rgba[p + 1] *= 0.4; rgba[p + 2] *= 0.42;
                    }
                }
            }
        }
    }

    // --- Poses. Arm angles: 0 = hanging down, 1.57 = straight ahead, 3.1 = overhead ---
    const REST = { crouch: 0.05, lean: 0.24, twist: 0, sway: 0, armLp: 0.2, armLr: 0.3, armLe: 0.5, armRp: 0.2, armRr: 0.3, armRe: 0.5, head: -0.12, jaw: 0.25 };
    const pose = (o) => Object.assign({}, REST, o);
    const POSES = {
        dormant: pose({ crouch: 0.26, lean: 0.62, armLp: 0.4, armRp: 0.4, armLr: 0.12, armRr: 0.12, armLe: 0.2, armRe: 0.2, head: 0.45, jaw: 0 }),
        walk: pose({}),
        roar: pose({ crouch: 0.02, lean: -0.2, armLp: 0.35, armRp: 0.35, armLr: 1.15, armRr: 1.15, armLe: 1.1, armRe: 1.1, head: -0.35, jaw: 1 }),
        slamUp: pose({ crouch: 0, lean: -0.22, armLp: 2.75, armRp: 2.75, armLr: 0.32, armRr: 0.32, armLe: 0.35, armRe: 0.35, head: -0.2, jaw: 1 }),
        slamDown: pose({ crouch: 0.24, lean: 0.7, armLp: 0.75, armRp: 0.75, armLr: 0.05, armRr: 0.05, armLe: 0.05, armRe: 0.05, head: -0.5, jaw: 0.6 }),
        throwUp: pose({ lean: -0.12, twist: -0.5, armRp: 2.6, armRr: 0.45, armRe: 0.7, armLp: 0.9, armLe: 0.4, jaw: 0.7 }),
        throwDown: pose({ lean: 0.5, twist: 0.5, armRp: 0.95, armRr: 0.1, armRe: 0.1, armLp: -0.4, jaw: 0.4 }),
        chargeReady: pose({ crouch: 0.2, lean: 0.6, armLp: -0.5, armRp: -0.5, armLr: 0.5, armRr: 0.5, armLe: 1.2, armRe: 1.2, head: -0.55, jaw: 0.9 }),
        charge: pose({ crouch: 0.12, lean: 0.78, armLp: 0.7, armRp: 0.7, armLr: 0.35, armRr: 0.35, armLe: 1.5, armRe: 1.5, head: -0.6, jaw: 0.6 }),
        stunned: pose({ crouch: 0.2, lean: 0.42, sway: 0.18, armLp: 0.3, armRp: 0.3, armLr: 0.14, armRr: 0.14, armLe: 0.12, armRe: 0.12, head: 0.35, jaw: 0.5 })
    };

    // Returns functions that draw one chunk of a monster, with falling apart built in.
    // part: a body chunk. plate: a chunk of the outer shell, which grows and dissolves with s.armor
    function assembler(raster, s) {
        raster.clear();
        const view = mul(rotX(s.pitch || 0), rotY(s.yaw || 0));
        const collapse = s.collapse || 0;
        const colors = { rust: s.rust, heat: s.heat, glow: s.glow, flash: s.flash, stone: s.stone, hot: s.hot, rim: s.rim, rimDark: s.rimDark, under: s.under };
        let index = 0;

        const part = (mesh, m, size3, mat, extra) => {
            index++;
            let mm = m;
            if (collapse > 0) {
                // Falling apart: every chunk drops, tumbles outward and comes to rest on the floor
                const wait = hash(index * 7) * 0.8 + (2.2 - m[10]) * 0.15;
                const t = Math.max(0, collapse - wait);
                if (t > 0) {
                    const rest = Math.min(...size3) * 0.7;
                    const fallY = Math.max(Math.min(m[10], rest), m[10] - 3.2 * t * t);
                    const out = Math.min(t, 0.6);
                    const spin = Math.min(t, 0.8) * (hash(index * 11) - 0.5) * 5;
                    mm = mul(mul(move(m[9] + (m[9] * 0.5 + (hash(index * 3) - 0.5) * 0.6) * out, fallY, m[11] + (hash(index * 5) - 0.4) * out), rotX(spin)),
                        mul(rotZ(spin * 0.7), [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], 0, 0, 0]));
                }
            }
            raster.draw(mesh, mul(view, mm), size3, mat, extra ? Object.assign({}, colors, extra) : colors);
        };
        const plate = (mesh, m, size3, mat) => {
            if (s.armor <= 0.02) return;
            const k = 0.35 + 0.65 * s.armor;
            part(mesh, m, size3.map(v => v * k), mat, { rust: 0 });
        };
        return { part, plate };
    }

    // Draw the whole monster.
    // s: { pose, step, stride, yaw, pitch, armor 0..1, rust, heat, glow, flash, stone, collapse, boulder }
    function drawBoss(raster, s) {
        const p = s.pose;
        const { part, plate } = assembler(raster, s);

        // Legs: work out hip and knee angles so the feet stay on the ground
        const hipY = 0.92 - p.crouch + Math.abs(Math.sin(s.step)) * 0.05 * s.stride;
        for (const side of [-1, 1]) {
            const ph = s.step + (side > 0 ? Math.PI : 0);
            const footZ = Math.sin(ph) * 0.34 * s.stride + (side > 0 ? 0.06 : -0.04);
            const footY = 0.13 + Math.max(0, Math.cos(ph)) * 0.2 * s.stride;
            const hip = move(side * 0.33 + p.sway * 0.4, hipY, -0.04);
            const dy = hipY - footY;
            const reach = Math.min(0.87, Math.hypot(footZ, dy));
            const aim = Math.atan2(footZ, dy);
            const bend = Math.acos(Math.min(1, reach / 2 / 0.44));
            const thigh = chain(hip, rotZ(side * 0.1), rotX(-(aim + bend)));
            const knee = mul(thigh, move(0, -0.44, 0));
            const shin = mul(knee, rotX(2 * bend));
            part(M.limbA, mul(thigh, move(0, -0.2, 0)), [0.25, 0.32, 0.27], MAT.iron);
            part(M.limbB, mul(shin, move(0, -0.2, 0)), [0.23, 0.3, 0.25], MAT.dark);
            const foot = move(side * 0.4 + p.sway * 0.1, footY, footZ + 0.06);
            part(M.foot, foot, [0.27, 0.14, 0.36], MAT.iron);
            plate(M.plateB, mul(shin, move(0, -0.12, 0.13)), [0.27, 0.3, 0.2], MAT.ore);
            plate(M.plateA, mul(thigh, move(side * 0.08, -0.14, 0.1)), [0.27, 0.26, 0.24], MAT.oreDark);
        }

        // Body
        const hips = chain(move(p.sway * 0.5, hipY, 0), rotZ(-p.sway), rotY(p.twist * 0.4));
        part(M.belly, mul(hips, move(0, 0.05, 0)), [0.42, 0.26, 0.32], MAT.dark);
        const spine = chain(hips, rotX(p.lean), rotY(p.twist * 0.6));
        part(M.belly, mul(spine, move(0, 0.28, 0)), [0.46, 0.3, 0.36], MAT.iron);
        const chest = mul(spine, move(0, 0.66, 0.02));
        part(M.torso, chest, [0.74, 0.44, 0.46], MAT.iron);
        part(M.hump, mul(chest, move(0, 0.24, -0.2)), [0.62, 0.36, 0.4], MAT.dark);
        // Furnace grille in the chest: only visible once the ore shell is gone
        for (let i = -1; i <= 1; i++) part(M.block, mul(chest, move(i * 0.17, -0.06, 0.44)), [0.055, 0.2, 0.05], MAT.glow);

        plate(M.plateA, mul(chest, move(-0.32, 0.03, 0.34)), [0.42, 0.38, 0.24], MAT.ore);
        plate(M.plateC, mul(chest, move(0.32, 0.0, 0.34)), [0.42, 0.4, 0.24], MAT.ore);
        plate(M.plateB, mul(spine, move(0, 0.26, 0.26)), [0.4, 0.22, 0.2], MAT.oreDark);
        plate(M.hump, mul(chest, move(0, 0.32, -0.24)), [0.72, 0.38, 0.46], MAT.oreDark);
        // Hematite crystals growing out of the back: these stay when the shell dissolves
        const spikes = [[0, 0.5, -0.28, 0.17, 0.62, 0, -0.35], [-0.3, 0.44, -0.3, 0.15, 0.5, 0.35, -0.4], [0.32, 0.45, -0.26, 0.16, 0.54, -0.4, -0.35], [-0.12, 0.42, -0.48, 0.13, 0.42, 0.15, -0.8], [0.16, 0.4, -0.5, 0.12, 0.4, -0.2, -0.85]];
        spikes.forEach(([x, y, z, w, h, rz, rx], i) => part(i % 2 ? M.crystal : M.crystalB, chain(chest, move(x, y, z), rotZ(rz), rotX(rx)), [w * 1.9, h, w * 1.9], MAT.crystal));

        // Head: small and sunk between the shoulders, with a heavy brow and jaw
        const neck = chain(chest, move(0, 0.32, 0.34), rotX(p.head - p.lean * 0.6), rotY(-p.twist * 0.5));
        part(M.head, mul(neck, move(0, 0.12, 0.06)), [0.23, 0.22, 0.24], MAT.iron);
        for (const side of [-1, 1]) {
            // Angry brow, slanted down towards the nose, over a small burning eye
            part(M.block, chain(neck, move(side * 0.12, 0.2, 0.27), rotZ(side * 0.42)), [0.15, 0.05, 0.1], MAT.dark, { glow: 0 });
            part(M.block, chain(neck, move(side * 0.105, 0.125, 0.275), rotZ(side * 0.35)), [0.055, 0.026, 0.05], MAT.glow);
            // Horns
            part(M.crystal, chain(neck, move(side * 0.2, 0.2, 0.04), rotZ(-side * 0.95), rotX(0.45)), [0.17, 0.42, 0.17], MAT.crystal);
        }
        // Furnace mouth with iron fangs and a heavy jaw that drops when he roars
        const gape = 0.025 + p.jaw * 0.075;
        part(M.block, mul(neck, move(0, -0.01 - gape, 0.2)), [0.15, gape, 0.07], MAT.glow);
        for (const x of [-0.11, -0.04, 0.04, 0.11]) {
            part(M.crystal, chain(neck, move(x, 0.015, 0.275), rotX(Math.PI)), [0.06, 0.035 + p.jaw * 0.05, 0.05], MAT.crystal);
        }
        part(M.fist, chain(neck, move(0, -0.08 - gape * 2, 0.17), rotX(p.jaw * 0.3)), [0.2, 0.08, 0.17], MAT.dark, { glow: 0 });
        plate(M.plateC, mul(neck, move(0, 0.27, 0.04)), [0.27, 0.13, 0.28], MAT.ore);

        // Arms: long, and thicker towards the fists
        for (const side of [-1, 1]) {
            const L = side < 0;
            const swing = Math.sin(s.step + (L ? 0 : Math.PI)) * 0.32 * s.stride;
            const pitch = (L ? p.armLp : p.armRp) + swing;
            const roll = L ? p.armLr : p.armRr;
            const elbow = L ? p.armLe : p.armRe;
            const shoulder = chain(chest, move(side * 0.78, 0.16, 0.0), rotX(-p.lean), rotZ(side * roll), rotX(-pitch));
            part(M.limbB, shoulder, [0.31, 0.3, 0.31], MAT.dark);
            part(M.limbA, mul(shoulder, move(0, -0.28, 0)), [0.23, 0.34, 0.24], MAT.iron);
            const fore = chain(shoulder, move(0, -0.52, 0), rotX(-elbow));
            part(M.limbB, mul(fore, move(0, -0.24, 0)), [0.27, 0.36, 0.28], MAT.iron);
            const hand = mul(fore, move(0, -0.62, 0.02));
            part(M.fist, hand, [0.31, 0.25, 0.3], MAT.dark);
            for (let k = -1; k <= 1; k++) part(M.block, mul(hand, move(k * 0.18, -0.16, 0.18)), [0.08, 0.1, 0.12], MAT.iron);

            plate(M.plateA, mul(shoulder, move(side * 0.07, 0.1, 0)), [0.42, 0.32, 0.42], MAT.ore);
            plate(M.plateB, mul(fore, move(side * 0.06, -0.22, 0.04)), [0.33, 0.32, 0.33], MAT.ore);
            const pads = [[0.12, 0.24, 0.08, 0.12, 0.44, -0.55], [0.26, 0.14, -0.08, 0.1, 0.34, -1.0], [-0.02, 0.26, -0.12, 0.11, 0.36, -0.15]];
            pads.forEach(([x, y, z, w, h, rz]) => part(M.crystalB, chain(shoulder, move(side * x, y, z), rotZ(side * rz)), [w * 1.9, h, w * 1.9], MAT.crystal));

            if (!L && s.boulder) part(M.rock, mul(hand, move(0, -0.34, 0.06)), [0.34, 0.34, 0.34], MAT.slag, { rust: 0 });
        }
        raster.outline();
    }

    // Spinning boulder and scrap frames, drawn once at load
    function rockFrames(mesh, mat, count, size, opts) {
        const frames = Array.from({ length: count }, (_, i) => {
            const r = new Raster(size, 2.4, 1.2);
            r.clear();
            const a = i / count * Math.PI * 2;
            r.draw(mesh, mul(rotX(a), rotZ(0.6)), [1, 1, 1], mat, opts || {});
            r.outline();
            return r.rgba;
        });
        frames.size = size;
        return frames;
    }

    const kit = { mul, move, rotX, rotY, rotZ, chain, chunk, crystal, assembler };
    return { Raster, POSES, drawBoss, rockFrames, M, MAT, kit };
})();

// ===== Behaviour shared by every boss =====
// A boss class adds its own poses, attacks and rules on top of this.
// `level` is a level description such as FOUNDRY_LEVEL at the bottom of this file.
class BossBase {
    constructor(game, x, y, level) {
        this.game = game;
        this.level = level;
        this.text = level.text;
        this.tune = level.tuning;
        this.x = x;
        this.y = y;
        this.facing = Math.PI;      // looking west, at the gate
        this.radius = 38;

        this.state = 'dormant';
        this.timer = 0;
        this.rest = 1.2;
        this.backOff = 0;           // seconds left of stepping back after a close attack
        this.phase = 0;             // 0, 1, 2
        this.hp = this.tune.hitsPerPhase * this.tune.phases;
        this.armored = true;
        this.charges = 0;           // stations solved, not used up yet
        this.lastAttack = '';
        this.defeated = false;
        this.gateState = 'shut';    // shut -> open -> sealed
        this.gateX = game.doors[0].mapX;
        this.entry = { score: game.score, puzzlesSolved: game.puzzlesSolved };

        // Animation
        this.poses = level.poses;
        this.pose = Object.assign({}, this.poses.dormant);
        this.step = 0;
        this.stride = 0;
        this.pace = 4.2;
        this.lift = 0;              // height above the floor, for jumps
        this.armorShown = 1;
        this.heat = 0;
        this.glow = 0;
        this.stone = 1;
        this.flash = 0;
        this.collapse = 0;

        this.debris = [];
        this.rings = [];            // glowing warning rings on the floor
        this.shock = null;
        this.shake = 0;
        this.tilt = 0;              // how far the camera looks up at the boss, 0..1
        this.hazardTimer = 0;
        this.pingTimer = 0;

        // Size of the picture the model is drawn into: pixels, tiles, and floor space at the bottom
        this.frame = level.frame || { size: 208, tiles: 3.9, baseline: 0.3 };
        this.raster = new BossModel.Raster(this.frame.size, this.frame.tiles, this.frame.baseline);
        this.frameTimer = 0;
        this.redraw = true;
    }

    // ---------- Each boss fills these in ----------

    updateAttacks() { return true; }    // projectiles and so on; false when the level was rebuilt
    addExtras() {}                      // extra sprites
    drawModel() {}                      // draw the monster into this.raster
    get reagent() { return null; }      // { label, color, flash } for the sprayer, or null for NaOH
    get status() { return { text: '', good: false }; }
    minimapSpots() { return []; }       // { x, y, color } in tiles

    // Where the teleporter to the next floor appears once the boss is beaten
    exitSpot() { return { mapX: this.level.exit[0], mapY: this.level.exit[1] }; }

    // ---------- Helpers ----------

    get awake() { return this.state !== 'dormant'; }
    get dead() { return this.state === 'dying' || this.state === 'dead'; }

    distToPlayer() {
        return Math.hypot(this.game.player.x - this.x, this.game.player.y - this.y) / this.game.TILE_SIZE;
    }

    angleToPlayer() {
        return Math.atan2(this.game.player.y - this.y, this.game.player.x - this.x);
    }

    enter(state, time = 0) {
        this.state = state;
        this.timer = time;
        this.fired = false;
    }

    rumble(freqs, gap = 140, length = 420, volume = 0.09) {
        freqs.forEach((f, i) => setTimeout(() => this.game.playSound(f, length, 'sawtooth', volume), i * gap));
    }

    turnTowards(angle, rate, dt) {
        let diff = angle - this.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facing += Math.max(-rate * dt, Math.min(rate * dt, diff));
    }

    // The boss is wider than a tile, so test a grid of points and not only the corners
    blocked(x, y, r = this.radius) {
        const g = this.game;
        for (const ox of [-r, 0, r]) {
            for (const oy of [-r, 0, r]) {
                const mx = Math.floor((x + ox) / g.TILE_SIZE);
                const my = Math.floor((y + oy) / g.TILE_SIZE);
                if (!this.tileOpen(mx, my)) return true;
            }
        }
        return false;
    }

    // He stays on the arena floor: not in the gate, the entry hall or the station alcoves
    tileOpen(mx, my) {
        const g = this.game;
        return my >= 0 && my < g.MAP_HEIGHT && mx > this.gateX && mx < g.MAP_WIDTH
            && g.map[my][mx] === 0 && g.floorMap[my][mx] !== this.level.ledgeFloor;
    }

    clearPath(x1, y1, x2, y2) {
        const d = Math.hypot(x2 - x1, y2 - y1);
        const n = Math.ceil(d / 24);
        for (let i = 1; i <= n; i++) if (this.blocked(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n)) return false;
        return true;
    }

    // Next point to walk to: straight at the player when possible, otherwise around the pillars
    steerPoint() {
        const g = this.game;
        const T = g.TILE_SIZE;
        const { x: px, y: py } = g.player;
        if (this.clearPath(this.x, this.y, px, py)) return { x: px, y: py };

        const W = g.MAP_WIDTH, H = g.MAP_HEIGHT;
        const stand = (x, y) => !this.blocked((x + 0.5) * T, (y + 0.5) * T);
        // Start the search from the standable tile closest to the player
        let goal = -1, best = Infinity;
        const ok = new Uint8Array(W * H);
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                if (!stand(x, y)) continue;
                ok[y * W + x] = 1;
                const d = Math.hypot((x + 0.5) * T - px, (y + 0.5) * T - py);
                if (d < best) { best = d; goal = y * W + x; }
            }
        }
        if (goal < 0) return null;
        const dist = new Int16Array(W * H).fill(-1);
        const queue = [goal];
        dist[goal] = 0;
        for (let q = 0; q < queue.length; q++) {
            const c = queue[q];
            for (const n of [c - 1, c + 1, c - W, c + W]) {
                if (ok[n] && dist[n] < 0) { dist[n] = dist[c] + 1; queue.push(n); }
            }
        }
        // Head for the furthest tile on the route that can be reached in a straight line
        const bx = Math.floor(this.x / T), by = Math.floor(this.y / T);
        let pick = null, low = Infinity;
        for (let y = by - 4; y <= by + 4; y++) {
            for (let x = bx - 4; x <= bx + 4; x++) {
                if (x < 0 || y < 0 || x >= W || y >= H) continue;
                const d = dist[y * W + x];
                if (d < 0 || d >= low) continue;
                const tx = (x + 0.5) * T, ty = (y + 0.5) * T;
                if (this.clearPath(this.x, this.y, tx, ty)) { low = d; pick = { x: tx, y: ty }; }
            }
        }
        return pick;
    }

    walkStep(angle, speed, dt) {
        const step = speed * this.game.TILE_SIZE * dt;
        const nx = this.x + Math.cos(angle) * step;
        const ny = this.y + Math.sin(angle) * step;
        let moved = false;
        if (!this.blocked(nx, this.y)) { this.x = nx; moved = true; }
        if (!this.blocked(this.x, ny)) { this.y = ny; moved = true; }
        return moved;
    }

    // Returns false when the hit ended the attempt (the level has been rebuilt)
    hurtPlayer(damage, message, knockAngle = null) {
        const g = this.game;
        if (!g.godMode) {
            g.player.health = Math.max(0, g.player.health - damage);
            g.showTemporaryMessage(message, '#ff6b6b');
        }
        g.damageFlash = 0.85;
        g.setFaceMood('ouch', 1.4);
        g.playSound(130, 260, 'sawtooth', 0.09);
        if (knockAngle !== null) {
            for (let i = 0; i < 9; i++) {
                const nx = g.player.x + Math.cos(knockAngle) * 9;
                const ny = g.player.y + Math.sin(knockAngle) * 9;
                if (!g.checkGridCollision(nx, g.player.y, 14)) g.player.x = nx;
                if (!g.checkGridCollision(g.player.x, ny, 14)) g.player.y = ny;
            }
        }
        g.handleHealthDepleted();
        return g.boss === this;
    }

    scatter(frames, count, height, power, x = this.x, y = this.y) {
        for (let i = 0; i < count && this.debris.length < 70; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = (0.6 + Math.random()) * power;
            this.debris.push({
                x: x / 64 + Math.cos(a) * 0.3, y: y / 64 + Math.sin(a) * 0.3, z: height * (0.5 + Math.random() * 0.7),
                vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1 + Math.random() * 2.4,
                size: 0.16 + Math.random() * 0.24, life: 1.4 + Math.random() * 0.8, spin: Math.random() * 8, frames
            });
        }
    }

    // Is the player's shot on target?
    aimedAt() {
        const g = this.game;
        if (!this.awake || this.dead) return false;
        const dist = this.distToPlayer();
        if (dist > this.tune.zapRange) return false;
        let diff = this.angleToPlayer() + Math.PI - g.player.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const halfWidth = Math.atan2(0.85, Math.max(0.6, dist));
        if (Math.abs(diff) > Math.max(0.12, halfWidth)) return false;
        return g.hasLineOfSight(g.player.x, g.player.y, this.x, this.y);
    }

    // Small bright drops flying off the side that faces the player
    spray(count, tex) {
        const a = this.angleToPlayer();
        for (let i = 0; i < count && this.debris.length < 70; i++) {
            const b = a + (Math.random() - 0.5) * 1.8;
            this.debris.push({
                x: this.x / 64 + Math.cos(a) * 0.55, y: this.y / 64 + Math.sin(a) * 0.55, z: 0.9 + Math.random() * 0.8,
                vx: Math.cos(b) * 1.3, vy: Math.sin(b) * 1.3, vz: 0.6 + Math.random() * 1.6,
                size: 0.1 + Math.random() * 0.1, life: 0.6, tex
            });
        }
    }

    // A hit on the unprotected body
    hurtBoss(tex) {
        const g = this.game;
        this.hp--;
        this.flash = 1;
        g.score += this.tune.scoreHit;
        g.playSound(300 + Math.random() * 60, 90, 'square', 0.06);
        this.spray(4, tex);
        const phaseFloor = this.tune.hitsPerPhase * (this.tune.phases - 1 - this.phase);
        if (this.hp <= 0) this.die();
        else if (this.hp <= phaseFloor) this.nextPhase();
    }

    clearAttacks() {
        this.rings = [];
        this.shock = null;
        this.lift = 0;
    }

    endAttack() {
        this.rest = this.tune.restTime[this.phase];
        this.enter('chase');
    }

    dropHealthPack() {
        const spot = this.level.healthSpots[this.phase - 1];
        if (spot) this.game.items.push({ mapX: spot[0], mapY: spot[1], type: 'health', value: this.tune.phaseHealthPack });
    }

    die() {
        const g = this.game;
        this.hp = 0;
        this.clearAttacks();
        this.enter('dying', 4.4);
        this.shake = 1;
        g.score += this.tune.scoreWin;
        g.setFaceMood('grin', 5);
        g.showTemporaryMessage(this.text.victory, '#ffd700');
        this.rumble([140, 110, 85, 65, 50, 40], 260, 600, 0.1);
    }

    // The player ran out of health: rebuild the level and try again from the gate
    playerDefeated() {
        const g = this.game;
        g.score = this.entry.score;
        g.puzzlesSolved = this.entry.puzzlesSolved;
        g.player.health = g.player.maxHealth;
        g.generateLevel(g.currentFloor);
        g.triggerScreenMelt('#3b0a0a');
        g.playSound(220, 300, 'sawtooth', 0.07);
        setTimeout(() => g.playSound(110, 500, 'sawtooth', 0.07), 200);
        g.showTemporaryMessage(this.text.defeat, '#ff6b6b');
    }

    // ---------- Update ----------

    // Timers, floor hazards and flying things. Returns false when the level was rebuilt
    beginUpdate(dt) {
        this.timer -= dt;
        this.shake = Math.max(0, this.shake - dt * 1.3);
        this.flash = Math.max(0, this.flash - dt * 9);
        this.pingTimer = Math.max(0, this.pingTimer - dt);
        this.updateGate();
        this.updateDebris(dt);
        return this.updateHazard(dt) && this.updateAttacks(dt) && this.updateShock(dt);
    }

    // Walking after the player, and stepping back after a close attack. Returns the stride
    chase(dt, dist, aim) {
        const point = this.steerPoint();
        const go = point && dist > 2.2; // stop short, so the player can still see the boss
        if (this.backOff > 0) {
            // Without this the boss can pin the player in a corner for good
            this.backOff -= dt;
            this.turnTowards(aim, 3.2, dt);
            return dist < 4.5 && this.walkStep(aim + Math.PI, 2.4, dt) ? -1 : 0;
        }
        const heading = go ? Math.atan2(point.y - this.y, point.x - this.x) : aim;
        this.turnTowards(heading, 3.2, dt);
        return go && this.walkStep(heading, this.tune.walkSpeed[this.phase], dt) ? 1 : 0;
    }

    // Falling to pieces, then handing over to the win screen or the teleporter
    updateDying(dt) {
        this.shake = Math.max(this.shake, this.timer > 1.6 ? 0.35 : 0);
        if (this.timer < 3.5) this.collapse += dt;
        if (this.timer <= 0) { this.enter('dead'); this.defeated = true; }
    }

    ease(v, to, rate, dt) { return v + (to - v) * Math.min(1, dt * rate); }

    animate(dt, target, poseSpeed, stride) {
        const g = this.game;
        const dist = this.distToPlayer();
        // Ease every joint towards the target pose
        const k = 1 - Math.exp(-poseSpeed * dt);
        for (const key in target) this.pose[key] += (target[key] - this.pose[key]) * k;
        if (this.state === 'stunned') this.pose.sway = Math.sin(performance.now() * 0.006) * 0.12;
        this.stride = this.ease(this.stride, stride, 7, dt);

        // Heavy footsteps
        const before = Math.floor(this.step / Math.PI);
        this.step += dt * this.pace * this.stride;
        if (Math.floor(this.step / Math.PI) !== before && Math.abs(this.stride) > 0.4) {
            g.playSound(52, 130, 'square', Math.max(0.02, 0.09 - dist * 0.008));
            this.shake = Math.max(this.shake, Math.max(0, 0.34 - dist * 0.04));
        }

        const asleep = this.state === 'dormant';
        const inFront = Math.cos(this.angleToPlayer() + Math.PI - g.player.angle) > 0.35;
        const loom = inFront && !asleep && this.collapse < 0.8 ? Math.max(0, Math.min(1, (6.5 - dist) / 4.5)) : 0;
        this.tilt = this.ease(this.tilt, loom, 3, dt);
        this.stone = this.ease(this.stone, asleep ? 1 : 0, 2.2, dt);
        this.glow = this.ease(this.glow, asleep ? 0 : this.dead ? 0.1 : 0.85 + Math.sin(performance.now() * 0.006) * 0.15, this.dead ? 1 : 4, dt);
        this.armorShown = this.ease(this.armorShown, this.armored ? 1 : 0, this.armored ? 3 : 12, dt);

        // The model is redrawn 30 times a second, which is plenty and saves work on phones
        this.frameTimer += dt;
        if (this.frameTimer >= 1 / 30) { this.frameTimer = 0; this.redraw = true; }
    }

    updateShock(dt) {
        const s = this.shock;
        if (!s) return true;
        const g = this.game;
        s.r += dt * 8.5;
        const d = this.distToPlayer();
        if (!s.hit && d <= s.r && d <= s.max) {
            s.hit = true;
            if (g.hasLineOfSight(this.x, this.y, g.player.x, g.player.y)
                && !this.hurtPlayer(s.damage, s.message, this.angleToPlayer())) return false;
        }
        if (s.r > s.max) this.shock = null;
        return true;
    }

    updateHazard(dt) {
        const g = this.game;
        this.hazardTimer = Math.max(0, this.hazardTimer - dt);
        const mx = Math.floor(g.player.x / g.TILE_SIZE);
        const my = Math.floor(g.player.y / g.TILE_SIZE);
        if (this.hazardTimer > 0 || this.dead || g.floorMap[my][mx] !== this.level.hazardFloor) return true;
        this.hazardTimer = this.tune.hazardTick;
        return this.hurtPlayer(this.tune.hazardDamage, this.text.hazard(this.tune.hazardDamage));
    }

    updateDebris(dt) {
        for (const d of this.debris) {
            d.life -= dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.z += d.vz * dt;
            d.vz -= 7 * dt;
            if (d.z < 0) { d.z = 0; d.vz *= -0.35; d.vx *= 0.5; d.vy *= 0.5; }
            d.spin += dt * 7;
        }
        this.debris = this.debris.filter(d => d.life > 0);
    }

    // The gate opens as the player walks up, then slams shut behind them
    updateGate() {
        const g = this.game;
        const px = g.player.x / g.TILE_SIZE;
        const py = g.player.y / g.TILE_SIZE;
        if (this.gateState === 'shut' && g.doors.some(d => Math.hypot(d.mapX + 0.5 - px, d.mapY + 0.5 - py) < 3.4)) {
            this.gateState = 'open';
            g.doors.forEach(d => { d.locked = false; });
            this.rumble([60, 50, 60], 260, 420, 0.07);
            g.showTemporaryMessage(this.text.gateOpen, '#fb923c');
        } else if (this.gateState === 'open' && px > this.gateX + 2) {
            this.gateState = 'sealed';
            g.doors.forEach(d => { d.locked = true; d.openProgress = 0; });
            this.shake = 0.7;
            this.rumble([45], 0, 500, 0.12);
            this.enter('waking', 2.6);
            g.showTemporaryMessage(this.text.wake, '#ff6b6b');
        }
    }

    // ---------- Drawing ----------

    // Adds everything the boss owns to the raycaster's sprite list
    addSprites(sprites, posX, posY) {
        const g = this.game;
        const add = (x, y, z, scale, tex, texSize, bright) => sprites.push({
            x, y, z, scale, tex, texSize, bright, distSq: (x - posX) ** 2 + (y - posY) ** 2
        });
        const bx = this.x / g.TILE_SIZE;
        const by = this.y / g.TILE_SIZE;
        const now = performance.now();

        if (this.redraw) {
            this.redraw = false;
            const dist = Math.max(1, Math.hypot(posX - bx, posY - by));
            const yaw = Math.atan2(posY - by, posX - bx) - this.facing;
            this.drawModel(yaw, -Math.min(0.3, 0.55 / dist)); // seen from below, more so up close
        }
        const jitter = this.state === 'dying' && this.collapse < 0.6 ? Math.sin(now * 0.09) * 0.04 : 0;
        add(bx + jitter, by, this.floorZ(bx, by) - this.frame.baseline + this.lift, this.frame.tiles, this.raster.rgba, this.frame.size, 0.55);

        for (const d of this.debris) {
            if (d.tex) add(d.x, d.y, d.z, d.size, g.textureData[d.tex], 64, 0.9);
            else add(d.x, d.y, d.z - 0.03, d.size, d.frames[Math.floor(d.spin) & 7], d.frames.size, 0.5);
        }
        for (const r of this.rings) this.addRing(add, r.x, r.y, r.r, r.dots, 0.17, 0.03);
        if (this.shock) {
            this.addRing(add, bx, by, this.shock.r, 30, 0.42, 0.02);
            this.addRing(add, bx, by, this.shock.r * 0.8, 20, 0.26, 0.12);
        }
        this.addExtras(add, now);
    }

    floorZ(x, y) { return this.game.getTileElevation(Math.floor(x), Math.floor(y)); }

    addRing(add, cx, cy, r, dots, size, lift) {
        const g = this.game;
        const now = performance.now();
        const tex = g.textureData[this.level.emberTexture];
        for (let i = 0; i < dots; i++) {
            const a = i / dots * Math.PI * 2 + now * 0.0008;
            const x = cx + Math.cos(a) * r;
            const y = cy + Math.sin(a) * r;
            const tile = g.map[Math.floor(y)] && g.map[Math.floor(y)][Math.floor(x)];
            if (tile === 0) add(x, y, this.floorZ(x, y) + lift + Math.sin(now * 0.012 + i * 2) * 0.03, size, tex, 64, 1);
        }
    }

    renderBanner(ctx, canvas) {
        if (!this.awake || this.dead || this.game.currentPuzzle) return;
        const theme = this.level.theme;
        // Off to the left so it never hides his face. On narrow screens it goes under the minimap
        const narrow = canvas.width < 600;
        const short = !narrow && canvas.height < 400; // phone held sideways: stay above the joystick
        const w = narrow ? canvas.width - 28 : short ? 190 : Math.min(340, canvas.width * 0.27);
        const x = 14;
        const y = narrow ? 172 : short ? 46 : 96;
        const cx = x + w / 2;

        ctx.fillStyle = theme.panel;
        ctx.fillRect(x, y, w, 58);
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, 58);

        ctx.textAlign = 'center';
        ctx.fillStyle = theme.title;
        ctx.font = 'bold 14px Courier New, monospace';
        const title = w < 340 ? this.text.bossName : `${this.text.bossName}, ${this.text.bossTitle}`;
        ctx.fillText(title, cx, y + 17);

        // Health bar in three parts, one per phase. The current part is rust red while the shell is up
        const phases = this.tune.phases;
        const gap = 4;
        const bw = (w - 24 - gap * (phases - 1)) / phases;
        for (let i = 0; i < phases; i++) {
            const bx = x + 12 + i * (bw + gap);
            const fill = Math.max(0, Math.min(1, (this.hp - i * this.tune.hitsPerPhase) / this.tune.hitsPerPhase));
            const current = i === phases - 1 - this.phase;
            ctx.fillStyle = '#1b1012';
            ctx.fillRect(bx, y + 24, bw, 12);
            ctx.fillStyle = current && !this.armored ? theme.good : current ? theme.bar : theme.barDim;
            ctx.fillRect(bx, y + 24, bw * fill, 12);
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, y + 24, bw, 12);
        }

        const status = this.status;
        ctx.fillStyle = status.good ? theme.good : theme.text;
        ctx.font = 'bold 11px Courier New, monospace';
        ctx.fillText(status.text, cx, y + 51, w - 20);
        ctx.textAlign = 'left';
    }
}

// ===== Ferrum Rex =====
class FoundryBoss extends BossBase {
    constructor(game, x, y, level) {
        super(game, x, y, level);
        this.rust = 1;
        this.boulderInHand = false;
        this.boulders = [];
        if (!FoundryBoss.rocks) {
            FoundryBoss.rocks = BossModel.rockFrames(BossModel.M.rock, BossModel.MAT.slag, 8, 48);
            FoundryBoss.scrap = BossModel.rockFrames(BossModel.M.plateB, BossModel.MAT.ore, 8, 24);
            FoundryBoss.steel = BossModel.rockFrames(BossModel.M.plateC, BossModel.MAT.iron, 8, 24);
        }
    }

    get acidReady() { return !this.dead && (this.charges > 0 || !this.armored); }
    get reagent() { return this.acidReady ? { label: 'HCl', color: '#d4ee3a', flash: '#f4ff9a' } : null; }

    get status() {
        const t = this.text;
        const text = this.state === 'rerust' ? t.statusRerust
            : this.armored ? (this.charges > 0 ? t.statusAcid : t.statusArmored)
            : this.state === 'stunned' ? t.statusStunned : t.statusBare;
        return { text, good: this.acidReady };
    }

    // ---------- Events from the game ----------

    onStationSolved() {
        this.charges++;
        this.game.showTemporaryMessage(this.charges > 1 ? this.text.acidStored(this.charges) : this.text.acidLoaded, '#d4ee3a');
    }

    // Called when the player fires. Returns true when the shot landed on the boss.
    tryHit() {
        const g = this.game;
        if (!this.aimedAt()) return false;

        if (this.state === 'waking' || this.state === 'rerust') {
            g.playSound(1400, 60, 'square', 0.04);
            return true;
        }

        if (this.armored) {
            if (this.charges > 0) this.strip();
            else {
                g.playSound(1700, 70, 'square', 0.05);
                setTimeout(() => g.playSound(1150, 120, 'triangle', 0.05), 40);
                if (this.pingTimer <= 0) {
                    this.pingTimer = 3;
                    g.showTemporaryMessage(this.text.ping, '#94a3b8');
                }
            }
            return true;
        }

        this.hurtBoss('acidDrop');
        return true;
    }

    strip() {
        const g = this.game;
        this.charges--;
        this.armored = false;
        this.flash = 1;
        this.shake = Math.max(this.shake, 0.5);
        g.score += this.tune.scoreStrip;
        this.scatter(FoundryBoss.scrap, 22, 1.4, 1.6);
        this.spray(12, 'acidDrop');
        this.rumble([210, 160, 120], 90, 260);
        this.boulderInHand = false;
        this.enter('stunned', 1.3);
        g.setFaceMood('grin', 2);
        g.showTemporaryMessage(this.text.stripped, '#d4ee3a');
    }

    nextPhase() {
        const g = this.game;
        this.phase++;
        this.clearAttacks();
        this.boulderInHand = false;
        this.shake = 0.8;
        this.enter('rerust', 2.4);
        this.rumble([95, 80, 65, 50], 170, 520);
        g.showTemporaryMessage(this.text.rerust, '#fb923c');
        this.dropHealthPack(); // help the player recover between phases
        if (this.phase === 2) setTimeout(() => { if (g.boss === this && !this.dead) g.showTemporaryMessage(this.text.enraged, '#ff6b6b'); }, 2700);
    }

    die() {
        super.die();
        this.boulders = [];
        this.boulderInHand = false;
        this.scatter(FoundryBoss.steel, 16, 1.6, 1.4);
    }

    // ---------- Update ----------

    update(dt) {
        const g = this.game;
        const tune = this.tune;
        if (!this.beginUpdate(dt)) return;

        const dist = this.distToPlayer();
        const aim = this.angleToPlayer();
        let target = this.poses.walk;
        let poseSpeed = 6;
        let stride = 0;

        switch (this.state) {
            case 'dormant':
                target = this.poses.dormant;
                break;

            case 'waking':
                target = this.timer > 1.5 ? this.poses.dormant : this.poses.roar;
                poseSpeed = 4;
                if (this.timer <= 1.5 && !this.fired) {
                    this.fired = true;
                    this.shake = 1;
                    this.rumble([90, 70, 110, 60, 45], 160, 600, 0.11);
                }
                if (this.timer <= 0) this.enter('chase');
                break;

            case 'chase':
                this.rest -= dt;
                stride = this.chase(dt, dist, aim);
                if (this.rest <= 0) this.chooseAttack(dist, aim);
                break;

            case 'slamUp':
                target = this.poses.slamUp;
                poseSpeed = 7;
                this.turnTowards(aim, 1.6, dt);
                if (this.timer <= 0) {
                    this.enter('slamDown', 0.75);
                    this.rings = [];
                    this.shock = { r: 0.3, hit: false, max: tune.slamRadius, damage: tune.slamDamage, message: this.text.slam(tune.slamDamage) };
                    this.shake = 1;
                    this.rumble([60, 45], 60, 420, 0.12);
                    this.scatter(FoundryBoss.rocks, 7, 0.2, 1.8);
                }
                break;

            case 'slamDown':
                target = this.poses.slamDown;
                poseSpeed = 22;
                if (this.timer <= 0) { this.endAttack(); this.backOff = 1.1; }
                break;

            case 'throwUp':
                target = this.poses.throwUp;
                poseSpeed = 7;
                this.turnTowards(aim, 3, dt);
                if (this.timer <= 0) {
                    this.throwBoulders();
                    this.boulderInHand = false;
                    this.enter('throwDown', 0.55);
                }
                break;

            case 'throwDown':
                target = this.poses.throwDown;
                poseSpeed = 18;
                if (this.timer <= 0) this.endAttack();
                break;

            case 'chargeReady':
                target = this.poses.chargeReady;
                poseSpeed = 8;
                // He locks his direction just before he goes: that is the moment to sidestep
                if (this.timer > 0.3) this.turnTowards(aim, 3.4, dt);
                if (this.timer <= 0) {
                    this.enter('charge', tune.chargeRange / tune.chargeSpeed); // a short rush, not a run across the room
                    this.rumble([75, 95], 120, 380, 0.1);
                }
                break;

            case 'charge': {
                target = this.poses.charge;
                poseSpeed = 14;
                stride = 1.25;
                const ox = this.x, oy = this.y;
                const step = tune.chargeSpeed * g.TILE_SIZE * dt;
                const nx = ox + Math.cos(this.facing) * step;
                const ny = oy + Math.sin(this.facing) * step;
                if (this.blocked(nx, ny)) {
                    this.shake = 1;
                    this.rumble([55, 40], 70, 420, 0.12);
                    this.scatter(FoundryBoss.rocks, 9, 1.2, 1.5);
                    if (!this.armored || this.charges > 0) g.showTemporaryMessage(this.text.stunned, '#ffd700');
                    this.enter('stunned', tune.stunTime);
                } else {
                    this.x = nx;
                    this.y = ny;
                    if (!this.fired && dist < 1.3) {
                        this.fired = true;
                        if (!this.hurtPlayer(tune.chargeDamage, this.text.charge(tune.chargeDamage), this.facing + (Math.random() < 0.5 ? 1 : -1))) return;
                    }
                    if (this.timer <= 0) this.endAttack();
                }
                break;
            }

            case 'stunned':
                target = this.poses.stunned;
                poseSpeed = 8;
                if (this.timer <= 0) this.endAttack();
                break;

            case 'rerust':
                target = this.poses.roar;
                poseSpeed = 5;
                if (this.timer < 1.7) this.armored = true;
                if (this.timer <= 0) this.endAttack();
                break;

            case 'dying':
                target = this.poses.stunned;
                poseSpeed = 5;
                this.updateDying(dt);
                break;

            case 'dead':
                target = this.poses.stunned;
                break;
        }

        this.pace = this.state === 'charge' ? 13 : 4.2 + this.phase * 0.9;
        this.animate(dt, target, poseSpeed, stride);
        this.rust = this.ease(this.rust, this.armored ? 0.75 : 0.06, 4, dt);
        this.heat = this.ease(this.heat, this.dead ? 0 : [0, 0.22, 0.85][this.phase], 1.4, dt);
    }

    chooseAttack(dist, aim) {
        const g = this.game;
        const tune = this.tune;
        if (dist < tune.slamTrigger) {
            this.enter('slamUp', tune.slamWindup);
            this.rings.push({ x: this.x / 64, y: this.y / 64, r: tune.slamRadius, dots: 22 });
            this.rumble([120, 150], 200, 380, 0.07);
            return;
        }
        if (!g.hasLineOfSight(this.x, this.y, g.player.x, g.player.y)) {
            this.rest = 0.4; // keep walking until he can see the player
            return;
        }
        const canCharge = this.phase > 0 && dist > 2.6 && dist < tune.chargeRange + 1 && this.lastAttack !== 'charge'
            && this.clearPath(this.x, this.y, this.x + Math.cos(aim) * 110, this.y + Math.sin(aim) * 110);
        if (canCharge && Math.random() < (this.phase === 2 ? 0.75 : 0.5)) {
            this.lastAttack = 'charge';
            this.enter('chargeReady', tune.chargeWindup);
            this.rumble([70, 100, 140], 180, 300, 0.08);
        } else {
            this.lastAttack = 'throw';
            this.boulderInHand = true;
            this.enter('throwUp', 0.95);
            this.rumble([80, 110], 160, 260, 0.06);
        }
    }

    throwBoulders() {
        const g = this.game;
        const T = g.TILE_SIZE;
        const n = this.tune.boulders[this.phase];
        const aim = this.angleToPlayer();
        const dist = Math.max(1, this.distToPlayer());
        for (let i = 0; i < n; i++) {
            const side = (i - (n - 1) / 2) * 2.0;   // spread sideways so there are gaps to stand in
            const tx = g.player.x / T - Math.sin(aim) * side;
            const ty = g.player.y / T + Math.cos(aim) * side;
            const sx = this.x / T + Math.cos(aim) * 0.7;
            const sy = this.y / T + Math.sin(aim) * 0.7;
            const time = Math.max(0.75, Math.hypot(tx - sx, ty - sy) / this.tune.boulderSpeed);
            const ring = { x: tx, y: ty, r: this.tune.boulderSplash, dots: 10 };
            this.rings.push(ring);
            this.boulders.push({ sx, sy, x: sx, y: sy, z: 2.2, vx: (tx - sx) / time, vy: (ty - sy) / time, t: 0, time, arc: 0.5 + dist * 0.09, ring, spin: Math.random() * 8 });
        }
        g.playSound(180, 200, 'sawtooth', 0.07);
    }

    updateAttacks(dt) {
        const g = this.game;
        const T = g.TILE_SIZE;
        for (let i = this.boulders.length - 1; i >= 0; i--) {
            const b = this.boulders[i];
            b.t += dt;
            b.spin += dt * 9;
            const k = Math.min(1, b.t / b.time);
            b.x = b.sx + b.vx * b.t;
            b.y = b.sy + b.vy * b.t;
            b.z = 2.2 * (1 - k) + Math.sin(k * Math.PI) * b.arc;
            const mx = Math.floor(b.x), my = Math.floor(b.y);
            const solid = mx < 0 || my < 0 || mx >= g.MAP_WIDTH || my >= g.MAP_HEIGHT || g.map[my][mx] === 1 || g.map[my][mx] === 2;
            if (k < 1 && !solid) continue;

            this.boulders.splice(i, 1);
            this.rings = this.rings.filter(r => r !== b.ring);
            this.scatter(FoundryBoss.rocks, 6, 0.3, 1.5, b.x * T, b.y * T);
            const d = Math.hypot(g.player.x / T - b.x, g.player.y / T - b.y);
            this.shake = Math.max(this.shake, 0.5 - d * 0.06);
            g.playSound(70, 260, 'sawtooth', Math.max(0.02, 0.09 - d * 0.01));
            if (!solid && d < this.tune.boulderSplash) {
                if (!this.hurtPlayer(this.tune.boulderDamage, this.text.boulder(this.tune.boulderDamage))) return false;
            }
        }
        return true;
    }

    drawModel(yaw, pitch) {
        BossModel.drawBoss(this.raster, {
            pose: this.pose, step: this.step, stride: this.stride, yaw, pitch,
            armor: this.armorShown, rust: this.rust, heat: this.heat, glow: this.glow,
            stone: this.stone, flash: this.flash * 0.35, collapse: this.collapse, boulder: this.boulderInHand
        });
    }

    addExtras(add) {
        for (const b of this.boulders) add(b.x, b.y, b.z - 0.3, 0.8, FoundryBoss.rocks[Math.floor(b.spin) & 7], 48, 0.6);
    }
}

// Everything game.js needs to build and run this level
const FOUNDRY_LEVEL = {
    BossClass: FoundryBoss,
    text: FOUNDRY_TEXT,
    tuning: FOUNDRY_TUNING,
    puzzles: FOUNDRY_PUZZLES,
    map: FOUNDRY_MAP,
    stations: FOUNDRY_STATIONS,
    poses: BossModel.POSES,
    ceilingHeight: 3.6,
    // Floor and wall numbers in game.js, by map character
    floors: { '~': 7, '+': 8, S: 8, other: 6 },
    walls: { '%': 5, other: 4 },
    ledgeFloor: 8,      // raised plates: the boss stays off them
    hazardFloor: 7,     // hurts the player
    ceilingTexture: 'foundryCeiling',
    emberTexture: 'ember',
    exit: [17, 11],
    healthSpots: [[10, 8], [24, 14]],   // one pack after each of the first two phases
    theme: { panel: 'rgba(24, 8, 6, 0.84)', border: '#fb923c', title: '#ffe4c4', text: '#fdba74', good: '#d4ee3a', bar: '#c2502c', barDim: '#7f1d1d' }
};
