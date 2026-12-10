import { sampleSakuraWind } from "./sakura-wind";

export type SakuraSceneVariant = "auth" | "hero" | "sidebar";

export type BlossomViewKind =
  | "front_pearl"
  | "front_blush"
  | "front_warm"
  | "angled_left"
  | "angled_right"
  | "cup_half"
  | "bud_round"
  | "bud_pointed";

export type DepthLayer = "far" | "back" | "mid" | "front";

/**
 * Hierarchical gnarled branch segment:
 * Main limbs are built from chains of 4–6 connected segments with slight irregular direction
 * kinks and swollen fork nodes so branches never look like uniform geometric arcs.
 */
export interface BranchSegment {
  id: number;
  parentId: number | null;
  /** 0 = main limb segment, 1 = asymmetric sub-branch, 2 = fine cluster twig */
  order: 0 | 1 | 2;
  /** Far pale atmospheric boughs render behind everything in Layer 0 */
  isFar: boolean;
  rootX: number;
  rootY: number;
  attachT: number;
  length: number;
  rStart: number;
  rEnd: number;
  /** Slight organic curve offset perpendicular to segment */
  curve: number;
  /** Subtle bark bulge factor near fork junctions */
  knotBulge: number;
  baseAngle: number;
  deltaAngle: number;
  omega: number;
  stiffness: number;
  damping: number;
  windFlex: number;
  phaseOffset: number;
  /** Computed world coordinates refreshed every simulation step */
  x0: number;
  y0: number;
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  worldAngle: number;
}

/**
 * Individual blossom or bud attached to a twig via an explicit curved pedicel (cuống mảnh)
 * and reddish-brown calyx cup (đài hoa). Grouped into distinct clusters with bare wood gaps.
 */
export interface BotanicalBloom {
  id: number;
  segmentId: number;
  /** Anchor position along parent segment [0.15..1.0] */
  t: number;
  /** Curved pedicel length (px) connecting branch node to calyx */
  pedicelLen: number;
  /** Pedicel angle offset relative to parent segment */
  pedicelAngle: number;
  /** Pedicel gentle droop/curve */
  pedicelCurve: number;
  kind: BlossomViewKind;
  size: number;
  rotOffset: number;
  layer: DepthLayer;
  flutterPhase: number;
  flutterSpeed: number;
  detached: boolean;
  regrowTimer: number;
  bloomScale: number;
  /** Live computed world coordinates of pedicel start (on branch) and flower head */
  ax: number;
  ay: number;
  wx: number;
  wy: number;
  worldDir: number;
}

export interface FallingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  kind: "teardrop" | "notched" | "mini_blossom";
  depth: 0 | 1 | 2;
  angle: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  swayPhase: number;
  age: number;
  maxAge: number;
  fromInteraction: boolean;
}

export interface TreeShakeResult {
  hit: boolean;
  detachedCount: number;
  originX: number;
  originY: number;
}

