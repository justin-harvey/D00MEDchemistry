/*
 * THE GEODE: second boss level for DOOM Chemistry. Needs boss.js, which holds the shared
 * boss code (BossModel for 3D drawing, BossBase for movement, the gate and the health bar).
 *
 * The chemistry behind the fight is the Mohs hardness scale: a mineral can only be scratched
 * by a harder one. Mohstrosity grows a shell of a different mineral in each phase:
 *       calcite (3)  ->  quartz (7)  ->  corundum (9)
 * Solving a station makes three crystals grow in the cave. Only one of them is harder than
 * the shell. The player walks into a crystal to load the sprayer with its grit.
 */

// ===== Text =====
const GEODE_TEXT = {
    bossName: 'MOHSTROSITY',
    bossTitle: 'THE GEM TITAN',
    wipeTitle: 'THE GEODE',
    start: '{{sparkle}} THE GEODE: the cave is glowing, and something is breathing...',
    portalPrompt: '{{portal}} Ferrum Rex is scrap! Step into the purple teleporter to enter THE GEODE!',
    arrive: '{{sparkle}} Teleported to THE GEODE. Something is breathing in this cave...',
    gateOpen: '{{unlock}} The rock gate grinds open...',
    wake: '{{biohazard}} MOHSTROSITY WAKES! Solve a station to grow crystals!',
    grown: (shell, h) => `{{sparkle}} Crystals grew! Grab one HARDER than ${shell} (${h}).`,
    stored: '{{sparkle}} Station solved! New crystals will grow with his next shell.',
    loaded: (name, h) => `{{bolt}} ${name} grit loaded: hardness ${h}`,
    noGrit: '{{shield}} CLINK! Liquid will not scratch a gem. Solve a station to grow crystals!',
    needCrystal: (shell) => `{{shield}} CLINK! Grab a crystal harder than ${shell} first!`,
    tooSoft: (name, h, shell, sh) => `{{shield}} No scratch! ${name} (${h}) is softer than ${shell} (${sh}).`,
    sameHard: (name, h) => `{{shield}} Barely a mark! It takes something harder than ${name} (${h}).`,
    cracked: (name, h, shell, sh) => `{{bolt}} ${name} (${h}) beats ${shell} (${sh})! Shell shattered! (+200 pts)`,
    regrow: (shell, f, h) => `{{shield}} He grows a new shell: ${shell}, ${f}, hardness ${h}!`,
    spikes: d => `{{biohazard}} Crystal spikes! (-${d} HP) Step off the glowing lines!`,
    shard: d => `{{biohazard}} Gem shard! (-${d} HP) Slip through the gaps!`,
    stomp: d => `{{biohazard}} Stomped! (-${d} HP) Run out of the glowing ring!`,
    hazard: d => `{{flame}} Scalding brine! (-${d} HP) Get out of the pool!`,
    defeat: '{{retry}} Crushed by Mohstrosity! Back to the cave entrance with full health.',
    victory: '{{trophy}} MOHSTROSITY IS GRAVEL! (+2000 pts)',
    statusSolve: 'SOLVE A STATION TO GROW CRYSTALS',
    statusGrab: shell => `GRAB A CRYSTAL HARDER THAN ${shell}`,
    statusCrack: 'RIGHT GRIT: BLAST THE SHELL!',
    statusBare: 'SHELL BROKEN: KEEP BLASTING!',
    statusRegrow: 'CRYSTALLISING...',
    winLine: 'Mohstrosity: ground to gravel'
};

// ===== Difficulty (distances in tiles, times in seconds, speeds in tiles per second) =====
const GEODE_TUNING = {
    phases: 3,              // one mineral shell (and one station) per phase
    shellHits: 6,           // hits with a harder grit to shatter the shell
    hitsPerPhase: 14,       // hits on the bare body after that
    zapRange: 7.5,
    walkSpeed: [1.2, 1.5, 1.8],
    restTime: [1.9, 1.5, 1.15],         // pause between attacks, per phase
    closeRange: 2.7,
    spikeWindup: 1.0, spikeLines: [1, 3, 3], spikeSpread: 0.42, spikeLength: 9, spikeDamage: 16,
    starLines: 9, starLength: 3.2,      // the version he uses when the player is close
    burstWindup: 1.0, shards: [10, 13, 16], shardSpeed: 3.6, shardDamage: 10,
    jumpWindup: 0.7, jumpTime: 1.05, jumpRange: 3.5,    // jumpRange: the furthest he can leap
    stompRadius: 2.2, stompDamage: 20,
    hazardDamage: 5, hazardTick: 0.6,
    scoreStrip: 200, scoreHit: 10, scoreWin: 2000,
    phaseHealthPack: 25
};

// ===== Minerals: hardness on the Mohs scale, formula, and colour =====
const MINERALS = {
    talc: { name: 'Talc', h: 1, f: 'Mg₃Si₄O₁₀(OH)₂', c: [176, 206, 178] },
    gypsum: { name: 'Gypsum', h: 2, f: 'CaSO₄·2H₂O', c: [236, 226, 208] },
    calcite: { name: 'Calcite', h: 3, f: 'CaCO₃', c: [236, 206, 128] },
    fluorite: { name: 'Fluorite', h: 4, f: 'CaF₂', c: [76, 206, 132] },
    apatite: { name: 'Apatite', h: 5, f: 'Ca₅(PO₄)₃F', c: [50, 170, 190] },
    feldspar: { name: 'Feldspar', h: 6, f: 'KAlSi₃O₈', c: [230, 160, 140] },
    quartz: { name: 'Quartz', h: 7, f: 'SiO₂', c: [172, 104, 226] },
    topaz: { name: 'Topaz', h: 8, f: 'Al₂SiO₄F₂', c: [255, 176, 46] },
    corundum: { name: 'Corundum', h: 9, f: 'Al₂O₃', c: [58, 96, 236] },
    diamond: { name: 'Diamond', h: 10, f: 'C', c: [214, 244, 255] }
};
// The shell in each phase, and the three crystals on offer. Exactly one is harder than the shell
const GEODE_PHASES = [
    { shell: 'calcite', offer: ['talc', 'gypsum', 'fluorite'] },
    { shell: 'quartz', offer: ['apatite', 'feldspar', 'topaz'] },
    { shell: 'corundum', offer: ['quartz', 'topaz', 'diamond'] }
];

