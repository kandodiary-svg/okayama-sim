  /* ================= 組み立て ================= */
  const AW = 1024, AH = 512, AT = { "lcd:ac": [0, 0, 256, 64], haz: [260, 0, 64, 56], prnd: [330, 0, 52, 260], shaken: [390, 0, 120, 120], tenken: [514, 0, 120, 120], radio: [640, 0, 336, 84], etc: [640, 90, 160, 40], idcard: [0, 70, 256, 180], notice: [390, 130, 240, 170], pay: [640, 136, 180, 260], tablet: [0, 256, 384, 240], fuel: [830, 90, 60, 60], tacho: [830, 156, 180, 50], clip: [830, 212, 180, 240], seat: [390, 306, 240, 90], farelist: [390, 400, 240, 108] };
  const DONE = {};
  const isType = (n) => !!TYPES[n];
  // 1 車種ぶんの形。1 回だけ作って使い回す
  function build(name, S, P) {
    if (DONE[name]) return DONE[name]; const T = Object.assign({ yaw: 0 }, TYPES[name]); const X = frame(S, P, T), B = Bld();
    shell(B, X); T.build(B, X); overhead(B, X); stickers(B, X); footrest(B, X); for (const s of [-1, 1]) belt(B, X, s, (T.beltZ === undefined ? (T.seams || S.gh.seams)[1] : T.beltZ) + X.zo - 0.02);
    const E = envOf(X), W = wheel(X.wheel), hubM = panel(T.hub[0], T.hub[1], T.hub[2], T.tilt), colB = Bld(); colB.add(column(X.col), hubM); B.add(colB);
    const mir = T.noMirror ? null : mirror(X), ped = pedals(X); if (mir && X.charm) { }
    return DONE[name] = { T, X, E, B, W, hubM, mir, ped, name };
  }