export interface SakuraTreeState {
  variant: SakuraSceneVariant;
  width: number;
  height: number;
  segments: BranchSegment[];
  blooms: BotanicalBloom[];
  particles: FallingParticle[];
  particleCap: number;
  windDir: 1 | -1;
  gustShedCooldown: number;
  ambientSpawnCooldown: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function evalQuad(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
): { x: number; y: number; angle: number } {
  const mt = 1 - t;
  const x = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
  const y = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
  const dx = 2 * mt * (cx - x0) + 2 * t * (x1 - cx);
  const dy = 2 * mt * (cy - y0) + 2 * t * (y1 - cy);
  return { x, y, angle: Math.atan2(dy, dx) };
}

interface MainLimbBlueprint {
  rx: number;
  ry: number;
  /** Chain of gnarled segments: [length, angleDeltaFromPrev, curve] (first angle is world angle) */
  steps: ReadonlyArray<{ len: number; angle: number; curve: number; hasCluster?: boolean }>;
  rBase: number;
  rTip: number;
  isFar?: boolean;
  clusterScale: number;
}

function getLimbBlueprints(
  variant: SakuraSceneVariant,
  w: number,
  h: number
): MainLimbBlueprint[] {
  if (variant === "hero") {
    // Part 4 (Ảnh 1 & Ảnh 2): Asymmetric refined top-left diagonal branch + top-cropped horizontal canopy
    // + fuller top-right corner bough + independent slender mid-right twig with wide sky gap
    const s = Math.min(w / 1180, 1.12);
    return [
      // Distant pale background canopy upper-left for soft atmospheric volume
      {
        rx: -18,
        ry: 46,
        rBase: 3.4 * s,
        rTip: 1.0 * s,
        isFar: true,
        clusterScale: 0.95,
        steps: [
          { len: 100 * s, angle: -0.22, curve: 8, hasCluster: true },
          { len: 92 * s, angle: 0.14, curve: -6, hasCluster: true },
          { len: 80 * s, angle: -0.08, curve: 6, hasCluster: true },
        ],
      },
      // Left main limb (Ảnh 1): enters diagonally upward-right above greeting, bare wood bridge on step 1
      {
        rx: -20,
        ry: 56,
        rBase: 5.2 * s,
        rTip: 1.1 * s,
        clusterScale: 1.05,
        steps: [
          { len: 82 * s, angle: -0.28, curve: 6, hasCluster: true },
          { len: 76 * s, angle: 0.12, curve: -7, hasCluster: false },
          { len: 76 * s, angle: -0.16, curve: 7, hasCluster: true },
          { len: 68 * s, angle: 0.18, curve: -5, hasCluster: true },
          { len: 56 * s, angle: -0.10, curve: 4, hasCluster: true },
        ],
      },
      // Top-center overhanging bough (Ảnh 1): skims along top edge with cropped blossoms & drooping bud twigs
      {
        rx: w * 0.34,
        ry: -8,
        rBase: 3.8 * s,
        rTip: 1.0 * s,
        clusterScale: 1.0,
        steps: [
          { len: 78 * s, angle: 0.16, curve: -7, hasCluster: true },
          { len: 74 * s, angle: -0.10, curve: 6, hasCluster: false },
          { len: 70 * s, angle: 0.14, curve: -6, hasCluster: true },
          { len: 54 * s, angle: 0.08, curve: 5, hasCluster: true },
        ],
      },
      // Distant soft bough behind top-right corner
      {
        rx: w + 18,
        ry: 16,
        rBase: 3.4 * s,
        rTip: 1.0 * s,
        isFar: true,
        clusterScale: 0.96,
        steps: [
          { len: 88 * s, angle: Math.PI - 0.16, curve: -6, hasCluster: true },
          { len: 76 * s, angle: 0.14, curve: 7, hasCluster: true },
        ],
      },
      // Top-right bough (Ảnh 2 upper cluster): asymmetric to left, lush blooms cropped by top/right edges
      {
        rx: w + 20,
        ry: 20,
        rBase: 5.4 * s,
        rTip: 1.1 * s,
        clusterScale: 1.12,
        steps: [
          { len: 82 * s, angle: Math.PI - 0.10, curve: -8, hasCluster: true },
          { len: 80 * s, angle: -0.18, curve: 9, hasCluster: true },
          { len: 70 * s, angle: 0.20, curve: -6, hasCluster: false },
          { len: 60 * s, angle: -0.12, curve: 6, hasCluster: true },
        ],
      },
      // Independent slender mid-right twig (Ảnh 2 middle cluster): separated by wide clear sky gap
      {
        rx: w + 14,
        ry: h * 0.48,
        rBase: 3.4 * s,
        rTip: 0.95 * s,
        clusterScale: 1.02,
        steps: [
          { len: 62 * s, angle: Math.PI + 0.09, curve: -5, hasCluster: false },
          { len: 58 * s, angle: -0.11, curve: 6, hasCluster: true },
          { len: 48 * s, angle: 0.08, curve: -4, hasCluster: true },
        ],
      },
    ];
  }

  if (variant === "sidebar") {
    // Lower-left lush backlit cherry blossom canopy rising over misty ridges above HoangLong card
    const s = Math.min(w / 264, 1.1);
    const baseY = h * 0.86;
    return [
      // Soft misty distant canopy behind main sidebar branches
      {
        rx: -16,
        ry: baseY - 36,
        rBase: 3.0 * s,
        rTip: 0.9 * s,
        isFar: true,
        clusterScale: 1.05,
        steps: [
          { len: 66 * s, angle: -0.66, curve: 8, hasCluster: true },
          { len: 58 * s, angle: 0.26, curve: -6, hasCluster: true },
          { len: 46 * s, angle: -0.12, curve: 5, hasCluster: true },
        ],
      },
      // Lower sweeping limb extending across bottom-left above user card
      {
        rx: -18,
        ry: baseY + 6,
        rBase: 4.8 * s,
        rTip: 1.0 * s,
        clusterScale: 1.06,
        steps: [
          { len: 64 * s, angle: -0.26, curve: -6, hasCluster: true },
          { len: 58 * s, angle: 0.14, curve: 7, hasCluster: false },
          { len: 54 * s, angle: -0.16, curve: -5, hasCluster: true },
          { len: 44 * s, angle: 0.12, curve: 4, hasCluster: true },
        ],
      },
      // Upper diagonal blooming branch rising toward mid-right of misty ridge
      {
        rx: -18,
        ry: baseY - 12,
        rBase: 4.4 * s,
        rTip: 0.95 * s,
        clusterScale: 1.08,
        steps: [
          { len: 62 * s, angle: -0.58, curve: 7, hasCluster: true },
          { len: 54 * s, angle: 0.20, curve: -6, hasCluster: true },
          { len: 46 * s, angle: -0.14, curve: 5, hasCluster: true },
        ],
      },
    ];
  }

  // "auth" (Login / Register / Sakura Preview) — refined asymmetric corner framing + wide open sky
  const s = Math.min(w / 1440, 1.15);
  return [
    // Distant pale sub-bough tucked softly behind top-left
    {
      rx: -20,
      ry: h * 0.19,
      rBase: 3.6 * s,
      rTip: 1.1 * s,
      isFar: true,
      clusterScale: 1.02,
      steps: [
        { len: 102 * s, angle: -0.18, curve: 9, hasCluster: true },
        { len: 90 * s, angle: 0.20, curve: -8, hasCluster: true },
        { len: 74 * s, angle: -0.10, curve: 6, hasCluster: true },
      ],
    },
    // Top-left main limb: refined dark bark sweeping upward-right cleanly past JetB Studio
    {
      rx: -22,
      ry: h * 0.145,
      rBase: 6.4 * s,
      rTip: 1.2 * s,
      clusterScale: 1.14,
      steps: [
        { len: 98 * s, angle: -0.25, curve: 8, hasCluster: true },
        { len: 92 * s, angle: 0.14, curve: -9, hasCluster: false },
        { len: 88 * s, angle: -0.16, curve: 9, hasCluster: true },
        { len: 76 * s, angle: 0.18, curve: -7, hasCluster: true },
        { len: 64 * s, angle: -0.10, curve: 5, hasCluster: true },
      ],
    },
    // Distant pale bough behind top-right corner
    {
      rx: w + 20,
      ry: h * 0.06,
      rBase: 3.6 * s,
      rTip: 1.0 * s,
      isFar: true,
      clusterScale: 1.0,
      steps: [
        { len: 94 * s, angle: Math.PI - 0.12, curve: -8, hasCluster: true },
        { len: 80 * s, angle: 0.16, curve: 7, hasCluster: true },
      ],
    },
    // Top-right bough (Ảnh 2 upper cluster): lush blossoms framing upper-right without entering headline
    {
      rx: w + 22,
      ry: h * 0.065,
      rBase: 6.2 * s,
      rTip: 1.2 * s,
      clusterScale: 1.16,
      steps: [
        { len: 92 * s, angle: Math.PI - 0.10, curve: -9, hasCluster: true },
        { len: 84 * s, angle: -0.14, curve: 10, hasCluster: true },
        { len: 74 * s, angle: 0.20, curve: -7, hasCluster: false },
        { len: 62 * s, angle: -0.14, curve: 6, hasCluster: true },
      ],
    },
    // Independent slender mid-right twig (Ảnh 2 middle cluster): wide open sky gap below top-right
    {
      rx: w + 18,
      ry: h * 0.47,
      rBase: 3.8 * s,
      rTip: 1.0 * s,
      clusterScale: 1.08,
      steps: [
        { len: 74 * s, angle: Math.PI + 0.10, curve: -7, hasCluster: false },
        { len: 68 * s, angle: -0.13, curve: 8, hasCluster: true },
        { len: 56 * s, angle: 0.11, curve: -5, hasCluster: true },
      ],
    },
  ];
}

function pickBlossomView(rand: () => number, isTip: boolean): BlossomViewKind {
  const r = rand();
  if (isTip) {
    if (r < 0.36) return "bud_pointed";
    if (r < 0.62) return "bud_round";
    if (r < 0.80) return "cup_half";
    return "front_pearl";
  }
  if (r < 0.16) return "bud_round";
  if (r < 0.28) return "bud_pointed";
  if (r < 0.44) return "cup_half";
  if (r < 0.56) return "angled_left";
  if (r < 0.68) return "angled_right";
  if (r < 0.80) return "front_pearl";
  if (r < 0.92) return "front_blush";
  return "front_warm";
}

export function createSakuraTreeState(
  variant: SakuraSceneVariant,
  width: number,
  height: number
): SakuraTreeState {
  const safeW = Math.max(120, width);
  const safeH = Math.max(120, height);
  const seed = variant === "auth" ? 5123 : variant === "hero" ? 8431 : 6197;
  const rand = mulberry32(seed);

  const segments: BranchSegment[] = [];
  const blooms: BotanicalBloom[] = [];
  let nextSegId = 1;
  let nextBloomId = 1;

  const spawnClusterOnSegment = (
    seg: BranchSegment,
    tCenter: number,
    scale: number,
    isTipCluster: boolean
  ) => {
    // Part 3: 4–7 open blossoms + 2–4 rose buds clustered richly around a real node/twig
    const flowerCount = seg.isFar
      ? 3 + Math.floor(rand() * 2)
      : isTipCluster
        ? 3 + Math.floor(rand() * 2)
        : 4 + Math.floor(rand() * 3);
    const budCount = seg.isFar
      ? 1 + Math.floor(rand() * 2)
      : 2 + Math.floor(rand() * 3);
    const total = flowerCount + budCount;

    for (let i = 0; i < total; i++) {
      const isBudSlot = i >= flowerCount;
      const kind: BlossomViewKind = isBudSlot
        ? rand() < 0.58
          ? "bud_pointed"
          : "bud_round"
        : pickBlossomView(rand, isTipCluster);
      const isBud = kind === "bud_round" || kind === "bud_pointed";

      const t = Math.max(0.16, Math.min(1.0, tCenter + (rand() - 0.5) * 0.34));
      const side = rand() < 0.5 ? 1 : -1;
      // Short-to-medium curved pedicels (7–22px) so blooms hug twigs with real 3D cluster volume
      const pedicelLen = (isBud ? 11 + rand() * 12 : 7 + rand() * 14) * scale;
      const pedicelAngle =
        side * (0.28 + rand() * 1.08) + (isBud && rand() < 0.55 ? 0.22 : 0);

      // Part 5: Explicit depth layering (far / back behind branch / mid / front covering branch)
      const layerRoll = rand();
      const layer: DepthLayer = seg.isFar
        ? "far"
        : isBud
          ? layerRoll < 0.45
            ? "back"
            : "mid"
          : layerRoll < 0.26
            ? "back"
            : layerRoll < 0.64
              ? "mid"
              : "front";

      const baseSize = isBud
        ? (13.5 + rand() * 6.0) * scale
        : (isTipCluster ? 23 + rand() * 11 : 28 + rand() * 16) * scale;

      blooms.push({
        id: nextBloomId++,
        segmentId: seg.id,
        t,
        pedicelLen,
        pedicelAngle,
        pedicelCurve: (rand() - 0.5) * 8,
        kind,
        size: baseSize,
        rotOffset: (rand() - 0.5) * 1.6,
        layer,
        flutterPhase: rand() * Math.PI * 2,
        flutterSpeed: 2.1 + rand() * 2.0,
        detached: false,
        regrowTimer: 0,
        bloomScale: 1,
        ax: 0,
        ay: 0,
        wx: 0,
        wy: 0,
        worldDir: 0,
      });
    }
  };

  for (const bp of getLimbBlueprints(variant, safeW, safeH)) {
    const isFar = Boolean(bp.isFar);
    const totalSteps = bp.steps.length;
    let prevSeg: BranchSegment | null = null;
    let lastSide = rand() < 0.5 ? 1 : -1;

    for (let i = 0; i < totalSteps; i++) {
      const st = bp.steps[i]!;
      const t0 = i / totalSteps;
      const t1 = (i + 1) / totalSteps;
      const rStart = bp.rBase + (bp.rTip - bp.rBase) * Math.pow(t0, 0.85);
      const rEnd = bp.rBase + (bp.rTip - bp.rBase) * Math.pow(t1, 0.85);
      const isLast = i === totalSteps - 1;

      const seg: BranchSegment = {
        id: nextSegId++,
        parentId: prevSeg ? prevSeg.id : null,
        order: 0,
        isFar,
        rootX: prevSeg ? 0 : bp.rx,
        rootY: prevSeg ? 0 : bp.ry,
        attachT: 1,
        length: st.len,
        rStart,
        rEnd,
        curve: st.curve,
        knotBulge: st.hasCluster ? 0.16 + rand() * 0.1 : 0.06,
        baseAngle: st.angle,
        deltaAngle: 0,
        omega: 0,
        stiffness: 18 - i * 1.1,
        damping: 5.6 - i * 0.25,
        windFlex: 0.012 + i * 0.014,
        phaseOffset: rand() * Math.PI * 2,
        x0: 0,
        y0: 0,
        cx: 0,
        cy: 0,
        x1: 0,
        y1: 0,
        worldAngle: 0,
      };
      segments.push(seg);
      prevSeg = seg;

      // Part 1 & 3: Asymmetric sub-branches at irregular spacing + direct node spur clusters on active segments
      if (st.hasCluster) {
        // Direct cluster hugging the main-branch fork node (keeps hasCluster: false segments cleanly bare)
        spawnClusterOnSegment(
          seg,
          0.46 + rand() * 0.28,
          bp.clusterScale * (isLast ? 0.88 : 1.04),
          isLast
        );

        const subCount = isFar ? 1 : isLast ? 2 : 1 + (rand() < 0.65 ? 1 : 0);
        for (let k = 0; k < subCount; k++) {
          // Alternate sides organically with occasional same-side droop
          lastSide = rand() < 0.78 ? -lastSide : lastSide;
          const attachT = isLast
            ? 0.52 + k * 0.34
            : 0.30 + rand() * 0.56;
          // Soft organic fork angle (22°–48°), some upward, some drooping gently down
          const subAngle = lastSide * (0.36 + rand() * 0.44);
          const subLen =
            st.len * (isLast ? 0.42 + rand() * 0.18 : 0.52 + rand() * 0.24);
          const subR0 = Math.max(1.2, (rStart + rEnd) * 0.36);
          const subR1 = Math.max(0.75, subR0 * 0.42);

          const subSeg: BranchSegment = {
            id: nextSegId++,
            parentId: seg.id,
            order: 1,
            isFar,
            rootX: 0,
            rootY: 0,
            attachT,
            length: subLen,
            rStart: subR0,
            rEnd: subR1,
            curve: (rand() - 0.5) * 14,
            knotBulge: 0.12,
            baseAngle: subAngle,
            deltaAngle: 0,
            omega: 0,
            stiffness: 14.5,
            damping: 4.5,
            windFlex: 0.068 + rand() * 0.032,
            phaseOffset: rand() * Math.PI * 2,
            x0: 0,
            y0: 0,
            cx: 0,
            cy: 0,
            x1: 0,
            y1: 0,
            worldAngle: 0,
          };
          segments.push(subSeg);

          // Each sub-branch carries a cohesive blossom+bud cluster toward its outer half
          spawnClusterOnSegment(
            subSeg,
            0.74,
            bp.clusterScale * (isLast ? 0.85 : 1.0),
            isLast
          );

          // Optional fine 3rd-order flowering twig splitting off longer foreground sub-branches
          if (!isFar && subLen > 40 && rand() < 0.55) {
            const twigSeg: BranchSegment = {
              id: nextSegId++,
              parentId: subSeg.id,
              order: 2,
              isFar: false,
              rootX: 0,
              rootY: 0,
              attachT: 0.58 + rand() * 0.24,
              length: subLen * (0.48 + rand() * 0.16),
              rStart: Math.max(0.95, subR1 * 1.15),
              rEnd: 0.7,
              curve: (rand() - 0.5) * 9,
              knotBulge: 0.05,
              baseAngle: -lastSide * (0.34 + rand() * 0.36),
              deltaAngle: 0,
              omega: 0,
              stiffness: 12.5,
              damping: 4.0,
              windFlex: 0.115,
              phaseOffset: rand() * Math.PI * 2,
              x0: 0,
              y0: 0,
              cx: 0,
              cy: 0,
              x1: 0,
              y1: 0,
              worldAngle: 0,
            };
            segments.push(twigSeg);
            spawnClusterOnSegment(twigSeg, 0.86, bp.clusterScale * 0.82, true);
          }
        }
      }

      // Tip of the main limb ends gently with lighter blossoms & rose-red buds
      if (isLast) {
        spawnClusterOnSegment(seg, 0.94, bp.clusterScale * 0.86, true);
      }
    }
  }

  const particleCap =
    variant === "auth" ? 50 : variant === "hero" ? 26 : 14;

  const state: SakuraTreeState = {
    variant,
    width: safeW,
    height: safeH,
    segments,
    blooms,
    particles: [],
    particleCap,
    windDir: 1,
    gustShedCooldown: 0.9,
    ambientSpawnCooldown: 0.6,
  };

  syncTreeGeometry(state, 0, 0);

  // Part 4: Only a few graceful loose petals below the canopy (not a thick noisy layer)
  const initialPetals = variant === "auth" ? 8 : variant === "hero" ? 4 : 2;
  for (let i = 0; i < initialPetals; i++) {
    state.particles.push(
      createFallingParticle(
        state,
        rand() * safeW,
        rand() * safeH,
        rand() < 0.72 ? "teardrop" : "notched",
        false,
        rand
      )
    );
  }

  return state;
}

function createFallingParticle(
  state: SakuraTreeState,
  x: number,
  y: number,
  kind: FallingParticle["kind"],
  fromInteraction: boolean,
  rand: () => number = Math.random
): FallingParticle {
  const depthRoll = rand();
  const depth: 0 | 1 | 2 = depthRoll < 0.25 ? 0 : depthRoll < 0.85 ? 1 : 2;
  const baseSize =
    kind === "mini_blossom"
      ? 9.0 + rand() * 4.2
      : ([5.5, 8.6, 12.2][depth] ?? 8.6) + rand() * 2.8;

  return {
    x,
    y,
    vx: fromInteraction
      ? (rand() - 0.35) * 90 + state.windDir * (26 + rand() * 36)
      : state.windDir * (14 + rand() * 18 + depth * 6),
    vy: fromInteraction
      ? -18 + rand() * 44
      : 19 + rand() * 18 + depth * 9,
    size: baseSize,
    kind,
    depth,
    angle: rand() * Math.PI * 2,
    spin: (rand() - 0.5) * (fromInteraction ? 4.0 : 2.1),
    flip: rand() * Math.PI * 2,
    flipSpeed: 2.3 + rand() * 2.2,
    swayPhase: rand() * Math.PI * 2,
    age: 0,
    maxAge: fromInteraction ? 6.5 + rand() * 3.5 : 14,
    fromInteraction,
  };
}

export function syncTreeGeometry(
  state: SakuraTreeState,
  timeSec: number,
  gust: number
): void {
  const segById = new Map<number, BranchSegment>();
  for (const s of state.segments) {
    segById.set(s.id, s);
    if (s.parentId === null) {
      s.x0 = s.rootX;
      s.y0 = s.rootY;
      s.worldAngle = s.baseAngle + s.deltaAngle;
    } else {
      const parent = segById.get(s.parentId)!;
      const attach = evalQuad(
        parent.x0,
        parent.y0,
        parent.cx,
        parent.cy,
        parent.x1,
        parent.y1,
        s.attachT
      );
      s.x0 = attach.x;
      s.y0 = attach.y;
      s.worldAngle = attach.angle + s.baseAngle + s.deltaAngle;
    }

    const cosA = Math.cos(s.worldAngle);
    const sinA = Math.sin(s.worldAngle);
    s.x1 = s.x0 + cosA * s.length;
    s.y1 = s.y0 + sinA * s.length;
    s.cx = (s.x0 + s.x1) * 0.5 - sinA * s.curve;
    s.cy = (s.y0 + s.y1) * 0.5 + cosA * s.curve;
  }

  for (const b of state.blooms) {
    const seg = segById.get(b.segmentId);
    if (!seg) continue;
    const pt = evalQuad(seg.x0, seg.y0, seg.cx, seg.cy, seg.x1, seg.y1, b.t);
    b.ax = pt.x;
    b.ay = pt.y;

    const flutter =
      Math.sin(timeSec * b.flutterSpeed + b.flutterPhase) * (0.045 + gust * 0.095);
    const dir = pt.angle + b.pedicelAngle + flutter + state.windDir * gust * 0.08;
    b.worldDir = dir;
    b.wx = pt.x + Math.cos(dir) * b.pedicelLen;
    b.wy = pt.y + Math.sin(dir) * b.pedicelLen;
  }
}

export function stepTreePhysics(
  state: SakuraTreeState,
  dt: number,
  timeSec: number,
  options?: {
    pointer?: { x: number; y: number; vx: number } | null;
    petalsEnabled?: boolean;
  }
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  const wind = sampleSakuraWind(timeSec);
  const pointer = options?.pointer ?? null;
  const petalsEnabled = options?.petalsEnabled ?? true;

  // 1. Travelling directional spring-damper wind along each gnarled segment & sub-twig
  for (const s of state.segments) {
    const wave =
      Math.sin(timeSec * 1.15 - s.x0 * 0.0028 + s.phaseOffset * 0.4) * 0.44 +
      Math.sin(timeSec * 2.05 - s.x0 * 0.0046 + s.phaseOffset) * 0.22;
    const windVal =
      (wind.total * 0.82 + wave * (0.42 + wind.gust * 0.58)) * state.windDir;
    const dirSign = Math.cos(s.worldAngle) >= 0 ? 1 : -0.85;
    let targetDelta = s.windFlex * windVal * dirSign;

    // Gentle hover breeze when user sweeps cursor near twigs
    if (pointer && pointer.x > -500 && Math.abs(pointer.vx) > 2 && !s.isFar) {
      const mx = (s.x0 + s.x1) * 0.5;
      const my = (s.y0 + s.y1) * 0.5;
      const dist = Math.hypot(mx - pointer.x, my - pointer.y);
      if (dist < 105) {
        const push = (1 - dist / 105) * Math.max(-1, Math.min(1, pointer.vx / 68));
        targetDelta += push * s.windFlex * 1.8;
      }
    }

    targetDelta = Math.max(-0.22, Math.min(0.22, targetDelta));

    const accel = s.stiffness * (targetDelta - s.deltaAngle) - s.damping * s.omega;
    s.omega += accel * safeDt;
    s.deltaAngle += s.omega * safeDt;
    s.deltaAngle = Math.max(-0.28, Math.min(0.28, s.deltaAngle));
  }

  syncTreeGeometry(state, timeSec, wind.gust);

  // 2. Smooth natural regrowth after a clicked blossom detaches
  for (const b of state.blooms) {
    if (b.detached) {
      b.regrowTimer -= safeDt;
      if (b.regrowTimer <= 0) {
        b.detached = false;
        b.bloomScale = 0.08;
      }
    } else if (b.bloomScale < 1) {
      b.bloomScale = Math.min(1, b.bloomScale + safeDt * 0.46);
    }
  }

  // 3. Sparse natural gust-shed petals directly from attached foreground blossoms
  if (petalsEnabled) {
    state.gustShedCooldown = Math.max(0, state.gustShedCooldown - safeDt);
    if (
      wind.gust > 0.46 &&
      state.gustShedCooldown <= 0 &&
      state.particles.length < state.particleCap
    ) {
      const attached = state.blooms.filter(
        (b) => !b.detached && b.layer !== "far" && b.bloomScale > 0.8
      );
      if (attached.length > 0) {
        const pick = attached[Math.floor(Math.random() * attached.length)]!;
        const p = createFallingParticle(
          state,
          pick.wx,
          pick.wy,
          Math.random() < 0.72 ? "teardrop" : "notched",
          false
        );
        p.vx = state.windDir * (26 + wind.total * 34 + Math.random() * 18);
        p.vy = 14 + Math.random() * 16;
        state.particles.push(p);
      }
      state.gustShedCooldown =
        (state.variant === "auth" ? 0.75 : state.variant === "hero" ? 1.25 : 2.1) +
        Math.random() * 0.6;
    }

    state.ambientSpawnCooldown = Math.max(0, state.ambientSpawnCooldown - safeDt);
    const minAmbient =
      state.variant === "auth" ? 7 : state.variant === "hero" ? 4 : 2;
    if (state.particles.length < minAmbient && state.ambientSpawnCooldown <= 0) {
      const attached = state.blooms.filter((b) => !b.detached && b.layer !== "far");
      if (attached.length > 0) {
        const pick = attached[Math.floor(Math.random() * attached.length)]!;
        state.particles.push(
          createFallingParticle(state, pick.wx, pick.wy, "teardrop", false)
        );
      }
      state.ambientSpawnCooldown = 0.9 + Math.random() * 0.7;
    }
  }

  // 4. Step falling backlit teardrop petals in the wind
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i]!;
    p.age += safeDt;
    p.swayPhase += safeDt * (1.8 + wind.gust * 1.15);
    p.angle += (p.spin + wind.gust * 0.85 * state.windDir) * safeDt;
    p.flip += (p.flipSpeed + wind.gust * 1.35) * safeDt;