// ===== Quiz questions: minerals and structure. Each attempt picks 3 of these at random =====
// (The "Lab Note" is shown before the answer, so it must not give the answer away.)
const GEODE_PUZZLES = [
    {
        id: 31,
        type: 'mohs-scale',
        title: '{{scale}} The Mohs Scale',
        question: 'Topaz has a Mohs hardness of 8 and quartz has 7. What happens if you rub them together?',
        options: ['The quartz scratches the topaz', 'The topaz scratches the quartz', 'Neither one is scratched', 'They fuse into one mineral'],
        correct: 1,
        explanation: 'A harder mineral scratches a softer one, so topaz (8) scratches quartz (7).',
        reward: 200,
        funFact: 'Your fingernail is about 2.5 on the Mohs scale.'
    },
    {
        id: 32,
        type: 'allotropes',
        title: '{{atom}} Diamond and Graphite',
        question: 'Diamond and graphite are both pure carbon. Why is diamond so much harder?',
        options: [
            'Its carbon atoms have more protons',
            'It has metal ions between its layers',
            'Each atom is bonded to four others in a 3D network',
            'Its layers are held together by weak forces'
        ],
        correct: 2,
        explanation: 'In diamond, strong covalent bonds run in every direction. Graphite has layers that slide over each other.',
        reward: 220,
        funFact: 'Pencil lead is not lead at all. It is graphite mixed with clay.'
    },
    {
        id: 33,
        type: 'giant-covalent',
        title: '{{microscope}} Inside Quartz',
        question: 'Quartz, SiO₂, melts at about 1700 °C. What type of structure does it have?',
        options: ['Simple molecular', 'Giant metallic', 'Giant ionic', 'Giant covalent'],
        correct: 3,
        explanation: 'Every silicon atom is covalently bonded to four oxygen atoms in one giant network. Melting it means breaking those strong bonds.',
        reward: 220,
        funFact: 'A tiny vibrating quartz crystal keeps time in most watches.'
    },
    {
        id: 34,
        type: 'carbonate-acid',
        title: '{{beaker}} The Fizz Test',
        question: 'Geologists test for calcite, CaCO₃, with a drop of dilute hydrochloric acid. It fizzes. Which gas is released?',
        options: ['Carbon dioxide', 'Hydrogen', 'Chlorine', 'Oxygen'],
        correct: 0,
        explanation: 'Carbonate + acid → salt + water + carbon dioxide: CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂.',
        reward: 200,
        funFact: 'Chalk, limestone and marble are all mostly calcite.'
    },
    {
        id: 35,
        type: 'ionic-formula',
        title: '{{battery}} Ionic Formulas',
        question: 'Fluorite is made of Ca²⁺ and F⁻ ions. What is its formula?',
        options: ['CaF', 'CaF₂', 'Ca₂F', 'Ca₂F₃'],
        correct: 1,
        explanation: 'The charges must cancel out: one Ca²⁺ needs two F⁻, so the formula is CaF₂.',
        reward: 200,
        funFact: 'Fluorite can glow under ultraviolet light. The word "fluorescence" comes from its name.'
    },
    {
        id: 36,
        type: 'gem-colours',
        title: '{{sparkle}} Ruby and Sapphire',
        question: 'Ruby and sapphire are the same mineral, corundum (Al₂O₃). What gives them different colours?',
        options: ['Different numbers of oxygen atoms', 'The size of the crystals', 'Traces of transition metal ions', 'Radioactive aluminium atoms'],
        correct: 2,
        explanation: 'Pure corundum is colourless. A trace of chromium makes ruby red. Iron and titanium make sapphire blue.',
        reward: 240,
        funFact: 'The first working laser, built in 1960, used a ruby crystal.'
    }
];

// ===== Level map =====
//   % cave rock   * amethyst   . cave floor   o agate bowl   ~ scalding brine (hurts)
//   + ledge   G gate   S station   H health pack   P player start   B boss
const GEODE_MAP = [
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%',
    '%%%%%%%%%%%%%%%%%%++S++%%%%%%%%%',
    '%%%%%%%%%%%%%%%%%*+++++*%%%%%%%%',
    '%%%%%%%%%%%%%%%*.........*%%%%%%',
    '%%%%%%%%%%%%%%*..H........*%%%%%',
    '%%%%%%%%%%%%%*~~.........~~*%%%%',
    '%%%%%%%%%%%%*~~...........~~*%%%',
    '%%%%%%%%%%%*~...............~*%%',
    '%%%%%%%%%%%*...**.......**...*%%',
    '%%%%%%%%%%%*.......ooo.......*%%',
    '%%%%%%%%%%%*......ooooo......*%%',
    '%%%%%%.....G.....ooooooo.....++%',
    '%%.........G.....oooBooo.....+S%',
    '%%.........G.....ooooooo.....++%',
    '%%...%%%%%%*......ooooo......*%%',
    '%%...%%%%%%*.......ooo.......*%%',
    '%*....*%%%%*...**.......**...*%%',
    '%......~%%%*~...............~*%%',
    '%.P..H.~%%%%*~~...........~~*%%%',
    '%*.....*%%%%%*~~.........~~*%%%%',
    '%%%...%%%%%%%%*........H..*%%%%%',
    '%%%%%%%%%%%%%%%*.........*%%%%%%',
    '%%%%%%%%%%%%%%%%%*+++++*%%%%%%%%',
    '%%%%%%%%%%%%%%%%%%++S++%%%%%%%%%',
    '%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%'
];
const GEODE_STATIONS = [
    { type: 'microscope', name: 'Polarizing Mineral Scope' },
    { type: 'computer', name: 'X-Ray Diffraction Terminal' },
    { type: 'periodicTable', name: 'Mohs Hardness Kit' }
];
// Where offered crystals can grow (three are picked, spread apart)
const GEODE_CRYSTAL_SPOTS = [[18, 5], [22, 5], [27, 10], [27, 14], [22, 19], [18, 19], [13, 9], [13, 15]];

