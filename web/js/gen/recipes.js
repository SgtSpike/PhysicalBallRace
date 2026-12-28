// The 100 generated levels: [name, idea, theme or null, blurb, recipe, options]
//
// `idea` groups similar levels so the playlist never runs two in a row.
// Options: w, h, cups, pay (steady, spread, even, jackpot, mega), spread,
// gravity, ballRadius, lopsided (cup scores need not be symmetrical).

export const RECIPES = [
  // ---------- solid shapes ----------
  ['Harlequin', 'shapes', 'enamel', 'Neat rows of diamonds. Left or right, every time.', (g) => {
    g.lattice('diamond', 5, 8, 150, 840, g.r(48, 54), g.r(46, 50), (row) => ({ paint: row % 3 }));
  }, { spread: 0.4, gravity: 780 }],
  ['Paper Lanterns', 'shapes', 'sunset', 'Round lanterns on a warm night. Marbles roll right off them.', (g) => {
    g.lattice('lantern', 4, 5, 190, 760, g.r(56, 64), g.r(62, 68), (row, i) => ({ paint: (row + i) % 3 }));
    g.pegs(850, 885, { sy: 50 });
  }, { spread: 0.42 }],
  ['Dragon Scales', 'shapes', 'forest', 'Scale over scale, all the way down its back.', (g) => {
    g.lattice('kite', 6, 10, 140, 860, g.r(37, 40), g.r(38, 42), (row) => (row % 2 ? { paint: 1 } : {}));
  }, { spread: 0.42, gravity: 760 }],
  ['Starfield', 'shapes', 'night', 'Sharp four-point stars with room to fly between them.', (g) => {
    g.lattice('star', 4, 6, 170, 790, g.r(66, 74), g.r(66, 76), (row, i) => ({ paint: (row * 2 + i) % 3 }));
    g.pegs(130, 880, { sx: 66, sy: 62, r: 5 });
  }, { spread: 0.42, pay: 'spread' }],
  ['Jewel Case', 'shapes', 'brass', 'Cut stones in three sizes, big ones on top.', (g) => {
    g.rows([2], 210, 210, (x, y) => g.shape('gem', x, y, 108, 96));
    g.rows([3], 410, 410, (x, y, i) => g.shape('gem', x, y, 74, 70, { paint: 1 + (i % 2) }));
    g.rows([4, 5], 590, 730, (x, y, i, row) => g.shape('gem', x, y, 46, 48, { paint: (i + row) % 3 }));
    g.pegs(110, 880, { sx: 72, sy: 56 });
  }, { spread: 0.4, pay: 'jackpot' }],
  ['Pine Forest', 'shapes', 'forest', 'A slope full of trees and nobody steering.', (g) => {
    g.lattice('tree', 4, 5, 200, 800, g.r(56, 62), g.r(62, 68), (row, i) => ((row + i) % 4 === 3 ? { paint: 2 } : {}));
    g.pegs(130, 885, { sx: 66, sy: 60, r: 6 });
  }, { spread: 0.42 }],
  ['Acorn Drop', 'shapes', 'forest', 'Smooth caps, slippery sides, and a squirrel somewhere below.', (g) => {
    g.rows([3, 2, 3, 4], 200, 750, (x, y, i, row) => g.shape('acorn', x, y, row === 3 ? 44 : 64, row === 3 ? 52 : 76, { paint: row % 2 ? 2 : 1 }));
    g.pegs(110, 885, { sx: 74, sy: 58 });
  }, { spread: 0.38 }],
  ['Teardrops', 'shapes', 'lagoon', 'Falling water, frozen in place.', (g) => {
    g.lattice('drop', 5, 6, 180, 780, g.r(38, 44), g.r(56, 64), (row, i) => ({ paint: row % 2 ? 0 : (i % 3) }));
    g.pegs(860, 885, { sx: 68, sy: 50 });
  }, { spread: 0.42, cups: 11, pay: 'spread' }],
  ['Card Sharp', 'shapes', 'carbon', 'Spades and diamonds. The house always deals.', (g) => {
    g.lattice((row, i) => ((row + i) % 2 ? 'spade' : 'diamond'), 4, 5, 190, 770, g.r(52, 58), g.r(60, 68), (row, i) => ((row + i) % 2 ? { paint: 1 } : {}));
    g.pegs(130, 885, { sx: 66, sy: 60, r: 6 });
  }, { spread: 0.42, pay: 'jackpot' }],

  // ---------- free-turning wheels ----------
  ['Water Garden', 'wheels', 'lagoon', 'Six wheels that only turn when somebody lands on them.', (g) => {
    g.rows([2, 1, 2, 1], 220, 720, (x, y, i, row, n) => g.wheel(x, y, g.pick(5, 6), n === 1 ? 104 : 88));
    g.teeth([385, 700], 96, { paint: 1 });
    g.pegs(110, 885);
  }],
  ['Paddle Steamer', 'wheels', 'soda', 'Two huge paddles churn the crowd to the sides.', (g) => {
    g.add(g.shape('kite', 400, 180, 62, 74, { paint: 1 }));
    g.rows([2], 400, 400, (x, y) => g.wheel(x, y, 8, 150));
    g.add(g.shape('diamond', 400, 610, 52, 70, { paint: 1 }));
    g.teeth([660], 120);
    g.pegs(610, 885);
  }, { spread: 0.36 }],
  ['Lazy River', 'wheels', 'lagoon', 'Drift down the banks from wheel to wheel.', (g) => {
    g.zip(230, 730, 4, 330, { up: 0.42, down: 0.3 });
    for (const [x, y] of [[560, 235], [240, 400], [560, 565], [240, 735]]) g.add(g.wheel(x + g.r(-12, 12), y, 5, 62));
    g.pegs(820, 885, { sy: 50 });
  }, { pay: 'spread', lopsided: true }],
  ['Ferris Wheel', 'wheels', 'candy', 'All aboard. It turns if enough of you lean the same way.', (g) => {
    g.add(g.wheel(400, 440, 10, 215));
    g.ring(400, 440, 262, 26, 7);
    g.teeth([250, 640], 74, { paint: 1 });
    g.pegs(720, 885);
  }, { spread: 0.42 }],
  ['Windmill Hill', 'wheels', 'birch', 'Sails on every hilltop, and the wind is made of marbles.', (g) => {
    g.rows([3, 2, 3], 230, 690, (x, y, i, row, n) => [g.shape('house', x, y + 74, 30, 46, { paint: 1 + (row % 2) }), g.wheel(x, y, 4, n === 3 ? 66 : 82)]);
    g.pegs(110, 885, { sx: 72 });
  }, { spread: 0.4 }],
  ['Cog Alley', 'wheels', 'brass', 'Loose cogs packed close, each one nudging the next.', (g) => {
    g.rows([3, 4, 3, 4], 200, 690, (x, y, i, row, n) => g.wheel(x, y, 6 + (i % 2), n === 3 ? 72 : 58));
    g.pegs(800, 885, { sx: 72, sy: 42 });
  }, { spread: 0.42, pay: 'spread' }],

  // ---------- motor spinners ----------
  ['Propeller Club', 'spinners', 'enamel', 'Five fast propellers. Do not expect a straight answer.', (g) => {
    g.rows([2, 1, 2], 250, 650, (x, y, i, row, n) => g.spin(x, y, 2, n === 1 ? 120 : 96, (i % 2 ? -1 : 1) * g.r(2.4, 3.4)));
    g.teeth([450, 790], 96);
    g.pegs(110, 885);
  }],
  ['The Blender', 'spinners', 'carbon', 'One blade, one bowl, no lid.', (g) => {
    g.sym(g.curve(-4, 250, 90, 500, 270, 640, 9));
    g.add(g.spin(400, 440, 3, 190, g.pick(-1, 1) * g.r(1.5, 2.1)));
    g.sym(g.bumper(180, 170, 26, 380));
    g.add(g.shape('diamond', 400, 150, 44, 56, { paint: 1 }));
    g.pegs(720, 885, { sy: 52 });
  }, { spread: 0.36, pay: 'jackpot' }],
  ['Twin Rotors', 'spinners', 'concrete', 'Two rotors turn into each other and throw everything up the middle.', (g) => {
    g.add(g.spin(225, 380, 4, 138, 1.5), g.spin(575, 380, 4, 138, -1.5));
    g.add(g.shape('kite', 400, 620, 66, 84, { paint: 1 }));
    g.teeth([610], 110, { paint: 2 });
    g.pegs(110, 885);
  }, { spread: 0.34 }],
  ['Helicopter', 'spinners', 'sunset', 'Main rotor up top, tail rotors below.', (g) => {
    g.add(g.spin(400, 270, 2, 215, g.pick(-1, 1) * 1.9));
    g.rows([4], 540, 540, (x, y, i) => g.spin(x, y, 3, 56, i % 2 ? 3 : -3));
    g.rows([3], 720, 720, (x, y) => g.shape('drop', x, y, 40, 56, { paint: 1 }));
    g.pegs(480, 885, { sx: 72 });
  }, { spread: 0.4 }],
  ['Tumble Dryer', 'spinners', 'ice', 'Three drums on a slow cycle. Coming out takes a while.', (g) => {
    for (const [x, y, s] of [[235, 300, 1.1], [565, 480, -1.1], [235, 670, 1.1]]) { g.add(g.spin(x, y, 5, 104, s)); g.ring(x, y, 160, 17, 7, { paint: 1 }); }
    g.pegs(110, 885);
  }, { lopsided: true, pay: 'spread' }],
  ['Perpetual Motion', 'spinners', 'brass', 'Ten small rotors that never agreed on a direction.', (g) => {
    g.rows([3, 4, 3], 230, 680, (x, y, i, row) => g.spin(x, y, 2 + ((i + row) % 3), 64, ((i + row) % 2 ? 1 : -1) * g.r(1.4, 2.6)));
    g.pegs(110, 885, { sx: 70, sy: 50 });
  }, { spread: 0.4, cups: 11 }],

  // ---------- bumpers ----------
  ['Pop Rocks', 'bumpers', 'candy', 'Little kickers everywhere, fizzing away.', (g) => {
    g.rows([4, 3, 4, 3, 4], 180, 740, (x, y) => g.bumper(x, y, g.r(17, 21), 340));
    g.pegs(230, 885, { sx: 66, sy: 62, r: 6 });
  }, { spread: 0.4 }],
  ['Triple Kick', 'bumpers', 'enamel', 'Three big ones in a triangle. Try getting past.', (g) => {
    g.add(g.bumper(400, 230, 58, 520)); g.sym(g.bumper(250, 430, 58, 520));
    g.add(g.shape('gem', 400, 590, 58, 62, { paint: 1 }));
    g.teeth([300, 640], 88);
    g.pegs(560, 885);
  }, { spread: 0.36, pay: 'spread' }],
  ['Rubber Room', 'bumpers', 'soda', 'Every block is rubber. Nothing here lands softly.', (g) => {
    g.rows([2, 3, 2, 3], 200, 720, (x, y, i, row, n) => g.shape(n === 2 ? 'hex' : 'diamond', x, y, n === 2 ? 62 : 50, 58, { surface: 'bouncy' }));
    g.teeth([330, 590], 80, { surface: 'bouncy' });
    g.pegs(110, 885, { sx: 78, sy: 62 });
  }, { spread: 0.36 }],
  ['Jumping Beans', 'bumpers', 'sunset', 'Kickers down low send marbles back for another go.', (g) => {
    g.rows([2, 3], 220, 370, (x, y, i, row) => g.shape('drop', x, y, 40, 58, { paint: 1 + row }));
    g.rows([4, 3], 590, 720, (x, y) => g.bumper(x, y, 27, 520));
    g.pegs(110, 885, { sx: 72, sy: 58 });
  }, { spread: 0.38 }],
  ['Pinball Alley', 'bumpers', 'night', 'Bumpers above, slingshots below, no flippers to save you.', (g) => {
    g.add(g.bumper(400, 180, 34, 460)); g.sym(g.bumper(270, 280, 34, 460));
    g.add(g.bumper(400, 390, 30, 460));
    g.sym(g.block([[150, 520], [262, 660], [236, 680], [150, 620]], { surface: 'bouncy', paint: 1 }), g.bar(60, 420, 60, 560, 8, { paint: 1 }));
    g.add(g.spin(400, 610, 2, 60, 2.6));
    g.pegs(130, 460); g.pegs(740, 885, { sy: 48 });
  }, { pay: 'jackpot' }],
  ['Trampoline Park', 'bumpers', 'candy', 'Stretched rubber beds, tilted just enough to be unfair.', (g) => {
    g.sym(g.bar(70, 300, 190, 330, 9, { surface: 'bouncy' }), g.bar(250, 470, 350, 445, 9, { surface: 'bouncy' }), g.bar(70, 610, 200, 645, 9, { surface: 'bouncy' }));
    g.add(g.shape('kite', 400, 260, 56, 66, { surface: 'bouncy' }), g.bumper(400, 640, 36, 480));
    g.pegs(110, 885, { sx: 80, sy: 62 });
  }, { spread: 0.36 }],

  // ---------- belts ----------
  ['Baggage Claim', 'belts', 'concrete', 'Round and round, and yours is always last.', (g) => {
    const s = g.r(170, 220);
    g.add(g.belt(170, 230, 600, 230, s), g.belt(4, 390, 300, 390, s * 0.7), g.belt(480, 390, 796, 390, -s));
    g.sym(g.belt(150, 560, 330, 560, -s * 0.8), g.bar(-4, 130, 90, 200, 8));
    g.add(g.shape('kite', 400, 510, 44, 56, { paint: 1 }));
    g.pegs(650, 885, { sx: 72, sy: 46 });
  }, { lopsided: true }],
  ['Moving Walkway', 'belts', 'ice', 'Stand on the right. Fall off on the left.', (g) => {
    [210, 345, 480].forEach((y, k) => { const s = (k % 2 ? -1 : 1) * g.r(190, 240); g.add(g.belt(60, y, 170, y, s), g.belt(262, y, 538, y, s), g.belt(630, y, 740, y, s)); });
    g.sym(g.shape('diamond', 215, 600, 46, 56, { paint: 1 })); g.add(g.shape('diamond', 400, 620, 46, 56, { paint: 1 }));
    g.pegs(590, 885, { sx: 72, sy: 50 });
  }, { lopsided: true, pay: 'spread', spread: 0.36 }],
  ['Night Shift', 'belts', 'night', 'Short belts in the dark, all running different ways.', (g) => {
    g.rows([3, 2, 3, 2], 220, 640, (x, y, i, row, n) => g.belt(x - (n === 3 ? 62 : 90), y, x + (n === 3 ? 62 : 90), y, ((i + row) % 2 ? 1 : -1) * g.r(130, 210)));
    g.pegs(720, 885, { sx: 74, sy: 52 });
  }, { spread: 0.4, lopsided: true }],
  ['Sushi Train', 'belts', 'soda', 'Small plates, passing by at a sensible speed.', (g) => {
    for (const [y, d] of [[220, 1], [400, -1], [580, 1]]) g.rows([4], y, y, (x, yy, i) => g.belt(x - 48, yy + (i % 2 ? 26 : 0), x + 48, yy + (i % 2 ? 26 : 0), d * 150, 10));
    g.rows([3, 3], 310, 490, (x, y) => g.shape('drop', x, y, 24, 32, { paint: 1 }));
    g.pegs(680, 885, { sx: 74, sy: 52 });
  }, { spread: 0.42 }],

  // ---------- sliders ----------
  ['Elevator Music', 'sliders', 'brass', 'Six lifts going up and down. Mind the doors.', (g) => {
    for (const [x, ph] of [[130, 0], [400, 0.33], [670, 0.66]]) for (const [y, q] of [[290, 0], [570, 0.5]]) g.add(g.slider(x - 58, y - 12, x + 58, y + 12, 0, 120, g.r(3.4, 4.6), (ph + q) % 1));
    for (const x of [265, 535]) for (const y of [220, 430, 640]) g.add(g.shape('diamond', x, y, 34, 58, { paint: 1 }));
    g.pegs(740, 885, { sx: 72, sy: 48 });
  }, { spread: 0.42 }],
  ['Ferry Crossing', 'sliders', 'lagoon', 'Wait for the ferry, or swim.', (g) => {
    for (const [y, ph] of [[270, 0], [440, 0.4], [610, 0.8]]) g.add(g.slider(290, y - 7, 510, y + 7, (ph === 0.4 ? -1 : 1) * 460, 0, g.r(5, 6.5), ph));
    g.teeth([355, 525], 70, { paint: 1 });
    g.pegs(110, 190, { sx: 84 }); g.pegs(690, 885);
  }, { spread: 0.36 }],
  ['Window Washers', 'sliders', 'enamel', 'Platforms slide down the tower while the tower stays put.', (g) => {
    g.walls([270, 530], 190, 660, { paint: 1 }, 10);
    for (const [x, ph] of [[142, 0], [400, 0.5], [658, 0.25]]) for (const k of [0, 1]) g.add(g.slider(x - 46, 330 + k * 200 - 10, x + 46, 330 + k * 200 + 10, 0, 90, 4.2, (ph + k * 0.4) % 1));
    g.dots([[142, 170], [400, 150], [658, 170], [142, 700], [400, 720], [658, 700]], 12, { paint: 2 });
    g.pegs(740, 885, { sx: 70, sy: 48 });
  }, { spread: 0.44 }],
  ['Traffic', 'sliders', 'concrete', 'Three lanes of cars that will not stop for you.', (g) => {
    for (const [y, d, t] of [[240, 1, 3.4], [370, -1, 4.2], [500, 1, 3], [630, -1, 3.8]]) g.add(g.slider(180, y, 260, y + 10, d * 250, 0, t, 0), g.slider(540, y + 10, 620, y, d * 250, 0, t, 0));
    g.pegs(110, 170, { sx: 84 }); g.pegs(715, 885, { sx: 74, sy: 56 });
  }, { spread: 0.4, pay: 'spread' }],
  ['Trombone', 'sliders', 'brass', 'Long slides from both sides, never quite in time.', (g) => {
    g.sym(g.slider(100, 250, 290, 280, 150, 0, 3.6, 0), g.slider(100, 610, 290, 640, 150, 0, 3.6, 0.5));
    g.add(g.slider(320, 438, 480, 452, 360, 0, 4.8, 0.25), g.shape('drop', 400, 200, 34, 46, { paint: 1 }));
    g.pegs(725, 885, { sx: 74, sy: 52 });
  }, { spread: 0.4, pay: 'jackpot' }],

  // ---------- portals ----------
  ['Wormhole', 'portals', 'night', 'Fall in at the bottom, fall out at the top.', (g) => {
    g.rows([3], 270, 270, (x, y, i) => g.shape('star', x, y, 60, 66, { paint: i % 3 }));
    g.add(g.portal(400, 640, 400, 100, 30));
    g.rows([2], 470, 470, (x, y) => g.shape('star', x, y, 72, 72, { paint: 1 }));
    g.ring(400, 640, 92, 11, 7);
    g.pegs(110, 885, { sx: 72 });
  }, { spread: 0.4 }],
  ['Rabbit Hole', 'portals', 'forest', 'Four burrows. Two lead back to the start.', (g) => {
    g.add(g.portal(140, 520, 660, 170, 26), g.portal(660, 520, 140, 170, 26), g.portal(300, 660, 500, 480, 24), g.portal(500, 660, 300, 480, 24));
    g.rows([3], 330, 330, (x, y) => g.shape('acorn', x, y, 46, 56, { paint: 1 }));
    g.add(g.shape('tree', 400, 590, 40, 64));
    g.pegs(110, 885, { sx: 74, sy: 58 });
  }, { spread: 0.36, pay: 'spread' }],
  ['Side Doors', 'portals', 'terracotta', 'Leave by the left wall, come back through the right.', (g) => {
    g.sym(g.portal(44, 420, 740, 250, 26), g.portal(44, 690, 740, 520, 26));
    g.rows([2, 1, 2], 300, 620, (x, y) => g.shape('hex', x, y, 60, 66, { paint: 1 }));
    g.pegs(110, 885, { sx: 74 });
  }, { spread: 0.36 }],
  ['Second Chance', 'portals', 'candy', 'Drop through the middle and you get another go from the top.', (g) => {
    g.funnel(420, 640, 170, { out: 0.35 });
    g.add(g.portal(400, 700, 400, 170, 28));
    g.sym(g.portal(150, 330, 300, 90, 22), g.bumper(260, 300, 26, 400));
    g.add(g.spin(400, 430, 3, 70, 1.8));
    g.pegs(130, 380, { sx: 80 }); g.pegs(790, 885, { sx: 70, sy: 46 });
  }, { spread: 0.36, pay: 'jackpot' }],
  ['Revolving Door', 'portals', 'enamel', 'Two-way rings either side of a turning door.', (g) => {
    g.add(g.spin(400, 420, 4, 118, g.pick(-1, 1) * 1.6));
    g.add(g.portal(150, 420, 650, 420, 28, { twoWay: true }), g.portal(250, 700, 550, 200, 24));
    g.sym(g.shape('diamond', 215, 290, 40, 52, { paint: 1 }), g.shape('diamond', 215, 570, 40, 52, { paint: 1 }));
    g.pegs(110, 885);
  }, { spread: 0.36 }],

  // ---------- fans ----------
  ['Crosswind', 'fans', 'ice', 'Gusts from both sides at different heights. Lean into it.', (g) => {
    g.add(g.fan(14, 300, -12, 100, 560, g.r(700, 1000)), g.fan(786, 560, 192, 100, 560, g.r(700, 1000)));
    g.rows([2, 3, 2], 220, 680, (x, y, i, row) => g.shape('kite', x, y, 40, 52, { paint: 1 + (row % 2) }));
    g.pegs(110, 885, { sx: 78, sy: 60 });
  }, { spread: 0.36, lopsided: true }],
  ['Geyser', 'fans', 'terracotta', 'Three vents blow whenever they feel like it, which is always.', (g) => {
    g.add(g.fan(400, 730, -90, 90, 480, 1500)); g.sym(g.fan(170, 640, -90, 80, 330, 1350));
    g.add(g.shape('diamond', 400, 772, 54, 32, { paint: 1 })); g.sym(g.shape('diamond', 170, 680, 50, 30, { paint: 1 }));
    g.sym(g.shape('gem', 285, 330, 38, 52), g.shape('gem', 285, 560, 34, 46));
    g.pegs(110, 210, { sx: 90 }); g.pegs(800, 885, { sx: 72, sy: 42 });
  }, { spread: 0.38 }],
  ['Wind Tunnel', 'fans', 'carbon', 'A straight draught up the middle and calm air at the edges.', (g) => {
    g.add(g.fan(400, 810, -90, 140, 510, g.r(2300, 2700)));
    g.add(g.shape('kite', 400, 846, 82, 34, { paint: 1 }), g.shape('drop', 400, 290, 98, 90));
    g.sym(g.bar(250, 480, 296, 450, 7, { paint: 1 }), g.bar(250, 630, 296, 600, 7, { paint: 1 }));
    g.teeth([400, 560, 720], 74);
    g.pegs(120, 885, { sx: 78, sy: 54 });
  }, { spread: 0.2, pay: 'spread' }],
  ['Hot Air', 'fans', 'sunset', 'Balloons in an updraft. Marbles float before they fall.', (g) => {
    g.sym(g.shape('drop', 200, 230, 60, 74), g.shape('drop', 200, 520, 60, 74, { paint: 2 })); g.add(g.shape('drop', 400, 380, 66, 80, { paint: 1 }));
    g.sym(g.fan(200, 800, -90, 90, 275, 2700)); g.add(g.fan(400, 800, -90, 100, 405, 2700));
    g.sym(g.shape('diamond', 200, 836, 54, 24)); g.add(g.shape('diamond', 400, 836, 58, 24));
    g.pegs(110, 1085, { sx: 80, sy: 60 });
  }, { spread: 0.4, h: 1200 }],
  ['Chimney', 'fans', 'concrete', 'One hot flue. In at the bottom, out at the top.', (g) => {
    g.walls([325, 475], 330, 640, { paint: 1 }, 12);
    g.add(g.fan(400, 700, -90, 120, 470, 2700), g.shape('diamond', 400, 740, 70, 32), g.shape('drop', 400, 170, 34, 44, { paint: 2 }));
    g.sym(g.shape('house', 190, 330, 62, 60), g.wheel(180, 540, 5, 74), g.bumper(270, 200, 24, 380));
    g.pegs(110, 885, { sx: 74, sy: 58 });
  }, { spread: 0.38 }],

  // ---------- ramps ----------
  ['Zigzag', 'ramps', 'birch', 'Down one side, down the other, then hope for a gap.', (g) => {
    g.ramps(140, 190, 2, { slope: g.r(0.13, 0.15), gap: 105 });
    g.sieve(520, 0.15, [g.r(250, 280), g.r(410, 440), g.r(560, 590)], { width: 46, end: 110, paint: 2 });
    g.pegs(725, 1085, { sx: 74, sy: 52 });
  }, { h: 1200, lopsided: true }],
  ['Fire Escape', 'ramps', 'terracotta', 'Short landings bolted to both walls.', (g) => {
    g.ramps(170, 122, 5, { slope: 0.22, len: g.r(325, 345), t: 18, kick: 50 });
    g.pegs(790, 1085, { sx: 72, sy: 50 });
  }, { pay: 'spread', h: 1200 }],
  ['Log Flume', 'ramps', 'lagoon', 'Slick chutes and a wheel at every turn.', (g) => {
    g.ramps(190, 215, 3, { slope: 0.2, len: 470, last: 270, surface: 'ice', kick: 90, paint: 0 });
    g.add(g.wheel(650, 270, 5, 60), g.wheel(560, 720, 6, 90));
    g.pegs(760, 1085, { sx: 74, sy: 52 });
  }, { lopsided: true, h: 1200 }],
  ['Slalom', 'ramps', 'ice', 'Icy banks with gates to miss.', (g) => {
    g.ramps(170, 150, 4, { slope: 0.24, len: g.r(360, 390), surface: 'ice', kick: 50 });
    for (const [x, y] of [[520, 215], [280, 365], [520, 515], [280, 665]]) g.dots([[x, y], [x < 400 ? x - 90 : x + 90, y + 20]], 11, { paint: 1 });
    g.pegs(780, 1085, { sx: 74, sy: 50 });
  }, { pay: 'jackpot', h: 1200 }],
  ['Bobsled', 'ramps', 'enamel', 'Three icy runs, then a long scatter at the bottom.', (g) => {
    g.ramps(190, 215, 3, { slope: 0.22, len: g.r(500, 530), last: g.r(300, 380), surface: 'ice', paint: 2 });
    g.pegs(770, 1085, { sx: 74, sy: 54 });
  }, { h: 1200, cups: 9 }],

  // ---------- floors with holes ----------
  ['Leaky Pipe', 'sieves', 'concrete', 'Three pipes, all of them dripping.', (g) => {
    [190, 380, 570].forEach((y, k) => g.sieve(y, 0.13, [g.r(170, 230), g.r(330, 390), g.r(500, 570)], { width: 46, flip: k % 2 === 1, paint: k }));
    g.pegs(775, 885, { sx: 74, sy: 54 });
  }],
  ['Cheese Board', 'sieves', 'honey', 'More holes than cheese.', (g) => {
    [180, 320, 460, 600].forEach((y, k) => g.sieve(y, 0.1, Array.from({ length: 5 }, (_, i) => 105 + i * 125 + g.r(-18, 18)), { width: 48, flip: k % 2 === 1, end: 70, paint: k % 3 }));
    g.pegs(765, 885, { sx: 74, sy: 56 });
  }, { spread: 0.36, cups: 9 }],
  ['Mind the Gap', 'sieves', 'enamel', 'Fast marbles clear the gaps. Slow ones find out what is below.', (g) => {
    g.sieve(150, 0.18, [280, 440, 600], { width: 72, end: 86 });
    g.sieve(400, 0.18, [220, 370, 520], { width: 70, end: 86, flip: true, paint: 1 });
    g.pegs(610, 885, { sx: 74, sy: 54 });
  }, { pay: 'spread' }],

  // ---------- interlocking teeth ----------
  ['Zipper', 'teeth', 'carbon', 'Teeth from both sides, closing as you go.', (g) => {
    g.zip(210, 780, 6, 345, { up: 0.42, down: 0.12 });
    g.pegs(840, 1085, { sx: 70, sy: 50 });
  }, { h: 1200 }],
  ['Crocodile', 'teeth', 'forest', 'Long jaws. Bounce off the tongue.', (g) => {
    g.teeth([190, 330, 470, 610], g.r(200, 230), {});
    for (const y of [260, 400, 540]) g.add(g.shape('drop', 400, y + 10, 34, 46, { surface: 'bouncy' }));
    g.add(g.spin(400, 690, 2, 70, 2.2));
    g.pegs(740, 885, { sx: 74, sy: 48 });
  }, { spread: 0.24 }],
  ['Stalactites', 'teeth', 'slate', 'Pointed rock from above, pointed rock from below.', (g) => {
    g.rows([4, 3, 4], 220, 640, (x, y, i, row) => g.block([[x, y - 50], [x + 26, y - 26], [x + 8, y + 80], [x, y + 92], [x - 8, y + 80], [x - 26, y - 26]], { paint: row % 3 }));
    g.teeth([330, 545, 760], 84, { paint: 2 });
    g.pegs(120, 885, { sx: 68, sy: 58, r: 6 });
  }, { spread: 0.4 }],

  // ---------- funnels ----------
  ['Wine Glass', 'funnels', 'sunset', 'Pour everyone in at the top. The stem does the rest.', (g) => {
    g.funnel(150, 430, 120, { out: 0.12 });
    g.walls([328, 472], 420, 560, {}, 10);
    g.add(g.shape('kite', 400, 660, 74, 52, { paint: 1 }), g.bumper(400, 250, 28, 380));
    g.sym(g.shape('diamond', 210, 690, 48, 46, { paint: 1 }));
    g.pegs(600, 885, { sx: 72, sy: 50 });
  }, { spread: 0.38, pay: 'spread' }],
  ['Bottleneck', 'funnels', 'forest', 'One gap, one spinner, and a queue.', (g) => {
    g.funnel(160, 400, 150, { out: 0.45 });
    g.add(g.spin(400, 385, 2, 46, 2.8));
    g.rows([2, 3], 590, 720, (x, y, i, row) => g.shape('hex', x, y, 44, 48, { paint: 1 + row }));
    g.pegs(500, 885, { sx: 72, sy: 52 });
  }, { spread: 0.4 }],
  ['Double Hourglass', 'funnels', 'terracotta', 'Squeeze, spread, squeeze again.', (g) => {
    g.funnel(130, 330, 130, { out: 0.35 });
    g.funnel(560, 760, 190, { out: 0.3, o: { paint: 1 } });
    g.add(g.bumper(400, 450, 34, 420), g.wheel(400, 730, 4, 48));
    g.sym(g.shape('diamond', 230, 540, 36, 46, { paint: 2 }));
    g.pegs(440, 600, { sx: 78 }); g.pegs(850, 1085, { sx: 72, sy: 50 });
  }, { h: 1200, spread: 0.4 }],
  ['Sand Timer', 'funnels', 'birch', 'The board opens wide once you are through the neck.', (g) => {
    g.funnel(180, 420, 140, { out: 0.8 });
    g.add(g.shape('diamond', 400, 520, 40, 48, { paint: 1 }));
    g.pegs(560, 885, { sx: 60, sy: 48, r: 6 });
    g.sym(g.peg(300, 200, 12, { paint: 2 }), g.peg(180, 130, 12, { paint: 2 })); g.add(g.peg(400, 150, 12, { paint: 2 }));
  }, { spread: 0.4, pay: 'mega' }],

  // ---------- curves ----------
  ['Half Pipe', 'curves', 'soda', 'Big smooth walls that throw marbles back into the middle.', (g) => {
    g.sym(g.curve(-4, 120, 60, 330, 250, 420, 9), g.curve(-4, 480, 60, 650, 230, 730, 9, { paint: 1 }));
    g.add(g.bumper(400, 300, 34, 440), g.shape('gem', 400, 540, 62, 64, { paint: 1 }), g.shape('kite', 400, 740, 48, 52));
    g.pegs(790, 885, { sx: 72, sy: 46 });
  }, { spread: 0.38 }],
  ['Umbrella Stand', 'curves', 'lagoon', 'Open umbrellas in the rain. It is raining marbles.', (g) => {
    g.rows([2, 3, 2, 3], 210, 700, (x, y, i, row, n) => { const w = n === 2 ? 98 : 72; return [g.curve(x - w, y + 44, x, y - 14, x + w, y + 44, 8, { paint: (i + row) % 3 }), g.bar(x, y + 6, x, y + 66, 6)]; });
    g.pegs(810, 885, { sx: 72, sy: 40 });
  }, { spread: 0.4 }],
  ['Big Top', 'curves', 'candy', 'A striped tent, a high wire, and no net.', (g) => {
    g.sym(g.curve(396, 170, 280, 240, 190, 370, 11, { paint: 1 }), g.curve(396, 350, 330, 390, 280, 470, 9, { paint: 2 }));
    g.add(g.shape('diamond', 400, 160, 22, 40), g.shape('diamond', 400, 342, 20, 34));
    g.teeth([500], 130); g.sym(g.bumper(215, 680, 28, 440)); g.add(g.spin(400, 620, 3, 74, 1.8));
    g.pegs(120, 885, { sx: 74, sy: 52 });
  }, { spread: 0.4, pay: 'spread' }],
  ['Igloo', 'curves', 'ice', 'Domes of packed snow, smallest at the bottom.', (g) => {
    g.add(g.curve(190, 380, 400, 170, 610, 380, 13)); g.rows([2], 460, 460, (x, y) => g.curve(x - 110, y + 90, x, y, x + 110, y + 90, 11, { paint: 2 }));
    g.rows([3], 650, 650, (x, y) => g.curve(x - 70, y + 60, x, y, x + 70, y + 60, 9, { paint: 1 }));
    g.pegs(130, 885, { sx: 72, sy: 54 });
  }, { spread: 0.36 }],

  // ---------- rocks ----------
  ['Boulder Field', 'rocks', 'slate', 'Big rocks, narrow paths.', (g) => {
    g.rocks(130, 800, 14, 52, 80, { o: () => ({ paint: g.pick(0, 0, 2) }) });
    g.pegs(130, 885, { sx: 70, sy: 54 });
  }, { spread: 0.4 }],
  ['Asteroid Belt', 'rocks', 'night', 'Loose rocks of every size and no map.', (g) => {
    g.rocks(130, 800, 26, 24, 62, { mirror: false, o: () => ({ paint: g.pick(0, 1, 2) }) });
    g.pegs(130, 885, { sx: 74, sy: 58, r: 5 });
  }, { spread: 0.4, lopsided: true, pay: 'spread' }],
  ['River Stones', 'rocks', 'lagoon', 'Small smooth stones, close together.', (g) => {
    g.rocks(130, 850, 30, 24, 36, { o: () => ({ paint: g.pick(0, 0, 1, 2) }) });
    g.pegs(840, 885, { sx: 70, sy: 46 });
  }, { spread: 0.42, cups: 11 }],
  ['Archipelago', 'rocks', 'sunset', 'Three large islands and a scatter of small ones.', (g) => {
    g.rocks(140, 760, 3, 96, 112, { mirror: false }); g.rocks(130, 820, 14, 22, 34, { mirror: false, o: () => ({ paint: g.pick(1, 2) }) });
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4, lopsided: true }],

  // ---------- peg patterns ----------
  ['Sunflower', 'pegs', 'honey', 'Pegs in a sunflower spiral around one large seed.', (g) => {
    g.add(g.shape('lantern', 400, 470, 56, 58, { paint: 1 }));
    g.dots(Array.from({ length: 150 }, (_, i) => { const a = i * 2.39996, q = 31.5 * Math.sqrt(i + 1); return [400 + Math.cos(a) * q, 470 + Math.sin(a) * q]; }), 7);
    g.pegs(130, 885, { sx: 66, sy: 52 });
  }, { spread: 0.4 }],
  ['Ripple', 'pegs', 'lagoon', 'Someone dropped a stone in the pond.', (g) => {
    g.add(g.bumper(400, 450, 40, 440));
    [100, 165, 230, 295, 360].forEach((q, k) => g.ring(400, 450, q, Math.floor((q * 6.283) / g.r(56, 62)), 7, { paint: k % 3 }, (k % 2) / 2));
    g.pegs(700, 885, { sx: 66, sy: 50 });
  }, { spread: 0.42 }],
  ['Bullseye', 'pegs', 'enamel', 'Rings of pegs around a loose wheel. The hardest cup pays 100.', (g) => {
    g.add(g.wheel(400, 460, 6, 62));
    [118, 190, 262].forEach((q, k) => g.ring(400, 460, q, Math.floor((q * 6.283) / 58), k === 1 ? 10 : 7, { paint: k % 2 ? 1 : 2 }, (k % 2) / 2));
    g.pegs(120, 885, { sx: 78, sy: 60 });
  }, { spread: 0.36, pay: 'mega' }],
  ['Spiral Galaxy', 'pegs', 'night', 'Four arms of stars around a turning core.', (g) => {
    g.add(g.spin(400, 450, 4, 60, g.pick(-1, 1) * 1.5));
    const tw = g.r(2.2, 2.8), pts = [];
    for (let arm = 0; arm < 4; arm++) for (let k = 0; k < 9; k++) { const q = 105 + k * 34, a = (arm * Math.PI) / 2 + (k / 9) * tw; pts.push([400 + Math.cos(a) * q, 450 + Math.sin(a) * q, 7 + (k % 3) * 2, { paint: arm % 2 ? 1 : 2 }]); }
    g.dots(pts); g.pegs(110, 885, { sx: 74, sy: 58, r: 5 });
  }, { spread: 0.38 }],
  ['Constellation', 'pegs', 'slate', 'A clear night. Trace your own path between the stars.', (g) => {
    g.dots(Array.from({ length: 260 }, () => [g.r(30, 770), g.r(130, 880), g.pick(5, 6, 7, 10, 13), { paint: g.pick(0, 0, 0, 1, 2) }]));
  }, { spread: 0.42, lopsided: true, pay: 'spread' }],
  ['Corduroy', 'pegs', 'terracotta', 'Pegs in wavy columns that carry marbles sideways.', (g) => {
    const f = g.r(150, 190), amp = g.r(26, 40);
    for (let k = 0; k < 11; k++) g.dots(Array.from({ length: 16 }, (_, i) => { const y = 130 + i * 48; return [40 + k * 72 + Math.sin(y / f * 6.283) * amp, y + (k % 2 ? 24 : 0)]; }), 8, { paint: k % 3 });
  }, { spread: 0.42, cups: 11 }],
  ['Snowflake', 'pegs', 'ice', 'Six arms, and no two games alike.', (g) => {
    const at = (a, q) => [400 + Math.cos(a) * q, 460 + Math.sin(a) * q], pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 6;
      for (let q = 84; q < 310; q += 45) pts.push([...at(a, q), 9]);
      for (const q of [174, 264]) for (const s of [1, -1]) for (const d of [48, 92]) { const [x, y] = at(a, q); pts.push([x + Math.cos(a + s) * d, y + Math.sin(a + s) * d, 7, { paint: 1 }]); }
    }
    g.add(g.bumper(400, 460, 34, 420)); g.dots(pts); g.pegs(110, 885, { sx: 74, sy: 56, r: 5 });
  }, { spread: 0.38 }],

  // ---------- slats ----------
  ['Venetian Blinds', 'slats', 'birch', 'Every row leans the other way.', (g) => {
    const d = g.r(28, 36);
    g.slats(150, 850, 88, 74, 58, (row) => (row % 2 ? d : -d), (row) => ({ paint: row % 3 }));
  }, { spread: 0.42 }],
  ['Herringbone', 'slats', 'brass', 'Tidy little slats. Untidy results.', (g) => {
    const d = g.r(36, 44);
    g.slats(150, 860, 80, 70, 50, (row, i) => ((i + row) % 2 ? d : -d), (row, i) => ({ paint: (i + row) % 2 ? 1 : 0 }));
  }, { spread: 0.42, cups: 11 }],
  ['Picket Fence', 'slats', 'forest', 'Upright pickets with just enough space between them.', (g) => {
    for (const [y, n] of [[210, 7], [370, 8], [530, 7], [690, 8]]) g.walls(Array.from({ length: n }, (_, i) => 400 + (i - (n - 1) / 2) * 96), y - 34, y + 34, { paint: n === 8 ? 2 : 1 }, 9);
    for (const y of [130, 290, 450, 610, 770]) g.pegs(y, y, { sx: 64, r: 9, inset: 48 });
    g.pegs(835, 885, { sx: 66, sy: 48 });
  }, { spread: 0.42 }],
  ['Basket Weave', 'slats', 'honey', 'Over, under, over, under.', (g) => {
    g.slats(160, 800, 118, 92, 66, (row, i) => ((i + row) % 2 ? g.r(12, 18) : 90), (row, i) => ({ paint: (i + row) % 2 ? 1 : 2 }), 8);
    g.pegs(860, 885, { sx: 70, sy: 46 });
  }, { spread: 0.42, lopsided: true }],

  // ---------- lanes ----------
  ['Organ Pipes', 'lanes', 'brass', 'Pipes of every length. Listen to them fill up.', (g) => {
    const xs = [1, 2, 3, 4, 5, 6].map((k) => (k * 800) / 7), top = [430, 330, 230, 230, 330, 430];
    xs.forEach((x, i) => g.walls([x], top[i], 640, { paint: i % 2 }, 11));
    for (let k = 0; k < 7; k++) { const x = ((k + 0.5) * 800) / 7; for (let j = 0; j < 4; j++) g.dots([[x + (j % 2 ? 9 : -9), 420 + j * 70]], 9); }
    g.pegs(140, 885, { sx: 66, sy: 50 });
  }, { spread: 0.44 }],
  ['Swim Lanes', 'lanes', 'ice', 'Five lanes with two wheels in each. Pick a fast one.', (g) => {
    g.walls([160, 320, 480, 640], 230, 660, { paint: 1 }, 7);
    g.rows([5, 5], 320, 570, (x, y, i, row) => g.wheel(x, y + (i % 2 ? 30 : -20), 3 + ((i + row) % 2), 42));
    g.pegs(740, 885, { sx: 66, sy: 48 });
  }, { spread: 0.44, pay: 'spread' }],
  ['Bamboo', 'lanes', 'forest', 'Tall stems at all heights. Slip through sideways if you can.', (g) => {
    for (let k = 0; k < 7; k++) { const x = 100 + k * 100; let y = 170 + g.r(0, 90); while (y < 700) { const l = g.r(80, 150); g.walls([x], y, y + l, { paint: g.pick(0, 0, 2) }, 9); y += l + g.r(75, 110); } }
    for (let k = 0; k < 8; k++) g.dots(Array.from({ length: 5 }, (_, j) => [50 + k * 100, 210 + j * 130 + (k % 2) * 60]), 7);
    g.pegs(815, 885, { sx: 68, sy: 46 });
  }, { spread: 0.44, lopsided: true }],
  ['Bowling Alley', 'lanes', 'birch', 'Ten pins at the end of a long gutter.', (g) => {
    g.sym(g.block([[-6, 200], [150, 290], [150, 560], [-6, 640]]));
    g.sym(g.shape('kite', 260, 230, 34, 44, { paint: 1 })); g.add(g.bumper(400, 330, 30, 400));
    [1, 2, 3, 4].forEach((n, r) => { for (let i = 0; i < n; i++) g.add(g.shape('drop', 400 + (i - (n - 1) / 2) * 92, 470 + r * 86, 20, 30, { paint: 1 })); });
    g.pegs(690, 885, { sx: 72, sy: 50 });
  }, { spread: 0.36, pay: 'jackpot' }],

  // ---------- pictures ----------
  ['Heartbreaker', 'pictures', 'candy', 'One big heart. It bounces you right back.', (g) => {
    g.add(g.shape('heart', 400, 420, 182, 190));
    g.sym(g.shape('heart', 130, 690, 52, 54, { paint: 2 }));
    g.pegs(130, 885, { sx: 74, sy: 56 });
  }, { spread: 0.4 }],
  ['Crown Jewels', 'pictures', 'brass', 'Heavy is the head. Mind the points.', (g) => {
    const [x, y, a, b] = [400, 370, 190, 140];
    // Velvet between the points, sloped so nothing can settle there.
    g.add(g.block([[0, -1.04], [0.86, -0.78], [0.36, -0.36], [0, -0.5], [-0.36, -0.36], [-0.86, -0.78]].map(([u, v]) => [x + u * a, y + v * b]), { paint: 1 }), g.shape('crown', x, y, a, b));
    g.sym(g.shape('gem', 120, 330, 46, 52, { paint: 1 })); g.rows([4], 640, 640, (u, v, i) => g.shape('gem', u, v, 42, 48, { paint: 1 + (i % 2) }));
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4, pay: 'mega' }],
  ['Lift Off', 'pictures', 'night', 'Everyone lands on the nose cone. Nobody stays there.', (g) => {
    g.add(g.shape('rocket', 400, 440, 130, 260, { paint: 1 }));
    g.sym(g.shape('star', 130, 260, 48, 48, { paint: 2 }), g.shape('star', 170, 520, 56, 56), g.fan(300, 850, -90, 70, 150, 900));
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4, pay: 'spread' }],
  ['Turtle Crossing', 'pictures', 'lagoon', 'They were here first. Go around.', (g) => {
    g.add(g.shape('turtle', 400, 290, 170, 130)); g.sym(g.shape('turtle', 180, 570, 112, 92, { paint: 1 }));
    g.add(g.shape('drop', 400, 610, 34, 50, { paint: 2 }));
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.38 }],
  ['Thunderbolt', 'pictures', 'carbon', 'It strikes twice here.', (g) => {
    g.add(g.shape('bolt', 270, 360, 130, 210), g.shape('bolt', 560, 540, 120, 200, { paint: 1 }));
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4, lopsided: true, pay: 'jackpot' }],
  ['Toadstools', 'pictures', 'forest', 'Springy caps. Best not eaten.', (g) => {
    const m = (x, y, a) => g.shape('mushroom', x, y, a, a * 0.9, { surface: 'bouncy' });
    g.add(m(400, 290, 120)); g.sym(m(165, 440, 84), m(290, 640, 66)); 
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4 }],
  ['Ghost Town', 'pictures', 'night', 'Something is standing where the marbles should go.', (g) => {
    g.add(g.shape('ghost', 400, 310, 96, 112, { paint: 1 })); g.sym(g.shape('ghost', 165, 510, 72, 84), g.shape('house', 320, 660, 56, 56, { paint: 2 }));
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4 }],
  ['Bell Tower', 'pictures', 'brass', 'Rung by whoever gets there first.', (g) => {
    g.add(g.shape('bell', 400, 310, 140, 150)); g.sym(g.shape('bell', 175, 590, 84, 92, { paint: 1 })); g.add(g.shape('bell', 400, 670, 64, 72, { paint: 2 }));
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4, pay: 'spread' }],
  ['Ice Cream Social', 'pictures', 'soda', 'Two scoops of trouble in a cone.', (g) => {
    g.rows([2, 3], 300, 600, (x, y, i, row) => g.shape('cone', x, y, row ? 58 : 84, row ? 98 : 136, { paint: (i + row) % 3 }));
    g.pegs(130, 885, { sx: 72, sy: 56 });
  }, { spread: 0.4 }],
  ['Home Sweet Home', 'pictures', 'terracotta', 'A quiet street until the marbles moved in.', (g) => {
    g.rows([2, 3, 2], 260, 700, (x, y, i, row, n) => g.shape('house', x, y, n === 2 ? 92 : 72, n === 2 ? 84 : 70, { paint: (i + row) % 3 }));
    g.pegs(130, 885, { sx: 70, sy: 54 });
  }, { spread: 0.42 }],

  // ---------- a different feel ----------
  ['Moonwalk', 'feel', 'slate', 'One-third gravity. Everything takes its time.', (g) => {
    g.rocks(150, 780, 9, 46, 74); g.sym(g.bumper(g.r(110, 200), 640, 26, 300));
    g.pegs(130, 885, { sx: 78, sy: 60 });
  }, { spread: 0.4, gravity: 330 }],
  ['Heavy Metal', 'feel', 'carbon', 'Double gravity and steel everywhere.', (g) => {
    g.rows([3, 4, 3, 4], 200, 740, (x, y, i, row, n) => g.shape('hex', x, y, n === 3 ? 62 : 48, n === 3 ? 60 : 50, { paint: (i + row) % 3 }));
    g.pegs(130, 1085, { sx: 70, sy: 54 }); g.rows([3], 900, 900, (x, y, i) => g.spin(x, y, 3, 62, i % 2 ? 2 : -2));
  }, { spread: 0.4, gravity: 1800, h: 1200 }],
  ['Small Change', 'feel', 'honey', 'Tiny marbles in a tight peg board.', (g) => {
    g.rows([3, 2, 3], 230, 650, (x, y, i, row) => g.shape('lantern', x, y, 46, 48, { paint: 1 + (row % 2) }));
    g.pegs(110, 900, { sx: 50, sy: 42, r: 5, inset: 30 });
  }, { spread: 0.4, ballRadius: 7, cups: 11 }],
  ['Bowling Balls', 'feel', 'enamel', 'Oversized marbles that barely fit.', (g) => {
    g.rows([3, 2, 3], 230, 640, (x, y, i, row) => g.shape('kite', x, y, 54, 60, { paint: 1 + (row % 2) }));
    g.teeth([435], 70);
    g.pegs(130, 870, { sx: 100, sy: 74, r: 9, inset: 50 });
  }, { spread: 0.36, ballRadius: 15, cups: 7 }],
  ['Wide Open', 'feel', 'birch', 'An extra-wide board with room to wander.', (g) => {
    g.rows([5, 4, 5], 220, 620, (x, y, i, row, n) => (n === 4 ? g.wheel(x, y, 5, 70) : g.shape('diamond', x, y, 54, 60, { paint: i % 3 })));
    g.pegs(130, 785, { sx: 76, sy: 56 });
  }, { w: 1100, h: 900, cups: 11, spread: 0.36, pay: 'spread' }],
  ['The Tower', 'feel', 'terracotta', 'Tall and narrow. The long way down is the only way.', (g) => {
    g.zip(230, 690, 4, 285, { up: 0.42, down: 0.25 });
    g.add(g.spin(300, 860, 4, 96, g.pick(-1.6, 1.6)));
    g.pegs(990, 1235, { sx: 66, sy: 50 });
  }, { w: 600, h: 1350, cups: 7 }],
];