    if (p.fromInteraction) {
      p.vy += 60 * safeDt;
      p.vy = Math.min(p.vy, 76 + p.depth * 14);
      p.vx += (state.windDir * (24 + wind.total * 34) - p.vx) * safeDt * 1.15;
    }

    const windPushX = state.windDir * wind.total * (18 + p.depth * 13);
    const flutterX = Math.sin(p.swayPhase) * (10 + p.depth * 5);
    const liftY = -wind.gust * (6 + p.depth * 3) * Math.sin(p.swayPhase * 0.85);

    let pointerPushX = 0;
    let pointerPushY = 0;
    if (pointer && pointer.x > -500) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < 115) {
        const breeze = (1 - dist / 115) * 76;
        pointerPushX = (dx / dist) * breeze + pointer.vx * 0.08;
        pointerPushY = (dy / dist) * breeze * 0.35;
      }
    }

    p.x += (p.vx + (p.fromInteraction ? 0 : windPushX) + flutterX + pointerPushX) * safeDt;
    p.y += (p.vy + liftY + pointerPushY) * safeDt;

    if (
      p.y > state.height + 36 ||
      p.x > state.width + 72 ||
      p.x < -72 ||
      p.age > p.maxAge
    ) {
      state.particles.splice(i, 1);
    }
  }
}