// ===== 64x64 level textures =====
const GEODE_TEXTURES = (() => {
    const make = (draw) => () => {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        draw(c.getContext('2d'));
        return c;
    };
    const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const speckle = (ctx, r, n, colors) => {
        for (let i = 0; i < n; i++) {
            ctx.fillStyle = colors[Math.floor(r() * colors.length)];
            ctx.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1 + Math.floor(r() * 2), 1);
        }
    };
    // One upright crystal point with a lit side, a dark side and a bright edge
    const point = (ctx, x, y, w, h, [light, mid, dark]) => {
        const shape = (fill, pts) => {
            ctx.fillStyle = fill;
            ctx.beginPath();
            pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
            ctx.fill();
        };
        const top = y - h, neck = y - h * 0.68;
        shape(mid, [[x - w / 2, y], [x - w / 2, neck], [x, top], [x, y]]);
        shape(dark, [[x, y], [x, top], [x + w / 2, neck], [x + w / 2, y]]);
        shape(light, [[x - w / 2, neck], [x, top], [x - w * 0.1, neck + 2]]);
        ctx.fillStyle = light;
        ctx.fillRect(Math.round(x) - 1, Math.round(neck), 1, Math.round(h * 0.62));
    };
    const PURPLE = [['#e9d5ff', '#a855f7', '#5b21b6'], ['#d8b4fe', '#8b3fe0', '#4a1a94'], ['#c4a1f5', '#7535c4', '#3b1478']];

    return {
        // Dark cave rock with small crystals showing through
        geodeRock: make(ctx => {
            const r = rng(1201);
            ctx.fillStyle = '#4a4258';
            ctx.fillRect(0, 0, 64, 64);
            // Rounded lumps, wrapped at the edges so the texture repeats cleanly
            for (let i = 0; i < 26; i++) {
                const x = r() * 64, y = r() * 64, s = 6 + r() * 8;
                const shade = ['#554c66', '#5f5573', '#4d455d', '#62597a'][Math.floor(r() * 4)];
                for (const ox of [-64, 0, 64]) {
                    for (const oy of [-64, 0, 64]) {
                        ctx.fillStyle = '#2b2536';
                        ctx.beginPath(); ctx.arc(x + ox, y + oy + 1.5, s, 0, Math.PI * 2); ctx.fill();
                        ctx.fillStyle = shade;
                        ctx.beginPath(); ctx.arc(x + ox, y + oy, s - 1, 0, Math.PI * 2); ctx.fill();
                    }
                }
            }
            speckle(ctx, r, 420, ['#3a3347', '#6d6386', '#51475f', '#2f2939']);
            for (const [x, y, h] of [[12, 22, 11], [17, 23, 8], [44, 52, 12], [49, 53, 8], [39, 53, 7]]) point(ctx, x, y, 5, h, PURPLE[(x + y) % 3]);
        }),

        // The inside of the geode: packed amethyst points
        amethystWall: make(ctx => {
            const r = rng(808);
            ctx.fillStyle = '#2c1052';
            ctx.fillRect(0, 0, 64, 64);
            for (let row = 0; row < 6; row++) {
                for (let i = 0; i < 7; i++) {
                    const x = i * 10 + (row % 2) * 5 + r() * 3;
                    const y = 18 + row * 11;
                    const h = 15 + r() * 9, w = 8 + r() * 4;
                    const col = PURPLE[Math.floor(r() * 3)];
                    for (const ox of [-64, 0, 64]) for (const oy of [-64, 0]) point(ctx, x + ox, y + oy, w, h, col);
                }
            }
        }),

        geodeFloor: make(ctx => {
            const r = rng(63);
            ctx.fillStyle = '#3d374a';
            ctx.fillRect(0, 0, 64, 64);
            speckle(ctx, r, 700, ['#332d3f', '#494258', '#443b55', '#2c2737']);
            ctx.strokeStyle = '#28222f';
            ctx.lineWidth = 1;
            for (const pts of [[[0, 14], [18, 20], [30, 8], [46, 16], [64, 14]], [[30, 8], [34, 0]], [[18, 20], [14, 42], [28, 52], [34, 64]], [[46, 16], [50, 36], [28, 52]], [[50, 36], [64, 44]], [[0, 44], [14, 42]]]) {
                ctx.beginPath();
                pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.stroke();
            }
            for (let i = 0; i < 9; i++) {
                ctx.fillStyle = i % 2 ? '#a78bfa' : '#5eead4';
                ctx.fillRect(Math.floor(r() * 62), Math.floor(r() * 62), 2, 1);
            }
        }),

        // Polished agate with wavy bands
        geodeBowl: make(ctx => {
            const bands = ['#5a4378', '#7a5c9c', '#9a7fb8', '#6c4f8d', '#4b3766', '#836aa6'];
            for (let y = 0; y < 64; y++) {
                for (let x = 0; x < 64; x++) {
                    const k = Math.PI / 32;
                    const v = y + Math.sin(x * k) * 5 + Math.sin(x * k * 2 + 1) * 2.5;
                    ctx.fillStyle = bands[Math.floor((((v % 64) + 64) % 64) / 64 * 12) % 6];
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }),

        geodeLedge: make(ctx => {
            const r = rng(515);
            ctx.fillStyle = '#6f6488';
            ctx.fillRect(0, 0, 64, 64);
            speckle(ctx, r, 500, ['#625879', '#7d7298', '#574d6b']);
            ctx.fillStyle = '#443b55';
            for (const p of [0, 32]) { ctx.fillRect(p, 0, 1, 64); ctx.fillRect(0, p, 64, 1); }
            ctx.fillStyle = '#5eead4';
            ctx.fillRect(0, 0, 64, 2);
        }),

        // Glowing hot mineral water
        brine: make(ctx => {
            for (let y = 0; y < 64; y++) {
                for (let x = 0; x < 64; x++) {
                    const k = Math.PI / 32;
                    const v = Math.sin(x * k * 2 + Math.sin(y * k * 3) * 1.4) + Math.sin(y * k * 2 + Math.cos(x * k) * 2);
                    ctx.fillStyle = v > 1.2 ? '#d9fff6' : v > 0.4 ? '#5eead4' : v > -0.6 ? '#1fb9ae' : v > -1.3 ? '#128a89' : '#0c5f66';
                    ctx.fillRect(x, y, 1, 1);
                }
            }
        }),

        geodeCeiling: make(ctx => {
            const r = rng(2718);
            ctx.fillStyle = '#211b2c';
            ctx.fillRect(0, 0, 64, 64);
            speckle(ctx, r, 420, ['#1a1523', '#2b2439', '#30283f']);
            for (let i = 0; i < 12; i++) {
                const x = Math.floor(r() * 60), y = Math.floor(r() * 60);
                ctx.fillStyle = ['#7c3aed', '#a78bfa', '#2dd4bf'][i % 3];
                ctx.fillRect(x, y, 2, 2);
                ctx.fillStyle = '#ede9fe';
                ctx.fillRect(x, y, 1, 1);
            }
        }),

        // Small effect sprite: a teal spark
        gemSpark: make(ctx => {
            for (const [r, col] of [[24, '#0f8f8c'], [16, '#5eead4'], [8, '#f0fffc']]) {
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.moveTo(32, 32 - r); ctx.lineTo(32 + r * 0.6, 32); ctx.lineTo(32, 32 + r); ctx.lineTo(32 - r * 0.6, 32);
                ctx.fill();
            }
        })
    };
})();

// ===== The 3D model =====
const GeodeModel = (() => {
    const { mul, move, rotX, rotY, rotZ, chain, chunk, crystal, assembler } = BossModel.kit;
    const M = {
        boulder: chunk(41, 0.7, 0.1), belly: chunk(42, 0.75, 0.1), skull: chunk(43, 0.5, 0.06),
        limbA: chunk(44, 0.7, 0.12), limbB: chunk(45, 0.7, 0.12), fist: chunk(46, 0.55, 0.1),
        foot: chunk(47, 0.5, 0.07), block: chunk(48, 0.25, 0.01), core: chunk(49, 0.9, 0.12),
        gemA: chunk(50, 0.6, 0.2), gemB: chunk(51, 0.6, 0.22), rock: chunk(52, 0.8, 0.2),
        spireA: crystal(53), spireB: crystal(54), spireC: crystal(55)
    };
    const SPIRES = [M.spireA, M.spireB, M.spireC];
    const STONE = { c: [112, 100, 128], shine: 0.2, crack: 0.1 };
    const DARK = { c: [68, 60, 84], shine: 0.25, crack: 0.16 };
    const GLOW = { c: [140, 255, 235], shine: 0, crack: 0, emit: 1 };
    const AMETHYST = { c: [150, 84, 214], shine: 1.2, crack: 0, gem: true };
    const LIGHT = { hot: [150, 255, 238], rim: [190, 255, 245], rimDark: [34, 160, 160], under: [16, 62, 66] };
    const gemMat = (color) => ({ c: color, shine: 1.35, crack: 0, gem: true });

    const pose = (o) => Object.assign({}, BossModel.POSES.walk, { crouch: 0.1, lean: 0.42, armLp: 0.3, armRp: 0.35, armLr: 0.22, armRr: 0.26, armLe: 0.25, armRe: 0.3, head: -0.1 }, o);
    const POSES = {
        dormant: pose({ crouch: 0.4, lean: 1.15, armLp: 0.9, armRp: 0.9, armLr: -0.1, armRr: -0.1, armLe: 1.1, armRe: 1.1, head: 0.7, jaw: 0 }),
        walk: pose({}),
        roar: pose({ crouch: 0.02, lean: -0.15, armLp: 0.5, armRp: 0.5, armLr: 1.25, armRr: 1.25, armLe: 0.6, armRe: 0.6, head: -0.4, jaw: 1 }),
        spikeUp: pose({ crouch: 0.02, lean: -0.15, twist: 0.45, armRp: 2.8, armRr: 0.25, armRe: 0.3, armLp: 0.5, armLr: 0.6, jaw: 0.8 }),
        spikeDown: pose({ crouch: 0.28, lean: 0.8, twist: -0.35, armRp: 0.8, armRr: 0.02, armRe: 0.02, armLp: -0.3, jaw: 0.5 }),
        burstUp: pose({ crouch: 0.32, lean: 0.95, armLp: 1.2, armRp: 1.2, armLr: -0.25, armRr: -0.25, armLe: 1.5, armRe: 1.5, head: 0.3, jaw: 0 }),
        burst: pose({ crouch: 0, lean: -0.3, armLp: 0.4, armRp: 0.4, armLr: 1.5, armRr: 1.5, armLe: 0.1, armRe: 0.1, head: -0.4, jaw: 1 }),
        jumpReady: pose({ crouch: 0.42, lean: 0.8, armLp: -0.5, armRp: -0.5, armLe: 0.3, armRe: 0.3, head: -0.6 }),
        air: pose({ crouch: 0, lean: 0.1, armLp: 2.5, armRp: 2.5, armLr: 0.5, armRr: 0.5, armLe: 0.4, armRe: 0.4, jaw: 1 }),
        land: pose({ crouch: 0.42, lean: 0.75, armLp: 0.7, armRp: 0.7, armLr: 0.35, armRr: 0.35, armLe: 0.1, armRe: 0.1, head: -0.5, jaw: 0.6 }),
        stunned: pose({ crouch: 0.24, lean: 0.6, sway: 0.18, armLe: 0.1, armRe: 0.1, head: 0.4, jaw: 0.5 })
    };

    // s: as for BossModel.drawBoss, with gem (the shell's material) in place of rust
    function draw(raster, s) {
        Object.assign(s, LIGHT);
        const { part, plate } = assembler(raster, s);
        const p = s.pose;
        const grow = 0.55 + 0.45 * s.armor;     // spires shrink when the shell breaks
        const spire = (i, m, w, h, mat) => part(SPIRES[i % 3], m, [w, h, w], mat || s.gem);

        // Short, thick legs
        const hipY = 0.8 - p.crouch + Math.abs(Math.sin(s.step)) * 0.06 * Math.abs(s.stride);
        for (const side of [-1, 1]) {
            const ph = s.step + (side > 0 ? Math.PI : 0);
            const footZ = Math.sin(ph) * 0.3 * s.stride + (side > 0 ? 0.08 : -0.02);
            const footY = 0.13 + Math.max(0, Math.cos(ph)) * 0.18 * Math.abs(s.stride);
            const dy = Math.max(0.12, hipY - footY);
            const reach = Math.min(0.75, Math.hypot(footZ, dy));
            const aim = Math.atan2(footZ, dy);
            const bend = Math.acos(Math.min(1, reach / 2 / 0.38));
            const thigh = chain(move(side * 0.38 + p.sway * 0.4, hipY, -0.06), rotZ(side * 0.14), rotX(-(aim + bend)));
            const shin = chain(thigh, move(0, -0.38, 0), rotX(2 * bend));
            part(M.limbA, mul(thigh, move(0, -0.16, 0)), [0.3, 0.31, 0.32], DARK);
            part(M.limbB, mul(shin, move(0, -0.17, 0)), [0.27, 0.28, 0.28], STONE);
            part(M.foot, move(side * 0.46 + p.sway * 0.1, footY, footZ + 0.06), [0.33, 0.14, 0.38], STONE);
            plate(M.gemA, mul(shin, move(0, -0.04, 0.17)), [0.24, 0.26, 0.17], s.gem);
        }

        // Body: one huge geode, split open at the front
        const hips = chain(move(p.sway * 0.5, hipY, 0), rotZ(-p.sway), rotY(p.twist * 0.4));
        part(M.belly, mul(hips, move(0, 0.12, 0)), [0.52, 0.34, 0.42], DARK);
        const spine = chain(hips, rotX(p.lean), rotY(p.twist * 0.6));
        const chest = mul(spine, move(0, 0.68, 0.02));
        part(M.boulder, chest, [0.88, 0.58, 0.6], STONE);
        part(M.belly, mul(chest, move(0, 0.26, -0.26)), [0.74, 0.42, 0.46], DARK);

        // The glowing heart, ringed with amethyst teeth. The shell covers it
        const heart = mul(chest, move(0, -0.04, 0.54));
        part(M.core, heart, [0.34, 0.32, 0.18], GLOW);
        for (let i = 0; i < 10; i++) {
            const a = i / 10 * Math.PI * 2;
            spire(i, chain(heart, rotZ(a), move(0, 0.32, 0.04), rotX(0.7)), 0.26, 0.32, AMETHYST);
        }
        plate(M.gemA, mul(chest, move(-0.27, -0.04, 0.5)), [0.38, 0.38, 0.2], s.gem);
        plate(M.gemB, mul(chest, move(0.27, -0.06, 0.5)), [0.38, 0.38, 0.2], s.gem);

        // A crown of gem spires on his back
        const spires = [
            [0, 0.42, -0.3, 0.36, 1.05, 0, -0.45], [-0.32, 0.4, -0.28, 0.32, 0.86, 0.38, -0.4], [0.33, 0.4, -0.26, 0.34, 0.92, -0.36, -0.42],
            [-0.6, 0.28, -0.2, 0.26, 0.62, 0.8, -0.3], [0.62, 0.28, -0.2, 0.26, 0.58, -0.82, -0.3],
            [-0.18, 0.3, -0.52, 0.3, 0.7, 0.2, -0.95], [0.2, 0.28, -0.54, 0.28, 0.66, -0.22, -1.0], [0, 0.05, -0.62, 0.26, 0.5, 0, -1.35]
        ];
        spires.forEach(([x, y, z, w, h, rz, rx], i) => spire(i, chain(chest, move(x, y, z), rotZ(rz), rotX(rx)), w * 1.35 * grow, h * grow));

        // Head: a low wedge with one eye slit and an underbite
        const neck = chain(chest, move(0, 0.34, 0.46), rotX(p.head - p.lean * 0.75), rotY(-p.twist * 0.5));
        part(M.skull, mul(neck, move(0, 0.1, 0.06)), [0.29, 0.21, 0.28], DARK, { glow: 0 });
        part(M.block, mul(neck, move(0, 0.12, 0.3)), [0.19, 0.036, 0.06], GLOW);
        part(M.block, chain(neck, move(0, 0.2, 0.3), rotX(0.25)), [0.27, 0.06, 0.12], STONE, { glow: 0 });
        const gape = p.jaw * 0.07;
        part(M.block, mul(neck, move(0, -0.03 - gape * 0.5, 0.25)), [0.12, 0.004 + gape, 0.06], GLOW);
        const jaw = chain(neck, move(0, -0.11 - gape * 2, 0.22), rotX(p.jaw * 0.25));
        part(M.fist, jaw, [0.29, 0.1, 0.23], STONE, { glow: 0 });
        for (const side of [-1, 1]) {
            spire(1, chain(jaw, move(side * 0.19, 0.05, 0.12), rotZ(-side * 0.18)), 0.13, 0.27);
            spire(2, chain(neck, move(side * 0.2, 0.24, 0), rotZ(-side * 0.5), rotX(-0.3)), 0.17, 0.38 * grow);
        }
        spire(0, chain(neck, move(0, 0.27, 0.04), rotX(-0.25)), 0.2, 0.46 * grow);

        // Arms. One ends in a stone fist, the other in a giant crystal mace
        for (const side of [-1, 1]) {
            const L = side < 0;
            const swing = Math.sin(s.step + (L ? 0 : Math.PI)) * 0.3 * s.stride;
            const shoulder = chain(chest, move(side * 0.88, 0.08, 0.05), rotX(-p.lean), rotZ(side * (L ? p.armLr : p.armRr)), rotX(-((L ? p.armLp : p.armRp) + swing)));
            part(M.limbB, shoulder, [0.34, 0.33, 0.34], STONE);
            part(M.limbA, mul(shoulder, move(0, -0.3, 0)), [0.24, 0.34, 0.25], DARK);
            const fore = chain(shoulder, move(0, -0.52, 0), rotX(-(L ? p.armLe : p.armRe)));
            const hand = mul(fore, move(0, -0.56, 0));
            if (L) {
                part(M.limbB, mul(fore, move(0, -0.22, 0)), [0.3, 0.36, 0.31], STONE);
                part(M.fist, hand, [0.36, 0.28, 0.35], DARK);
                for (let k = -1; k <= 1; k++) part(M.block, mul(hand, move(k * 0.2, -0.17, 0.2)), [0.09, 0.11, 0.13], STONE);
                plate(M.gemB, mul(fore, move(-0.12, -0.18, 0.04)), [0.27, 0.32, 0.3], s.gem);
            } else {
                part(M.limbB, mul(fore, move(0, -0.16, 0)), [0.25, 0.3, 0.26], STONE);
                part(M.gemA, hand, [0.33, 0.32, 0.33], s.gem);
                const prongs = [[0, 0, 0.62], [1.1, 0, 0.5], [-1.1, 0, 0.48], [0, 1.1, 0.52], [0, -1.1, 0.46], [0.75, 0.8, 0.46], [-0.75, 0.8, 0.46], [0.75, -0.8, 0.4], [-0.75, -0.8, 0.4]];
                prongs.forEach(([rx, rz, h], i) => spire(i, chain(hand, rotX(Math.PI + rx), rotZ(rz), move(0, 0.16, 0)), 0.27 * (0.7 + grow * 0.3), h * grow));
            }
            plate(M.gemA, mul(shoulder, move(side * 0.08, 0.12, 0)), [0.41, 0.31, 0.42], s.gem);
            [[0.1, 0.24, 0.05, 0.24, 0.42, -0.4], [0.28, 0.12, -0.08, 0.2, 0.34, -1.0]].forEach(([x, y, z, w, h, rz], i) =>
                spire(i, chain(shoulder, move(side * x, y, z), rotZ(side * rz)), w, h * grow));
        }
        raster.outline();
    }

    // Sprites that depend on the mineral, drawn once for each and kept
    const cache = {};
    function effects(key) {
        if (cache[key]) return cache[key];
        const mat = gemMat(MINERALS[key].c);
        // Spike: a crystal standing on the floor
        const r = new BossModel.Raster(64, 1.3, 0.12);
        r.clear();
        r.draw(M.spireA, rotY(0.4), [0.5, 1, 0.5], mat, LIGHT);
        r.draw(M.spireB, chain(move(0.2, 0, 0.05), rotZ(-0.35)), [0.32, 0.6, 0.32], mat, LIGHT);
        r.draw(M.spireC, chain(move(-0.2, 0, 0.05), rotZ(0.4)), [0.3, 0.5, 0.3], mat, LIGHT);
        r.outline();
        const flat = (m) => ({ n: m.n, f: m.f, tone: m.tone, crack: m.crack, v: m.v.map((v, i) => (i % 3 === 1 ? v * 1.1 - 0.3 : v)) });
        cache[key] = {
            mat,
            spike: r.rgba,
            shards: BossModel.rockFrames(flat(M.spireB), mat, 8, 32, LIGHT),
            chips: BossModel.rockFrames(M.gemB, mat, 8, 24, LIGHT),
            offer: offerSprite(key, mat)
        };
        return cache[key];
    }

    // A crystal cluster with its name above it, so the name stays in view up close. 128x128
    function offerSprite(key, mat) {
        const r = new BossModel.Raster(128, 1.6, 0.1);
        r.clear();
        r.draw(M.spireA, rotY(0.3), [0.55, 1.05, 0.55], mat, LIGHT);
        r.draw(M.spireB, chain(move(0.28, 0, 0.08), rotZ(-0.42)), [0.4, 0.72, 0.4], mat, LIGHT);
        r.draw(M.spireC, chain(move(-0.28, 0, 0.08), rotZ(0.42)), [0.4, 0.66, 0.4], mat, LIGHT);
        r.draw(M.spireB, chain(move(0.08, 0, 0.24), rotZ(-0.1), rotX(0.35)), [0.34, 0.5, 0.34], mat, LIGHT);
        r.outline();
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const ctx = c.getContext('2d');
        ctx.putImageData(new ImageData(r.rgba, 128, 128), 0, 0);
        ctx.fillStyle = '#0d0a14';
        ctx.fillRect(2, 2, 124, 28);
        ctx.fillStyle = `rgb(${mat.c.join(',')})`;
        ctx.fillRect(2, 28, 124, 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 23px Courier New, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(MINERALS[key].name.toUpperCase(), 64, 23, 120);
        return ctx.getImageData(0, 0, 128, 128).data;
    }

    return { POSES, draw, effects, M, STONE, LIGHT };
})();

// ===== Mohstrosity =====
class GeodeBoss extends BossBase {
    constructor(game, x, y, level) {
        super(game, x, y, level);
        this.shellHp = this.tune.shellHits;
        this.offers = [];       // crystals standing in the cave: { x, y, key }
        this.grit = null;       // key of the mineral in the sprayer
        this.lines = [];        // spike lines being aimed: { x, y, angle, length }
        this.spikes = [];       // { x, y, born, size }
        this.shards = [];       // { x, y, vx, vy, spin }
        this.clock = 0;
        this.graceTimer = 0;    // short safe time after a spike or shard hit
        this.spikeHit = false;
        this.gem = GEODE_PHASES.map(ph => GeodeModel.effects(ph.shell));
        this.colour = this.gem[0].mat.c.slice();
        GEODE_PHASES.forEach(ph => ph.offer.forEach(GeodeModel.effects));
        if (!GeodeBoss.rubble) GeodeBoss.rubble = BossModel.rockFrames(GeodeModel.M.rock, GeodeModel.STONE, 8, 24, GeodeModel.LIGHT);
    }

    get shell() { return MINERALS[GEODE_PHASES[this.phase].shell]; }
    get loaded() { return this.grit && MINERALS[this.grit]; }

    get reagent() {
        const m = this.loaded;
        return m && !this.dead ? { label: `H ${m.h}`, color: `rgb(${m.c.join(',')})`, flash: '#ffffff' } : null;
    }

    get status() {
        const t = this.text;
        if (this.state === 'regrow') return { text: t.statusRegrow, good: false };
        if (!this.armored) return { text: t.statusBare, good: true };
        if (this.loaded && this.loaded.h > this.shell.h) return { text: t.statusCrack, good: true };
        const shell = `${this.shell.name.toUpperCase()} (${this.shell.h})`;
        return { text: this.offers.length ? t.statusGrab(shell) : t.statusSolve, good: false };
    }

    minimapSpots() {
        return this.offers.map(o => ({ x: o.x, y: o.y, color: `rgb(${MINERALS[o.key].c.join(',')})` }));
    }

    // ---------- Events from the game ----------

    onStationSolved() {
        this.charges++;
        if (this.armored && !this.offers.length && this.state !== 'regrow' && !this.dead) this.growOffers();
        else this.game.showTemporaryMessage(this.text.stored, '#5eead4');
    }

    // Three crystals grow in different corners of the cave
    growOffers() {
        const g = this.game;
        const px = g.player.x / g.TILE_SIZE, py = g.player.y / g.TILE_SIZE;
        this.charges--;
        const shuffle = (list) => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
        const spots = [];
        for (const minGap of [6, 0]) {
            for (const [x, y] of shuffle(GEODE_CRYSTAL_SPOTS)) {
                if (spots.length === 3) break;
                const p = { x: x + 0.5, y: y + 0.5 };
                if (spots.every(q => Math.hypot(p.x - q.x, p.y - q.y) > minGap) && Math.hypot(p.x - px, p.y - py) > 1.5) spots.push(p);
            }
        }
        this.offers = shuffle(GEODE_PHASES[this.phase].offer).map((key, i) => ({ x: spots[i].x, y: spots[i].y, key, born: this.clock }));
        [660, 880, 1100].forEach((f, i) => setTimeout(() => g.playSound(f, 220, 'triangle', 0.06), i * 110));
        g.showTemporaryMessage(this.text.grown(this.shell.name.toLowerCase(), this.shell.h), '#5eead4');
    }

    // Called when the player fires. Returns true when the shot landed on the boss.
    tryHit() {
        const g = this.game;
        if (!this.aimedAt()) return false;
        if (this.state === 'waking' || this.state === 'regrow') {
            g.playSound(1400, 60, 'square', 0.04);
            return true;
        }
        if (!this.armored) {
            this.hurtBoss('gemSpark');
            return true;
        }

        const grit = this.loaded;
        const shell = this.shell;
        if (grit && grit.h > shell.h) {
            this.shellHp--;
            this.flash = 1;
            g.playSound(900 + Math.random() * 200, 80, 'triangle', 0.07);
            this.scatter(this.gem[this.phase].chips, 3, 1.4, 1.3);
            if (this.shellHp <= 0) this.shatter(grit, shell);
            return true;
        }
        // Too soft: a clink, and an explanation now and then
        g.playSound(1900, 60, 'triangle', 0.05);
        setTimeout(() => g.playSound(1400, 90, 'triangle', 0.04), 40);
        if (this.pingTimer <= 0) {
            this.pingTimer = 2.6;
            const t = this.text;
            const msg = !grit ? (this.offers.length ? t.needCrystal(shell.name.toLowerCase()) : t.noGrit)
                : grit.h === shell.h ? t.sameHard(shell.name.toLowerCase(), shell.h)
                : t.tooSoft(grit.name, grit.h, shell.name.toLowerCase(), shell.h);
            g.showTemporaryMessage(msg, '#cbd5e1');
        }
        return true;
    }

    shatter(grit, shell) {
        const g = this.game;
        this.armored = false;
        this.offers = [];
        this.shake = Math.max(this.shake, 0.6);
        g.score += this.tune.scoreStrip;
        this.scatter(this.gem[this.phase].chips, 26, 1.4, 1.8);
        [1500, 1250, 1000, 800].forEach((f, i) => setTimeout(() => g.playSound(f, 160, 'triangle', 0.07), i * 60));
        this.clearAttacks();
        this.enter('stunned', 1.4);
        g.setFaceMood('grin', 2);
        g.showTemporaryMessage(this.text.cracked(grit.name, grit.h, shell.name.toLowerCase(), shell.h), '#5eead4');
    }

    nextPhase() {
        const g = this.game;
        this.phase++;
        this.shellHp = this.tune.shellHits;
        this.clearAttacks();
        this.shake = 0.8;
        this.enter('regrow', 2.4);
        this.rumble([110, 90, 70, 55], 170, 520);
        g.showTemporaryMessage(this.text.regrow(this.shell.name.toLowerCase(), this.shell.f, this.shell.h), '#d8b4fe');
        this.dropHealthPack();
    }

    clearAttacks() {
        super.clearAttacks();
        this.lines = [];
        this.shards = [];
        this.spikes = [];
    }

    die() {
        super.die();
        this.offers = [];
        this.scatter(this.gem[2].chips, 20, 1.6, 1.6);
        this.scatter(GeodeBoss.rubble, 14, 1.4, 1.3);
    }

    // ---------- Update ----------

    update(dt) {
        const g = this.game;
        const tune = this.tune;
        const T = g.TILE_SIZE;
        this.clock += dt;
        if (!this.beginUpdate(dt)) return;

        const dist = this.distToPlayer();
        const aim = this.angleToPlayer();
        const P = this.poses;
        let target = P.walk;
        let poseSpeed = 6;
        let stride = 0;

        switch (this.state) {
            case 'dormant':
                target = P.dormant;
                break;

            case 'waking':
                target = this.timer > 1.5 ? P.dormant : P.roar;
                poseSpeed = 4;
                if (this.timer <= 1.5 && !this.fired) {
                    this.fired = true;
                    this.shake = 1;
                    this.rumble([80, 120, 70, 100, 50], 150, 600, 0.11);
                }
                if (this.timer <= 0) this.enter('chase');
                break;

            case 'chase':
                this.rest -= dt;
                stride = this.chase(dt, dist, aim);
                if (this.rest <= 0) this.chooseAttack(dist);
                break;

            case 'spikeUp':
                target = P.spikeUp;
                poseSpeed = 7;
                // The lines follow the player, then lock just before the blow
                if (this.timer > 0.45 && !this.star) {
                    this.turnTowards(aim, 3, dt);
                    this.aimLines(aim);
                }
                if (this.timer <= 0) {
                    this.raiseSpikes();
                    this.enter('spikeDown', 0.8);
                }
                break;

            case 'spikeDown':
                target = P.spikeDown;
                poseSpeed = 22;
                if (this.timer <= 0) { this.endAttack(); if (this.star) this.backOff = 1.1; }
                break;

            case 'burstUp':
                target = P.burstUp;
                poseSpeed = 8;
                if (this.timer <= 0) {
                    this.burstAngle = Math.random() * Math.PI;
                    this.fireShards(this.burstAngle);
                    this.enter('burst', 1.0);
                }
                break;

            case 'burst':
                target = P.burst;
                poseSpeed = 20;
                // In the last phase a second ring follows, aimed at the gaps in the first
                if (this.phase === 2 && !this.fired && this.timer < 0.5) {
                    this.fired = true;
                    this.fireShards(this.burstAngle + Math.PI / tune.shards[2]);
                }
                if (this.timer <= 0) { this.endAttack(); if (dist < 3) this.backOff = 0.9; }
                break;

            case 'jumpReady':
                target = P.jumpReady;
                poseSpeed = 9;
                this.turnTowards(aim, 4, dt);
                if (this.timer <= 0) {
                    const spot = this.landingSpot();
                    this.jump = { x0: this.x, y0: this.y, x1: spot.x, y1: spot.y };
                    this.rings.push({ x: spot.x / T, y: spot.y / T, r: tune.stompRadius, dots: 20 });
                    this.enter('air', tune.jumpTime);
                    this.rumble([70, 100, 150], 60, 260, 0.09);
                }
                break;

            case 'air': {
                target = P.air;
                poseSpeed = 9;
                const k = Math.min(1, 1 - this.timer / tune.jumpTime);
                this.x = this.jump.x0 + (this.jump.x1 - this.jump.x0) * k;
                this.y = this.jump.y0 + (this.jump.y1 - this.jump.y0) * k;
                this.lift = Math.sin(k * Math.PI) * 1.3;
                if (this.timer <= 0) {
                    this.lift = 0;
                    this.rings = [];
                    this.shock = { r: 0.3, hit: false, max: tune.stompRadius, damage: tune.stompDamage, message: this.text.stomp(tune.stompDamage) };
                    this.shake = 1;
                    this.rumble([55, 40], 60, 460, 0.13);
                    this.scatter(GeodeBoss.rubble, 12, 0.2, 2);
                    this.enter('land', 1.1);    // a good moment to hit him
                }
                break;
            }

            case 'land':
                target = P.land;
                poseSpeed = 20;
                if (this.timer <= 0) { this.endAttack(); this.backOff = 0.8; }
                break;

            case 'stunned':
                target = P.stunned;
                poseSpeed = 8;
                if (this.timer <= 0) this.endAttack();
                break;

            case 'regrow':
                target = P.roar;
                poseSpeed = 5;
                if (this.timer < 1.7) this.armored = true;
                if (this.timer <= 0) {
                    this.endAttack();
                    if (this.charges > 0) this.growOffers();
                }
                break;

            case 'dying':
                this.updateDying(dt);
                target = P.stunned;
                poseSpeed = 5;
                break;

            case 'dead':
                target = P.stunned;
                break;
        }

        this.pace = 3.8 + this.phase * 0.8;
        this.animate(dt, target, poseSpeed, stride);
        // Fade from one mineral's colour to the next as the new shell grows
        const to = this.gem[this.phase].mat.c;
        for (let i = 0; i < 3; i++) this.colour[i] = this.ease(this.colour[i], to[i], 3, dt);
        this.heat = this.ease(this.heat, this.dead ? 0 : this.phase * 0.12, 1.4, dt);
    }

    chooseAttack(dist) {
        const g = this.game;
        this.star = false;
        if (dist < this.tune.closeRange) {
            // Too close: spikes in every direction, or a ring of shards
            if (this.lastAttack !== 'star') return this.startSpikes(true);
            return this.startBurst();
        }
        if (!g.hasLineOfSight(this.x, this.y, g.player.x, g.player.y) && this.phase === 0) {
            this.rest = 0.4;
            return;
        }
        const options = ['spikes', 'burst'];
        // Only leap when the stomp could reach the player
        if (this.phase > 0 && dist < this.tune.jumpRange + this.tune.stompRadius) options.push('jump', 'jump');
        const pool = options.filter(o => o !== this.lastAttack);
        const pick = pool[Math.floor(Math.random() * pool.length)];
        if (pick === 'spikes') this.startSpikes(false);
        else if (pick === 'burst') this.startBurst();
        else {
            this.lastAttack = 'jump';
            this.enter('jumpReady', this.tune.jumpWindup);
            this.rumble([90, 70], 160, 260, 0.07);
        }
    }

    startSpikes(star) {
        this.star = star;
        this.lastAttack = star ? 'star' : 'spikes';
        this.enter('spikeUp', this.tune.spikeWindup);
        this.aimLines(this.angleToPlayer());
        this.rumble([140, 180, 230], 180, 280, 0.06);
    }

    startBurst() {
        this.lastAttack = 'burst';
        this.enter('burstUp', this.tune.burstWindup);
        [500, 700, 950].forEach((f, i) => setTimeout(() => this.game.playSound(f, 240, 'triangle', 0.06), i * 220));
    }

    aimLines(aim) {
        const t = this.tune;
        const n = this.star ? t.starLines : t.spikeLines[this.phase];
        const gap = this.star ? Math.PI * 2 / n : t.spikeSpread;
        // The star leaves a gap in front of him, so the player always has somewhere to stand
        const first = this.star ? aim + gap / 2 : aim - gap * (n - 1) / 2;
        this.lines = Array.from({ length: n }, (_, i) => {
            const angle = first + i * gap;
            const max = this.star ? t.starLength : t.spikeLength;
            let length = 0.9;
            while (length < max && this.floorAt(this.x / 64 + Math.cos(angle) * length, this.y / 64 + Math.sin(angle) * length)) length += 0.3;
            return { x: this.x / 64, y: this.y / 64, angle, length };
        });
    }

    floorAt(x, y) {
        const row = this.game.map[Math.floor(y)];
        return !!row && row[Math.floor(x)] === 0;
    }

    raiseSpikes() {
        for (const l of this.lines) {
            for (let d = 0.9, i = 0; d < l.length; d += 0.55, i++) {
                const side = (Math.random() - 0.5) * 0.2;
                this.spikes.push({
                    x: l.x + Math.cos(l.angle) * d - Math.sin(l.angle) * side,
                    y: l.y + Math.sin(l.angle) * d + Math.cos(l.angle) * side,
                    born: this.clock + i * 0.045, size: 0.75 + Math.random() * 0.5
                });
            }
        }
        this.lines = [];
        this.spikeHit = false;
        this.shake = 0.8;
        this.rumble([60, 90, 130], 50, 300, 0.1);
    }

    fireShards(offset) {
        const n = this.tune.shards[this.phase];
        for (let i = 0; i < n; i++) {
            const a = offset + i / n * Math.PI * 2;
            this.shards.push({
                x: this.x / 64 + Math.cos(a) * 0.7, y: this.y / 64 + Math.sin(a) * 0.7,
                vx: Math.cos(a) * this.tune.shardSpeed, vy: Math.sin(a) * this.tune.shardSpeed, spin: Math.random() * 8
            });
        }
        this.shake = Math.max(this.shake, 0.4);
        [1300, 1050, 850].forEach((f, i) => setTimeout(() => this.game.playSound(f, 120, 'triangle', 0.07), i * 45));
    }

    // The standable place closest to the player that is within jumping range
    landingSpot() {
        const g = this.game;
        const T = g.TILE_SIZE;
        const range = this.tune.jumpRange * T;
        const reach = Math.min(1, range / Math.max(1, this.distToPlayer() * T));
        const aim = { x: this.x + (g.player.x - this.x) * reach, y: this.y + (g.player.y - this.y) * reach };
        if (!this.blocked(aim.x, aim.y)) return aim;
        let best = { x: this.x, y: this.y }, low = Infinity;
        for (let y = 0; y < g.MAP_HEIGHT; y++) {
            for (let x = 0; x < g.MAP_WIDTH; x++) {
                const p = { x: (x + 0.5) * T, y: (y + 0.5) * T };
                if (Math.hypot(p.x - this.x, p.y - this.y) > range) continue;
                const d = Math.hypot(p.x - aim.x, p.y - aim.y);
                if (d < low && !this.blocked(p.x, p.y)) { low = d; best = p; }
            }
        }
        return best;
    }

    updateAttacks(dt) {
        const g = this.game;
        const tune = this.tune;
        const px = g.player.x / g.TILE_SIZE;
        const py = g.player.y / g.TILE_SIZE;
        this.graceTimer = Math.max(0, this.graceTimer - dt);

        // Crystals to pick up
        if (!this.dead) {
            for (const o of this.offers) {
                if (this.grit !== o.key && Math.hypot(o.x - px, o.y - py) < 0.6) {
                    this.grit = o.key;
                    const m = MINERALS[o.key];
                    g.playSound(880, 120, 'triangle');
                    setTimeout(() => g.playSound(1320, 200, 'triangle'), 90);
                    g.showTemporaryMessage(this.text.loaded(m.name, m.h), `rgb(${m.c.join(',')})`);
                }
            }
        }

        // Spikes stand for a moment and only hurt while they shoot up
        for (const s of this.spikes) {
            const age = this.clock - s.born;
            if (!this.spikeHit && age > 0 && age < 0.3 && Math.hypot(s.x - px, s.y - py) < 0.46) {
                this.spikeHit = true;
                if (!this.hurtPlayer(tune.spikeDamage, this.text.spikes(tune.spikeDamage))) return false;
            }
        }
        this.spikes = this.spikes.filter(s => this.clock - s.born < 0.95);

        for (const s of this.shards) {
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.spin += dt * 10;
            if (!this.floorAt(s.x, s.y)) {
                s.gone = true;
                if (Math.hypot(s.x - px, s.y - py) < 6) this.scatter(this.gem[this.phase].chips, 1, 0.6, 0.8, s.x * 64, s.y * 64);
            } else if (this.graceTimer <= 0 && Math.hypot(s.x - px, s.y - py) < 0.36) {
                s.gone = true;
                this.graceTimer = 0.7;
                if (!this.hurtPlayer(tune.shardDamage, this.text.shard(tune.shardDamage))) return false;
            }
        }
        this.shards = this.shards.filter(s => !s.gone);
        return true;
    }

    // ---------- Drawing ----------

    drawModel(yaw, pitch) {
        GeodeModel.draw(this.raster, {
            pose: this.pose, step: this.step, stride: this.stride, yaw, pitch,
            gem: { c: this.colour, shine: 1.35, crack: 0, gem: true },
            armor: this.armorShown, heat: 0, glow: this.glow,
            stone: this.stone, flash: this.flash * 0.35, collapse: this.collapse
        });
    }

    addExtras(add, now) {
        const g = this.game;
        const look = this.gem[this.phase];
        for (const s of this.spikes) {
            const age = this.clock - s.born;
            if (age <= 0) continue;
            const k = Math.min(1, age / 0.1) * (age > 0.7 ? Math.max(0.05, 1 - (age - 0.7) / 0.25) : 1);
            const size = 1.3 * s.size * k;
            add(s.x, s.y, this.floorZ(s.x, s.y) - 0.09 * size, size, look.spike, 64, 0.6);
        }
        for (const s of this.shards) add(s.x, s.y, 0.35, 0.5, look.shards[Math.floor(s.spin) & 7], 32, 0.9);
        for (const l of this.lines) {
            for (let d = 0.9, i = 0; d < l.length; d += 0.55, i++) {
                const x = l.x + Math.cos(l.angle) * d, y = l.y + Math.sin(l.angle) * d;
                add(x, y, this.floorZ(x, y) + 0.03, 0.15 + Math.sin(now * 0.02 - i) * 0.05, g.textureData.gemSpark, 64, 1);
            }
        }
        for (const o of this.offers) {
            const k = Math.min(1, (this.clock - o.born) / 0.5);
            const tex = GeodeModel.effects(o.key).offer;
            add(o.x, o.y, this.floorZ(o.x, o.y) + 0.02 + Math.sin(now * 0.003 + o.x) * 0.03, 1.15 * k, tex, 128, 0.95);
        }
    }
}

// Everything game.js needs to build and run this level
const GEODE_LEVEL = {
    BossClass: GeodeBoss,
    text: GEODE_TEXT,
    tuning: GEODE_TUNING,
    puzzles: GEODE_PUZZLES,
    map: GEODE_MAP,
    stations: GEODE_STATIONS,
    poses: GeodeModel.POSES,
    frame: { size: 248, tiles: 4.6, baseline: 0.42 },   // he spreads his arms wide
    ceilingHeight: 3.7,
    startAngle: -1.3,   // looking up the tunnel
    floors: { '~': 12, '+': 11, S: 11, o: 10, B: 10, other: 9 },
    walls: { '*': 7, other: 6 },
    ledgeFloor: 11,
    hazardFloor: 12,
    ceilingTexture: 'geodeCeiling',
    emberTexture: 'gemSpark',
    exit: [20, 12],
    healthSpots: [[14, 12], [26, 12]],
    theme: { panel: 'rgba(16, 10, 28, 0.86)', border: '#a78bfa', title: '#ede9fe', text: '#d8b4fe', good: '#5eead4', bar: '#8b5cf6', barDim: '#3b2a63' }
};
