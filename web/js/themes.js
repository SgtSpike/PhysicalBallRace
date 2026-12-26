// Each theme is a set of physical materials, not just colours: rough/metal/
// coat control how the studio light lands on the piece.
const m = (color, rough = 0.55, metal = 0, coat = 0) => ({ color, rough, metal, coat });

export const THEMES = {
  birch: {
    label: 'Birch & paint', backdrop: '#b9cbc4', board: '#efe6d3', grain: 'wood',
    solid: m('#c98f4e', 0.6), paints: [m('#c5402f', 0.4, 0, 0.5), m('#22577a', 0.4, 0, 0.5)],
    rail: m('#8d5b2e', 0.55), peg: m('#38424a', 0.35, 0, 0.6), rubber: '#e2543a', motion: m('#22577a', 0.35, 0, 0.6), cup: '#22577a', cupInk: '#fff6e2',
  },
  enamel: {
    label: 'Blue enamel', backdrop: '#17408f', board: '#eef0ea', grain: 'speckle',
    solid: m('#1c4fb4', 0.22, 0, 1), paints: [m('#e6432f', 0.22, 0, 1), m('#f4b81c', 0.22, 0, 1)],
    rail: m('#0f2c66', 0.3, 0, 1), peg: m('#0f2c66', 0.25, 0, 1), rubber: '#e6432f', motion: m('#f4b81c', 0.25, 0, 1), cup: '#0f2c66', cupInk: '#ffffff',
  },
  soda: {
    label: 'Soda shop', backdrop: '#f2a78f', board: '#dff1e8', grain: 'plain',
    solid: m('#f0745c', 0.35, 0, 0.7), paints: [m('#2c8c7c', 0.35, 0, 0.7), m('#fbf3dd', 0.35, 0, 0.7)],
    rail: m('#2c8c7c', 0.35, 0, 0.7), peg: m('#23655c', 0.3, 0, 0.7), rubber: '#d8375f', motion: m('#fbf3dd', 0.35, 0, 0.7), cup: '#23655c', cupInk: '#eafaf2',
  },
  terracotta: {
    label: 'Terracotta', backdrop: '#7c3b26', board: '#f3dcc0', grain: 'speckle',
    solid: m('#b9552f', 0.85), paints: [m('#8c3a20', 0.85), m('#3f6b5c', 0.7)],
    rail: m('#6d2f1b', 0.8), peg: m('#4a2316', 0.6), rubber: '#dd9a22', motion: m('#3f6b5c', 0.5, 0, 0.4), cup: '#6d2f1b', cupInk: '#fbe6cd',
  },
  night: {
    label: 'Night arcade', backdrop: '#1b1233', board: '#33255c', grain: 'plain',
    solid: m('#7a5cd6', 0.3, 0, 0.9), paints: [m('#f2b632', 0.3, 0, 0.9), m('#2fc4b2', 0.3, 0, 0.9)],
    rail: m('#120b26', 0.35, 0, 0.8), peg: m('#cfc3f5', 0.25, 0, 0.8), rubber: '#ff5c8a', motion: m('#f2b632', 0.3, 0, 0.9), cup: '#120b26', cupInk: '#f6d98a',
  },
  concrete: {
    label: 'Concrete & hazard', backdrop: '#6f7672', board: '#cfd0ca', grain: 'speckle',
    solid: m('#85898a', 0.9), paints: [m('#f0a21e', 0.45, 0, 0.4), m('#3c4245', 0.7)],
    rail: m('#34393b', 0.6, 0.2), peg: m('#3c4245', 0.45, 0.4), rubber: '#e8501f', motion: m('#f0a21e', 0.4, 0, 0.5), cup: '#34393b', cupInk: '#ffc55a',
  },
  brass: {
    label: 'Slate & brass', backdrop: '#1f2b2a', board: '#3d504d', grain: 'speckle',
    solid: m('#c9a24d', 0.28, 0.85), paints: [m('#a2583a', 0.3, 0.85), m('#dfe3dd', 0.25, 0.8)],
    rail: m('#182120', 0.45, 0.3), peg: m('#e2c47c', 0.22, 0.9), rubber: '#d9573a', motion: m('#dfe3dd', 0.25, 0.85), cup: '#182120', cupInk: '#e9c876',
  },
  ice: {
    label: 'Ice rink', backdrop: '#7fb2cf', board: '#e9f3f8', grain: 'plain',
    solid: m('#5b9fc6', 0.12, 0, 1), paints: [m('#d8385e', 0.25, 0, 1), m('#20577a', 0.25, 0, 1)],
    rail: m('#20577a', 0.25, 0, 1), peg: m('#20577a', 0.2, 0, 1), rubber: '#d8385e', motion: m('#d8385e', 0.25, 0, 1), cup: '#20577a', cupInk: '#ffffff',
  },
  honey: {
    label: 'Honeycomb', backdrop: '#5a3712', board: '#fbe9b6', grain: 'plain',
    solid: m('#eda31d', 0.25, 0, 1), paints: [m('#c4660f', 0.25, 0, 1), m('#6b3d0e', 0.4, 0, 0.6)],
    rail: m('#6b3d0e', 0.4, 0, 0.6), peg: m('#6b3d0e', 0.35, 0, 0.6), rubber: '#d13f2c', motion: m('#6b3d0e', 0.4, 0, 0.6), cup: '#6b3d0e', cupInk: '#ffdf8f',
  },
  slate: {
    label: 'Slate', backdrop: '#2a3340', board: '#5b6878', grain: 'speckle',
    solid: m('#e8e4d8', 0.6), paints: [m('#f08a4b', 0.45, 0, 0.4), m('#93c5b5', 0.45, 0, 0.4)],
    rail: m('#1d2530', 0.5), peg: m('#f3efe4', 0.4, 0, 0.4), rubber: '#f08a4b', motion: m('#93c5b5', 0.4, 0, 0.5), cup: '#1d2530', cupInk: '#f3efe4',
  },
  forest: {
    label: 'Forest floor', backdrop: '#24452f', board: '#e3e6c6', grain: 'wood',
    solid: m('#4b7d3a', 0.6), paints: [m('#8a4f2a', 0.6), m('#d9822b', 0.45, 0, 0.5)],
    rail: m('#4a2f1c', 0.6), peg: m('#5b3a20', 0.5, 0, 0.4), rubber: '#c93b2b', motion: m('#d9822b', 0.4, 0, 0.6), cup: '#4a2f1c', cupInk: '#f3ecc9',
  },
  candy: {
    label: 'Candy shop', backdrop: '#e79abb', board: '#fff4f2', grain: 'plain',
    solid: m('#e8437f', 0.25, 0, 1), paints: [m('#3fb8ac', 0.25, 0, 1), m('#8a4fd0', 0.25, 0, 1)],
    rail: m('#8c2f62', 0.3, 0, 1), peg: m('#8c2f62', 0.25, 0, 1), rubber: '#f0832a', motion: m('#3fb8ac', 0.25, 0, 1), cup: '#8c2f62', cupInk: '#ffe9f1',
  },
  sunset: {
    label: 'Desert sunset', backdrop: '#5a2350', board: '#ffdcae', grain: 'speckle',
    solid: m('#d9532f', 0.7), paints: [m('#7a2d5c', 0.5, 0, 0.5), m('#f0a02c', 0.45, 0, 0.5)],
    rail: m('#4a1a42', 0.5, 0, 0.4), peg: m('#5a2350', 0.4, 0, 0.5), rubber: '#c2255c', motion: m('#7a2d5c', 0.35, 0, 0.7), cup: '#4a1a42', cupInk: '#ffd79a',
  },
  carbon: {
    label: 'Carbon', backdrop: '#14171a', board: '#30363c', grain: 'speckle',
    solid: m('#d8362c', 0.25, 0, 1), paints: [m('#e9ecee', 0.3, 0, 0.9), m('#7d8991', 0.3, 0.7)],
    rail: m('#0c0e10', 0.35, 0.3, 0.6), peg: m('#b9c3ca', 0.25, 0.8), rubber: '#ffb52e', motion: m('#e9ecee', 0.3, 0, 0.9), cup: '#0c0e10', cupInk: '#ff8d7d',
  },
  lagoon: {
    label: 'Lagoon', backdrop: '#0f5862', board: '#e2f3ea', grain: 'plain',
    solid: m('#17909a', 0.2, 0, 1), paints: [m('#f07a4a', 0.3, 0, 0.9), m('#f3cf5b', 0.3, 0, 0.9)],
    rail: m('#0a3f47', 0.3, 0, 0.9), peg: m('#0a3f47', 0.25, 0, 0.9), rubber: '#ec5a4a', motion: m('#f07a4a', 0.3, 0, 0.9), cup: '#0a3f47', cupInk: '#dff7ee',
  },
};

export const themeOf = (level) => THEMES[level.theme] || THEMES.birch;