export function shakeTreeAtPoint(
  state: SakuraTreeState,
  x: number,
  y: number,
  hitRadius = 82
): TreeShakeResult {
  const candidates: Array<{ bloom: BotanicalBloom; dist: number }> = [];
  for (const b of state.blooms) {
    if (b.detached || b.layer === "far" || b.bloomScale < 0.45) continue;
    const dist = Math.hypot(b.wx - x, b.wy - y);
    if (dist <= hitRadius) {
      candidates.push({ bloom: b, dist });
    }
  }

  const hitSegIds = new Set<number>();
  for (const s of state.segments) {
    if (s.isFar) continue;
    const mx = (s.x0 + s.x1) * 0.5;
    const my = (s.y0 + s.y1) * 0.5;
    if (
      Math.hypot(s.x1 - x, s.y1 - y) <= hitRadius * 0.85 ||
      Math.hypot(mx - x, my - y) <= hitRadius * 0.72
    ) {
      hitSegIds.add(s.id);
    }
  }

  if (candidates.length === 0 && hitSegIds.size === 0) {
    return { hit: false, detachedCount: 0, originX: x, originY: y };
  }

  candidates.sort((a, b) => a.dist - b.dist);
  const detachCount = Math.min(candidates.length, 9);

  for (let i = 0; i < detachCount; i++) {
    const b = candidates[i]!.bloom;
    b.detached = true;
    b.regrowTimer = 7.5 + Math.random() * 6.0;
    b.bloomScale = 0;
    hitSegIds.add(b.segmentId);

    // Each detached open blossom bursts into 1–2 fluttering backlit teardrop petals
    const burst = b.kind.startsWith("bud_") ? 1 : 2;
    for (let k = 0; k < burst; k++) {
      const roll = Math.random();
      const kind: FallingParticle["kind"] =
        roll < 0.62 ? "teardrop" : roll < 0.88 ? "notched" : "mini_blossom";
      state.particles.push(
        createFallingParticle(
          state,
          b.wx + (Math.random() - 0.5) * 14,
          b.wy + (Math.random() - 0.5) * 12,
          kind,
          true
        )
      );
    }
  }

  if (state.particles.length > state.particleCap + 20) {
    state.particles.splice(0, state.particles.length - (state.particleCap + 20));
  }

  // Propagate elastic spring recoil impulse through connected segments
  const segById = new Map<number, BranchSegment>();
  for (const s of state.segments) segById.set(s.id, s);

  const affected = new Set<number>(hitSegIds);
  for (const id of hitSegIds) {
    const s = segById.get(id);
    if (s?.parentId) affected.add(s.parentId);
  }
  for (const s of state.segments) {
    if (s.parentId && affected.has(s.parentId)) affected.add(s.id);
  }

  for (const id of affected) {
    const s = segById.get(id);
    if (!s) continue;
    const impulseSign = Math.cos(s.worldAngle) >= 0 ? 1 : -1;
    const strength = s.order === 0 ? 0.52 : s.order === 1 ? 1.2 : 1.85;
    s.omega += impulseSign * strength;
  }

  const origin = candidates[0]?.bloom;
  return {
    hit: true,
    detachedCount: detachCount,
    originX: origin ? origin.wx : x,
    originY: origin ? origin.wy : y,
  };
}

export function isPointOverCanopy(
  state: SakuraTreeState,
  x: number,
  y: number,
  hitRadius = 64
): boolean {
  for (const b of state.blooms) {
    if (b.detached || b.layer === "far" || b.bloomScale < 0.45) continue;
    if (Math.hypot(b.wx - x, b.wy - y) <= hitRadius) return true;
  }
  return false;
}

/* -------------------- 100% Pure-Code Botanical Offscreen Sprite Atlas -------------------- */

export interface SakuraSpriteAtlas {
  blooms: Record<BlossomViewKind, HTMLCanvasElement>;
  farBlossom: HTMLCanvasElement;
  teardrop: HTMLCanvasElement;
  notched: HTMLCanvasElement;
  mini_blossom: HTMLCanvasElement;
}

function makeSprite(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, r: number) => void
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.translate(size * 0.5, size * 0.5);
    draw(ctx, size * 0.43);
  }
  return c;
}

/** Organic cherry-blossom petal: broad soft outer rim with gentle notch, narrowing to heart center. */
function traceOrganicPetal(
  ctx: CanvasRenderingContext2D,
  len: number,
  halfW: number,
  asym = 0
): void {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(
    -halfW * (0.95 - asym),
    -len * 0.34,
    -halfW * (1.06 + asym),
    -len * 0.86,
    -halfW * 0.24,
    -len * 0.99
  );
  // Soft gentle notch (not overly sharp geometric V)
  ctx.quadraticCurveTo(0, -len * 0.88, halfW * 0.24, -len * 0.99);
  ctx.bezierCurveTo(
    halfW * (1.06 - asym),
    -len * 0.86,
    halfW * (0.95 + asym),
    -len * 0.34,
    0,
    0
  );
  ctx.closePath();
}

/** Draws a natural 5-petal backlit sakura blossom with slight organic petal overlap & soft veins. */
function drawNaturalBlossom(
  ctx: CanvasRenderingContext2D,
  r: number,
  opts: {
    heart: string;
    mid: string;
    rim: string;
    squashX?: number;
    squashY?: number;
    tilt?: number;
    seed: number;
    showCalyx?: boolean;
  }
): void {
  const rand = mulberry32(opts.seed);
  ctx.save();
  if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.scale(opts.squashX ?? 1, opts.squashY ?? 1);

  if (opts.showCalyx) {
    // Subtle reddish-brown calyx peeking behind angled flower
    ctx.fillStyle = "#8a424c";
    ctx.beginPath();
    ctx.ellipse(0, r * 0.28, r * 0.22, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5 organically varied overlapping petals (not rigidly divided 72° apart)
  for (let i = 0; i < 5; i++) {
    const baseA = (i * Math.PI * 2) / 5 + (rand() - 0.5) * 0.14;
    const pLen = r * (0.92 + rand() * 0.14);
    const pW = r * (0.50 + rand() * 0.08);
    const asym = (rand() - 0.5) * 0.12;

    ctx.save();
    ctx.rotate(baseA);
    const grad = ctx.createLinearGradient(0, 0, 0, -pLen);
    grad.addColorStop(0, opts.heart);
    grad.addColorStop(0.36, opts.mid);
    grad.addColorStop(0.84, opts.rim);
    grad.addColorStop(1, "#fffefe");
    ctx.fillStyle = grad;
    traceOrganicPetal(ctx, pLen, pW, asym);
    ctx.fill();

    // Delicate blush-rose edge contour so white-pink petals stay crisp against pale lavender sky
    ctx.strokeStyle = "rgba(224, 114, 154, 0.26)";
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Luminous sunlit inner-rim glow & ultra-fine radiating petal veins
    ctx.strokeStyle = "rgba(255, 250, 252, 0.78)";
    ctx.lineWidth = 0.55;
    ctx.stroke();

    ctx.strokeStyle = "rgba(220, 102, 144, 0.24)";
    ctx.lineWidth = 0.6;
    for (const vOff of [-0.18, 0, 0.18]) {
      ctx.beginPath();
      ctx.moveTo(0, -pLen * 0.08);
      ctx.quadraticCurveTo(pW * vOff * 0.8, -pLen * 0.45, pW * vOff * 1.15, -pLen * 0.76);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Deep rose heart center + 12 delicate curved stamens (pale gold & rose-red tips)
  const heartGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.34);
  heartGrad.addColorStop(0, "rgba(196, 48, 98, 0.88)");
  heartGrad.addColorStop(0.55, "rgba(238, 114, 158, 0.42)");
  heartGrad.addColorStop(1, "rgba(255, 220, 234, 0)");
  ctx.fillStyle = heartGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.30, 0, Math.PI * 2);
  ctx.fill();

  const stamenCount = 12;
  for (let i = 0; i < stamenCount; i++) {
    const a = (i * Math.PI * 2) / stamenCount + (rand() - 0.5) * 0.25;
    const len = r * (0.20 + rand() * 0.16);
    const bend = (rand() - 0.5) * 0.3;
    const ex = Math.cos(a) * len;
    const ey = Math.sin(a) * len;
    const mx = Math.cos(a + bend) * len * 0.55;
    const my = Math.sin(a + bend) * len * 0.55;

    ctx.strokeStyle = i % 3 === 0 ? "rgba(208, 72, 116, 0.65)" : "rgba(244, 154, 178, 0.68)";
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();

    ctx.fillStyle = i % 4 === 0 ? "#df5a86" : "#f6d983";
    ctx.beginPath();
    ctx.arc(ex, ey, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Half-open cupped blossom viewed from the side, with reddish-brown calyx gripping the base. */
function drawCupHalfBlossom(ctx: CanvasRenderingContext2D, r: number): void {
  // Back petals (slightly deeper pink)
  for (const ang of [-0.52, 0.52]) {
    ctx.save();
    ctx.translate(0, r * 0.28);
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, 0, -r * 1.1);
    g.addColorStop(0, "#eb7aa8");
    g.addColorStop(0.55, "#ffc6de");
    g.addColorStop(1, "#fffafd");
    ctx.fillStyle = g;
    traceOrganicPetal(ctx, r * 1.05, r * 0.44);
    ctx.fill();
    ctx.restore();
  }

  // Front cupped backlit petals
  for (const [ang, lenMul] of [
    [-0.24, 1.0],
    [0.02, 1.06],
    [0.28, 0.96],
  ] as const) {
    ctx.save();
    ctx.translate(0, r * 0.3);
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, 0, 0, -r * lenMul);
    g.addColorStop(0, "#f491ba");
    g.addColorStop(0.5, "#ffdbe9");
    g.addColorStop(1, "#fffefe");
    ctx.fillStyle = g;
    traceOrganicPetal(ctx, r * lenMul, r * 0.42);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 250, 253, 0.8)";
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.restore();
  }

  // Reddish-brown calyx cup + tiny bronze sepals clasping the base
  ctx.fillStyle = "#8e414d";
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, r * 0.22);
  ctx.quadraticCurveTo(0, r * 0.56, r * 0.24, r * 0.22);
  ctx.quadraticCurveTo(0, r * 0.34, -r * 0.24, r * 0.22);
  ctx.closePath();
  ctx.fill();
}

/** Oval/teardrop rose-red bud with reddish-brown calyx & sunlit highlight (Part 2). */
function drawSakuraBud(
  ctx: CanvasRenderingContext2D,
  r: number,
  pointed: boolean
): void {
  // Orient bud extending along +X (so it aligns naturally with pedicel direction!)
  const grad = ctx.createLinearGradient(-r * 0.4, 0, r * 0.92, 0);
  grad.addColorStop(0, "#f9c0d8");
  grad.addColorStop(0.45, "#ee7ba9");
  grad.addColorStop(1, pointed ? "#cf467a" : "#df5a8d");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.38, 0);
  ctx.bezierCurveTo(
    -r * 0.14,
    -r * (pointed ? 0.48 : 0.62),
    r * 0.54,
    -r * (pointed ? 0.42 : 0.56),
    r * (pointed ? 0.94 : 0.78),
    0
  );
  ctx.bezierCurveTo(
    r * 0.54,
    r * (pointed ? 0.42 : 0.56),
    -r * 0.14,
    r * (pointed ? 0.48 : 0.62),
    -r * 0.38,
    0
  );
  ctx.closePath();
  ctx.fill();

  // Translucent sunlit glossy crescent on upper edge of bud
  ctx.fillStyle = "rgba(255, 248, 252, 0.55)";
  ctx.beginPath();
  ctx.ellipse(r * 0.18, -r * 0.18, r * 0.34, r * 0.12, -0.12, 0, Math.PI * 2);
  ctx.fill();

  // Reddish-brown calyx cup + tiny sepal tips gripping base of bud
  ctx.fillStyle = "#87434b";
  ctx.beginPath();
  ctx.moveTo(-r * 0.56, 0);
  ctx.quadraticCurveTo(-r * 0.22, -r * 0.34, r * 0.08, -r * 0.26);
  ctx.lineTo(-r * 0.12, 0);
  ctx.lineTo(r * 0.08, r * 0.26);
  ctx.quadraticCurveTo(-r * 0.22, r * 0.34, -r * 0.56, 0);
  ctx.closePath();
  ctx.fill();
}

export function buildSakuraSpriteAtlas(): SakuraSpriteAtlas {
  return {
    blooms: {
      front_pearl: makeSprite(96, (ctx, r) =>
        drawNaturalBlossom(ctx, r, {
          heart: "#ee7aa9",
          mid: "#ffd0e3",
          rim: "#fff5fa",
          seed: 101,
        })
      ),
      front_blush: makeSprite(96, (ctx, r) =>
        drawNaturalBlossom(ctx, r, {
          heart: "#e36095",
          mid: "#ffb3d2",
          rim: "#ffebf4",
          seed: 202,
        })
      ),
      front_warm: makeSprite(96, (ctx, r) =>
        drawNaturalBlossom(ctx, r, {
          heart: "#d94f86",
          mid: "#f997be",
          rim: "#ffe0ee",
          seed: 303,
        })
      ),
      angled_left: makeSprite(96, (ctx, r) =>
        drawNaturalBlossom(ctx, r, {
          heart: "#e5679b",
          mid: "#ffb9d6",
          rim: "#fff0f7",
          squashY: 0.64,
          tilt: -0.35,
          seed: 404,
          showCalyx: true,
        })
      ),
      angled_right: makeSprite(96, (ctx, r) =>
        drawNaturalBlossom(ctx, r, {
          heart: "#ea70a3",
          mid: "#ffc4dc",
          rim: "#fff3f9",
          squashY: 0.62,
          tilt: 0.38,
          seed: 505,
          showCalyx: true,
        })
      ),
      cup_half: makeSprite(84, (ctx, r) => drawCupHalfBlossom(ctx, r)),
      bud_round: makeSprite(56, (ctx, r) => drawSakuraBud(ctx, r, false)),
      bud_pointed: makeSprite(56, (ctx, r) => drawSakuraBud(ctx, r, true)),
    },
    farBlossom: makeSprite(84, (ctx, r) => {
      ctx.filter = "blur(2.0px)";
      drawNaturalBlossom(ctx, r * 0.92, {
        heart: "rgba(234, 126, 170, 0.78)",
        mid: "rgba(255, 192, 220, 0.76)",
        rim: "rgba(255, 236, 246, 0.68)",
        seed: 707,
      });
    }),
    teardrop: makeSprite(44, (ctx, r) => {
      ctx.save();
      ctx.rotate(-0.28);
      const grad = ctx.createLinearGradient(-r * 0.7, r * 0.6, r * 0.85, -r * 0.75);
      grad.addColorStop(0, "#fffefe");
      grad.addColorStop(0.32, "#ffd9e8");
      grad.addColorStop(0.72, "#ffa8cb");
      grad.addColorStop(1, "#f279a8");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.52);
      ctx.bezierCurveTo(-r * 0.35, -r * 0.55, r * 0.42, -r * 0.72, r * 0.92, -r * 0.25);
      ctx.bezierCurveTo(r * 0.52, r * 0.52, -r * 0.2, r * 0.74, -r * 0.85, r * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 252, 254, 0.76)";
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.restore();
    }),
    notched: makeSprite(40, (ctx, r) => {
      const grad = ctx.createLinearGradient(0, r * 0.75, 0, -r * 0.95);
      grad.addColorStop(0, "#fff9fc");
      grad.addColorStop(0.45, "#ffcde2");
      grad.addColorStop(1, "#f284b0");
      ctx.fillStyle = grad;
      traceOrganicPetal(ctx, r * 1.45, r * 0.72);
      ctx.fill();
    }),
    mini_blossom: makeSprite(52, (ctx, r) =>
      drawNaturalBlossom(ctx, r, {
        heart: "#ee7ba9",
        mid: "#ffd0e3",
        rim: "#fffdfe",
        seed: 808,
      })
    ),
  };
}

/* -------------------- 6-Layer Botanical Bark, Pedicel & Bloom Renderer -------------------- */

/**
 * Draws an organic gnarled bark segment with:
 * - Subtle bumpy edges and slight swelling at fork knots
 * - Darker underside shadow (#45292F), warm reddish-gray-brown body (#745055), sunlit top ridge (#BD9EA3)
 */
function drawGnarledSegment(
  ctx: CanvasRenderingContext2D,
  s: BranchSegment
): void {
  const steps = 8;
  const upperPts: Array<[number, number]> = [];
  const lowerPts: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = evalQuad(s.x0, s.y0, s.cx, s.cy, s.x1, s.y1, t);
    // Natural taper + slight knot bulge near start/end forks + subtle organic bark waviness
    const knot =
      s.knotBulge *
      (Math.exp(-Math.pow((t - 0.12) * 5, 2)) + Math.exp(-Math.pow((t - 0.88) * 5, 2)));
    const barkWave = Math.sin(t * 11 + s.phaseOffset) * 0.08;
    const radius = Math.max(0.55, (s.rStart + (s.rEnd - s.rStart) * t) * (1 + knot + barkWave));

    // Normal pointing upward in screen space for consistent top-lit / bottom-shaded bark
    let nx = -Math.sin(pt.angle);
    let ny = Math.cos(pt.angle);
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }

    upperPts.push([pt.x + nx * radius, pt.y + ny * radius]);
    lowerPts.push([pt.x - nx * radius, pt.y - ny * radius]);
  }

  ctx.save();
  if (s.isFar) ctx.globalAlpha = 0.36;

  // Cross-branch lighting gradient (sunlit top edge -> reddish-gray-brown core -> dark underside)
  const midPt = evalQuad(s.x0, s.y0, s.cx, s.cy, s.x1, s.y1, 0.5);
  const crossR = Math.max(2, (s.rStart + s.rEnd) * 0.55);
  const grad = ctx.createLinearGradient(
    midPt.x,
    midPt.y - crossR,
    midPt.x,
    midPt.y + crossR
  );
  if (s.isFar) {
    grad.addColorStop(0, "#c8adb4");
    grad.addColorStop(1, "#9a7a82");
  } else {
    grad.addColorStop(0, "#b49196");
    grad.addColorStop(0.35, "#7b565b");
    grad.addColorStop(0.75, "#5c3b41");
    grad.addColorStop(1, "#3f242a");
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(upperPts[0]![0], upperPts[0]![1]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(upperPts[i]![0], upperPts[i]![1]);
  for (let i = steps; i >= 0; i--) ctx.lineTo(lowerPts[i]![0], lowerPts[i]![1]);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit upper bark highlight ridge & tiny bark lenticel notches on thicker limbs
  if (!s.isFar && s.rStart >= 3.2) {
    ctx.strokeStyle = "rgba(224, 198, 202, 0.42)";
    ctx.lineWidth = Math.max(0.75, s.rStart * 0.16);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(upperPts[1]![0], upperPts[1]![1]);
    for (let i = 2; i < steps; i++) ctx.lineTo(upperPts[i]![0], upperPts[i]![1]);
    ctx.stroke();
  }

  ctx.restore();
}

/** Draws fine curved reddish-brown pedicel connecting branch node to bloom/bud base. */
function drawPedicel(
  ctx: CanvasRenderingContext2D,
  b: BotanicalBloom,
  isFar: boolean
): void {
  const mx = (b.ax + b.wx) * 0.5 - Math.sin(b.worldDir) * b.pedicelCurve;
  const my = (b.ay + b.wy) * 0.5 + Math.cos(b.worldDir) * b.pedicelCurve;

  ctx.save();
  ctx.strokeStyle = isFar
    ? "rgba(154, 114, 122, 0.34)"
    : "rgba(136, 70, 78, 0.82)";
  ctx.lineWidth = isFar ? 0.75 : 1.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(b.ax, b.ay);
  ctx.quadraticCurveTo(mx, my, b.wx, b.wy);
  ctx.stroke();

  // Tiny reddish-brown calyx dot at flower attachment
  if (!isFar && !b.kind.startsWith("bud_")) {
    ctx.fillStyle = "rgba(136, 66, 76, 0.78)";
    ctx.beginPath();
    ctx.arc(b.wx, b.wy, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBloomItem(
  ctx: CanvasRenderingContext2D,
  b: BotanicalBloom,
  atlas: SakuraSpriteAtlas,
  timeSec: number,
  gust: number
): void {
  if (b.detached || b.bloomScale <= 0.02) return;
  const isFar = b.layer === "far";
  const sprite = isFar ? atlas.farBlossom : atlas.blooms[b.kind];
  const scale = b.size * b.bloomScale;
  const flutterRot =
    Math.sin(timeSec * b.flutterSpeed + b.flutterPhase) * (0.06 + gust * 0.12);

  // Buds & half-open cups align naturally with their pedicel direction
  const isDirectional =
    b.kind === "bud_round" || b.kind === "bud_pointed" || b.kind === "cup_half";
  const angle = isDirectional
    ? b.worldDir + (b.kind === "cup_half" ? Math.PI * 0.5 : 0) + flutterRot
    : b.rotOffset + flutterRot;

  ctx.save();
  if (isFar) ctx.globalAlpha = 0.56;
  ctx.translate(b.wx, b.wy);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -scale * 0.5, -scale * 0.5, scale, scale);
  ctx.restore();
}

/**
 * Exact 6-layer botanical depth order (Part 5 of spec):
 * 1. Far pale branches & far bokeh blooms
 * 2. Rear pedicels, rear buds & blossoms behind branches
 * 3. Foreground gnarled main limbs & asymmetric sub-branches
 * 4. Mid pedicels & mid-layer blossoms / angled cups / buds
 * 5. Hero foreground blossoms overlapping parts of the branch for 3D volume
 * (Layer 6: falling petals rendered separately by renderFallingParticles)
 */
export function renderProceduralTree(
  ctx: CanvasRenderingContext2D,
  state: SakuraTreeState,
  atlas: SakuraSpriteAtlas,
  timeSec: number,
  gust: number
): void {
  // Layer 1: Distant pale branches & soft bokeh blooms
  for (const s of state.segments) {
    if (s.isFar) drawGnarledSegment(ctx, s);
  }
  for (const b of state.blooms) {
    if (b.layer === "far" && !b.detached) {
      drawPedicel(ctx, b, true);
      drawBloomItem(ctx, b, atlas, timeSec, gust);
    }
  }

  // Layer 2: Rear pedicels, buds & blossoms tucked behind the foreground branches
  for (const b of state.blooms) {
    if (b.layer === "back" && !b.detached) {
      drawPedicel(ctx, b, false);
      drawBloomItem(ctx, b, atlas, timeSec, gust);
    }
  }

  // Layer 3: Foreground gnarled main limbs, asymmetric sub-branches & fine twigs
  for (const s of state.segments) {
    if (!s.isFar) drawGnarledSegment(ctx, s);
  }

  // Layer 4: Mid pedicels & mid-layer blossoms, angled cups & buds
  for (const b of state.blooms) {
    if (b.layer === "mid" && !b.detached) {
      drawPedicel(ctx, b, false);
      drawBloomItem(ctx, b, atlas, timeSec, gust);
    }
  }

  // Layer 5: Foreground hero blossoms & overlapping petals covering segments of the branch
  for (const b of state.blooms) {
    if (b.layer === "front" && !b.detached) {
      drawPedicel(ctx, b, false);
      drawBloomItem(ctx, b, atlas, timeSec, gust);
    }
  }
}

export function renderFallingParticles(
  ctx: CanvasRenderingContext2D,
  state: SakuraTreeState,
  atlas: SakuraSpriteAtlas
): void {
  for (const p of state.particles) {
    const sprite =
      p.kind === "mini_blossom"
        ? atlas.mini_blossom
        : p.kind === "notched"
          ? atlas.notched
          : atlas.teardrop;

    const flipScale = 0.34 + 0.66 * Math.abs(Math.cos(p.flip));
    const fadeOut =
      p.age > p.maxAge - 1.2 ? Math.max(0, (p.maxAge - p.age) / 1.2) : 1;
    const baseAlpha = p.depth === 0 ? 0.58 : p.depth === 2 ? 0.78 : 0.94;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.scale(1, flipScale);
    ctx.globalAlpha = baseAlpha * fadeOut;
    ctx.drawImage(sprite, -p.size, -p.size, p.size * 2, p.size * 2);
    ctx.restore();
  }
}
