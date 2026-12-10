"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { DURATION, constructionPhase, mix, progress } from "./construction-timeline";
import { advanceMeteorCycle, enqueueMeteor, isMeteorTap, MAX_FLYING, METEOR_APPROACH, METEOR_DEBRIS, resetMeteorCycle } from "./construction-meteor";
import {
  advanceFlake,
  createSnowProfile,
  depositSnowColumn,
  refillSnowColumns,
  shedSnowColumns,
  type FallingFlake,
  type SnowLanding,
} from "./construction-snow";
import "./construction-scene.css";

const SAKURA_COLORS: Record<string, string> = {
  "1e3057": "#705676", // platform
  "4779ee": "#ad6498", // browser frame
  "c2d3ff": "#ffe4ef",
  "dce4ff": "#fff4f8",
  "3482f5": "#a82f68", // website header
  "e2ebff": "#fff0f6",
  "c6d9ff": "#f7c9df",
  "aebef3": "#eabbd2",
  "7875ea": "#8465ad",
  "2755b1": "#775b90", // workers
  "254c9f": "#68517f",
  "24488e": "#624b79",
  "1b347d": "#54436d",
  "1a3275": "#4e3e67",
  "2188ef": "#b86599",
  "329afa": "#d285af",
  "b4df3f": "#e7b4c9",
  "aedb3f": "#e0a7c0",
};

function mat(color: string) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.08 });
}
function box(parent: THREE.Object3D, size: [number, number, number], at: [number, number, number], color: string, radius = 0.08) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 3, radius), mat(color));
  mesh.position.set(...at);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function sphere(parent: THREE.Object3D, radius: number, at: [number, number, number], color: string) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), mat(color));
  mesh.position.set(...at);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function rod(parent: THREE.Object3D, a: [number, number, number], b: [number, number, number], radius: number, color: string) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const vector = end.clone().sub(start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, vector.length(), 8), mat(color));
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vector.normalize());
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function movingCable(parent: THREE.Object3D, radius: number, color: string) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 8), mat(color));
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function placeCable(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const direction = b.clone().sub(a);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.y = Math.max(0.01, direction.length());
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
}
function label(parent: THREE.Object3D, title: string, width: number, height: number, color: string) {
  const canvas = document.createElement("canvas");
  const narrowSidebar = title === "Sidebar" && width < 1.5;
  canvas.width = narrowSidebar ? 256 : 1024;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  if (narrowSidebar) {
    context.font = "bold 108px Arial";
    context.fillText("Side", 128, 74);
    context.fillText("bar", 128, 180);
  } else {
    context.font = `bold ${title.length > 10 ? 104 : 138}px Arial`;
    context.fillText(title, 512, 130);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }));
  mesh.position.z = 0.055;
  parent.add(mesh);
  return mesh;
}
function panel(scene: THREE.Scene, title: string, width: number, height: number, color: string, text: string) {
  const group = new THREE.Group();
  box(group, [width, height, 0.09], [0, 0, 0], color, 0.06);
  label(group, title, width * 0.9, height * 0.68, text);
  scene.add(group);
  return group;
}
// shortcut: procedural joints cannot reproduce facial acting from a rigged model, upgrade when matching the reference character detail.
function worker(scene: THREE.Scene) {
  const root = new THREE.Group();
  scene.add(root);
  const torso = new THREE.Group();
  root.add(torso);
  box(torso, [0.57, 0.7, 0.38], [0, 0.91, 0], "#2755b1", 0.13);
  box(torso, [0.58, 0.15, 0.4], [0, 0.88, 0.22], "#b4df3f", 0.05);
  box(torso, [0.13, 0.5, 0.42], [-0.18, 0.98, 0.03], "#aedb3f", 0.04);
  box(torso, [0.13, 0.5, 0.42], [0.18, 0.98, 0.03], "#aedb3f", 0.04);
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0.02);
  torso.add(head);
  sphere(head, 0.25, [0, 0, 0], "#ffc18e");
  box(head, [0.61, 0.2, 0.53], [0, 0.23, 0], "#2188ef");
  box(head, [0.75, 0.06, 0.48], [0, 0.15, 0.13], "#329afa", 0.02);
  for (const eye of [-0.08, 0.08]) sphere(head, 0.026, [eye, 0, 0.25], "#1d2c45");
  rod(head, [-0.07, -0.11, 0.23], [0.07, -0.11, 0.23], 0.012, "#a8614f");
  const thought = new THREE.Group();
  thought.position.set(0.43, 2.1, 0.38);
  sphere(thought, 0.07, [-0.3, -0.23, 0], "#eaf2ff");
  sphere(thought, 0.1, [-0.19, -0.12, 0], "#eaf2ff");
  sphere(thought, 0.2, [0, 0, 0], "#dceaff");
  const question = label(thought, "?", 0.24, 0.26, "#3865bd");
  if (question) question.position.z = 0.24;
  root.add(thought);
  const arms: { upper: THREE.Group; lower: THREE.Group }[] = [];
  const legs: { upper: THREE.Group; lower: THREE.Group }[] = [];
  for (const side of [-1, 1]) {
    const upperArm = new THREE.Group();
    upperArm.position.set(side * 0.37, 1.2, 0);
    rod(upperArm, [0, 0, 0], [side * 0.04, -0.27, 0.03], 0.11, "#254c9f");
    const lowerArm = new THREE.Group();
    lowerArm.position.set(side * 0.04, -0.27, 0.03);
    rod(lowerArm, [0, 0, 0], [0, -0.27, 0.08], 0.09, "#24488e");
    sphere(lowerArm, 0.12, [0, -0.29, 0.08], "#ffc18e");
    upperArm.add(lowerArm);
    torso.add(upperArm);
    arms.push({ upper: upperArm, lower: lowerArm });
    const upperLeg = new THREE.Group();
    upperLeg.position.set(side * 0.18, 0.57, 0);
    rod(upperLeg, [0, 0, 0], [0, -0.26, 0], 0.135, "#1b347d");
    const lowerLeg = new THREE.Group();
    lowerLeg.position.y = -0.26;
    rod(lowerLeg, [0, 0, 0], [0, -0.25, 0.02], 0.115, "#1a3275");
    box(lowerLeg, [0.27, 0.13, 0.38], [0, -0.27, 0.12], "#182642", 0.04);
    upperLeg.add(lowerLeg);
    root.add(upperLeg);
    legs.push({ upper: upperLeg, lower: lowerLeg });
  }
  return {
    root, torso, head, thought,
    arms: arms as [typeof arms[number], typeof arms[number]],
    legs: legs as [typeof legs[number], typeof legs[number]],
  };
}
interface ShedParticle3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  active: boolean;
}

function snowStrip(
  parent: THREE.Object3D,
  length: number,
  segments: number,
  centerX: number,
  y: number,
  z: number,
  baseFill: number,
  depthZ = 0.3,
  maxHeight = 0.24,
) {
  const segmentLength = length / segments;
  const snowMaterial = new THREE.MeshStandardMaterial({
    color: "#f2faff",
    emissive: "#6bc3e6",
    emissiveIntensity: 0.14,
    roughness: 0.88,
    metalness: 0.02,
  });
  // Soft squashed pillow spheres overlap seamlessly for realistic fluffy snow drifts
  const geometry = new THREE.SphereGeometry(0.5, 12, 9);
  const mesh = new THREE.InstancedMesh(geometry, snowMaterial, segments);
  const dummy = new THREE.Object3D();
  const targets = createSnowProfile(segments, baseFill, centerX * 1.7 + y);
  const heights = new Float32Array(segments);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  parent.add(mesh);

  const drawSegment = (index: number) => {
    const depth = heights[index] ?? 0;
    const puffH = depth * maxHeight;
    const jitterZ = Math.sin(index * 2.3 + centerX) * depthZ * 0.08;
    const localX = centerX - length / 2 + (index + 0.5) * segmentLength;
    dummy.position.set(localX, y + puffH * 0.18, z + jitterZ);
    const stretchX = segmentLength * (1.88 + 0.16 * Math.sin(index * 1.7));
    const stretchZ = depthZ * (0.98 + 0.14 * Math.cos(index * 2.1));
    dummy.scale.set(
      depth > 0.02 ? stretchX : 0.001,
      depth > 0.02 ? Math.max(0.02, puffH) : 0.001,
      depth > 0.02 ? stretchZ : 0.001,
    );
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  };

  const reset = (settled: boolean) => {
    for (let i = 0; i < segments; i++) {
      heights[i] = settled ? Math.min(1, (targets[i] ?? 0.7) * 1.05) : (targets[i] ?? 0.6) * 0.65;
      drawSegment(i);
    }
  };

  const deposit = (localX: number) => {
    const index = Math.max(0, Math.min(segments - 1, Math.floor((localX - centerX + length / 2) / segmentLength)));
    const u = segments > 1 ? index / (segments - 1) : 0.5;
    const edgeWeight = Math.sin(Math.PI * u) ** 1.1;
    depositSnowColumn(heights, index, 0.055 * edgeWeight);
    for (let offset = -1; offset <= 1; offset++) {
      const idx = index + offset;
      if (idx >= 0 && idx < segments) drawSegment(idx);
    }
  };

  const shed = (fraction: number, seed: number): Array<{ x: number; y: number; z: number }> => {
    const shedIdx = shedSnowColumns(heights, fraction, seed);
    const worldOrigin = new THREE.Vector3();
    const spawned: Array<{ x: number; y: number; z: number }> = [];
    for (const idx of shedIdx) {
      drawSegment(idx);
      const localX = centerX - length / 2 + (idx + 0.5) * segmentLength;
      worldOrigin.set(localX, y + 0.05, z);
      parent.localToWorld(worldOrigin);
      spawned.push({ x: worldOrigin.x, y: worldOrigin.y, z: worldOrigin.z });
    }
    return spawned;
  };

  const refill = (dt: number) => {
    if (refillSnowColumns(heights, targets, dt, 0.014)) {
      for (let i = 0; i < segments; i++) drawSegment(i);
    }
  };

  reset(false);
  return { reset, deposit, shed, refill, mesh };
}
function build(scene: THREE.Scene) {
  const platform = box(scene, [9.2, 0.23, 3.9], [0, -0.16, 0], "#1e3057", 0.14);
  const platformSnow = snowStrip(scene, 8.6, 30, 0, -0.045, 1.72, 0.5, 0.44, 0.11);

  const browser = new THREE.Group();
  browser.position.set(-0.35, 2.35, -0.62);
  scene.add(browser);
  box(browser, [6.1, 4.35, 0.28], [0, 0, 0], "#4779ee", 0.24);
  const browserSnow = snowStrip(browser, 5.65, 22, 0, 2.17, 0.04, 0.64, 0.34, 0.16);
  box(browser, [5.78, 3.68, 0.08], [0, -0.23, 0.19], "#c2d3ff", 0.13);
  box(browser, [3, 0.18, 0.08], [0.48, 1.84, 0.22], "#dce4ff");
  for (const [i, color] of ["#ff705c", "#ffc447", "#55d470"].entries()) sphere(browser, 0.105, [-2.54 + i * 0.27, 1.83, 0.25], color);

  const header = panel(scene, "Header", 5.34, 0.66, "#3482f5", "#ffffff");
  const sidebar = panel(scene, "Sidebar", 1.2, 1.64, "#e2ebff", "#214b9d");
  const content = panel(scene, "Content", 2.75, 1.64, "#c6d9ff", "#1c4b9f");
  const rightSidebar = panel(scene, "Sidebar", 1.2, 1.64, "#e2ebff", "#214b9d");
  const lowerSidebar = panel(scene, "Sidebar", 5.34, 0.48, "#aebef3", "#214b9d");
  const footer = panel(scene, "Footer", 5.34, 0.42, "#7875ea", "#ffffff");

  const ladder = new THREE.Group();
  scene.add(ladder);
  for (const x of [-0.34, 0.34]) {
    rod(ladder, [x, 0, 0.45], [x, 3.8, -0.3], 0.055, "#d5e2f5");
    rod(ladder, [x, 3.8, -0.3], [x, 3.65, -0.54], 0.055, "#d5e2f5");
    box(ladder, [0.16, 0.12, 0.22], [x, 0.02, 0.45], "#263752", 0.02);
  }
  for (let y = 0.29; y < 3.75; y += 0.43) {
    const z = 0.45 - y * 0.75 / 3.8;
    rod(ladder, [-0.34, y, z], [0.34, y, z], 0.048, "#a7c0df");
  }

  const crane = new THREE.Group();
  crane.position.set(3.55, 0, -0.45);
  scene.add(crane);
  box(crane, [1.2, 0.36, 1.2], [0, 0.04, 0], "#f7a91b");
  box(crane, [0.5, 0.34, 0.34], [-0.7, 0.19, 0.44], "#efae2d");
  sphere(crane, 0.07, [-0.7, 0.44, 0.44], "#283a68");
  const mast = new THREE.Group();
  crane.add(mast);
  for (const x of [-0.27, 0.27]) for (const z of [-0.24, 0.24]) rod(mast, [x, 0, z], [x, 5.55, z], 0.075, "#f9aa17");
  for (let y = 0.45; y < 5.55; y += 0.55) for (const z of [-0.24, 0.24]) rod(mast, [-0.27, y, z], [0.27, y + 0.53, z], 0.04, "#e78b08");
  const boom = new THREE.Group();
  boom.position.y = 5.38;
  crane.add(boom);
  rod(boom, [-5.2, 0, 0], [0.8, 0, 0], 0.14, "#ffc12b");
  const beamSnow = snowStrip(boom, 5.7, 24, -2.2, 0.14, 0.04, 0.66, 0.3, 0.15);
  rod(boom, [-5.2, -0.3, 0], [0.8, -0.3, 0], 0.075, "#ee920a");
  for (let x = -5; x < 0.75; x += 0.55) rod(boom, [x, -0.3, 0], [x + 0.5, 0, 0], 0.04, "#e3890b");
  rod(boom, [0, 0, 0], [0, 0.9, 0], 0.09, "#ffb725");
  rod(boom, [-5.2, 0, 0], [0, 0.9, 0], 0.025, "#9daabe");
  sphere(boom, 0.22, [0, 0.88, 0], "#ffca42");
  const mastSnow = new THREE.Mesh(new THREE.SphereGeometry(0.235, 20, 8, 0, Math.PI * 2, 0, Math.PI / 3), mat("#eaf8ff"));
  mastSnow.position.set(0, 0.88, 0);
  boom.add(mastSnow);
  rod(boom, [-0.45, -0.27, 0.4], [-0.45, -0.38, 0.4], 0.02, "#bc7a21");
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, 0.22, 12), mat("#d68b18"));
  lampShade.position.set(-0.45, -0.44, 0.4);
  boom.add(lampShade);
  const lampBulb = sphere(boom, 0.13, [-0.45, -0.56, 0.4], "#ffe4a1");
  (lampBulb.material as THREE.MeshStandardMaterial).emissive.set("#ffb442");
  (lampBulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.7;
  const workLight = new THREE.PointLight("#ffc36d", 5, 6);
  workLight.position.set(-0.45, -0.56, 0.4);
  boom.add(workLight);
  const trolley = new THREE.Group();
  scene.add(trolley);
  box(trolley, [0.46, 0.24, 0.44], [0, 0, 0], "#f2ac21", 0.04);
  sphere(trolley, 0.12, [0, -0.16, 0], "#ffd251");
  const rope = movingCable(scene, 0.018, "#d9e1ee");
  const slings = [movingCable(scene, 0.015, "#cdd9ec"), movingCable(scene, 0.015, "#cdd9ec")];
  const hook = new THREE.Group();
  scene.add(hook);
  sphere(hook, 0.16, [0, 0, 0], "#f7ad1c");
  rod(hook, [0, -0.08, 0], [0.08, -0.34, 0], 0.065, "#303b55");
  const climber = worker(scene), builder = worker(scene);
  return { platform, crane, mastSnow, browser, header, sidebar, content, rightSidebar, lowerSidebar, footer, ladder, trolley, rope, slings, hook, climber, builder, snowCaps: { beam: beamSnow, browser: browserSnow, platform: platformSnow } };
}
type Stage = ReturnType<typeof build>;

function createSnowField(scene: THREE.Scene) {
  // Calm realistic 3D snowfall density matching the 2D sky
  const flakes: FallingFlake[] = Array.from({ length: 48 }, () => ({
    x: (Math.random() - 0.5) * 8.4,
    y: Math.random() * 8,
    z: Math.random() * 4.0 - 2.0,
    speed: 0.58 + Math.random() * 0.62,
    drift: Math.random() * 0.12 - 0.03,
    seed: Math.random() * Math.PI * 2,
  }));
  const positions = new Float32Array(flakes.length * 3);
  flakes.forEach((flake, i) => {
    positions[i * 3] = flake.x;
    positions[i * 3 + 1] = flake.y;
    positions[i * 3 + 2] = flake.z;
  });
  const geometry = new THREE.BufferGeometry();
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  geometry.setAttribute("position", positionAttribute);
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#f3fbff", size: 0.055, transparent: true, opacity: 0.72, depthWrite: false }));
  points.frustumCulled = false;
  scene.add(points);

  // Pool of gravity-driven 3D snow clumps shed from crane beam & browser top on interaction
  const shedCount = 96;
  const shedParticles: ShedParticle3D[] = Array.from({ length: shedCount }, () => ({
    x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, active: false,
  }));
  const shedPositions = new Float32Array(shedCount * 3);
  shedPositions.fill(-20);
  const shedGeo = new THREE.BufferGeometry();
  const shedAttr = new THREE.BufferAttribute(shedPositions, 3);
  shedGeo.setAttribute("position", shedAttr);
  const shedPoints = new THREE.Points(
    shedGeo,
    new THREE.PointsMaterial({ color: "#ffffff", size: 0.13, transparent: true, opacity: 0.92, depthWrite: false }),
  );
  shedPoints.frustumCulled = false;
  scene.add(shedPoints);

  return { flakes, positions, points, positionAttribute, shedParticles, shedPositions, shedAttr, shedPoints };
}

type SnowField = ReturnType<typeof createSnowField>;

function spawnShedBurst(field: SnowField, origins: Array<{ x: number; y: number; z: number }>) {
  let cursor = 0;
  for (const origin of origins) {
    for (let burst = 0; burst < 2; burst++) {
      let slot: ShedParticle3D | undefined;
      for (let tries = 0; tries < field.shedParticles.length; tries++) {
        const candidate = field.shedParticles[(cursor + tries) % field.shedParticles.length];
        if (candidate && !candidate.active) {
          slot = candidate;
          cursor = (cursor + tries + 1) % field.shedParticles.length;
          break;
        }
      }
      if (!slot) {
        slot = field.shedParticles[cursor % field.shedParticles.length];
        cursor = (cursor + 1) % field.shedParticles.length;
      }
      if (!slot) continue;
      slot.active = true;
      slot.x = origin.x + (Math.random() - 0.5) * 0.28;
      slot.y = origin.y + Math.random() * 0.08;
      slot.z = origin.z + (Math.random() - 0.5) * 0.24;
      slot.vx = (Math.random() - 0.5) * 1.1;
      slot.vy = -0.3 - Math.random() * 0.7;
      slot.vz = 0.2 + Math.random() * 0.85;
    }
  }
}

function resetSnow(stage: Stage, settled = false) {
  for (const surface of ["beam", "browser", "platform"] as const) {
    stage.snowCaps[surface].reset(settled);
  }
}

function updateSnow(field: SnowField, stage: Stage, dt: number, time: number) {
  const browserTop = stage.browser.scale.y > 0.7 ? stage.browser.position.y + 2.18 * stage.browser.scale.y : -Infinity;
  field.flakes.forEach((flake, i) => {
    const landing: SnowLanding = advanceFlake(flake, dt, time, browserTop);
    if (landing) {
      if (landing === "beam") stage.snowCaps.beam.deposit(flake.x - 3.55);
      if (landing === "browser") stage.snowCaps.browser.deposit(flake.x + 0.35);
      if (landing === "platform") stage.snowCaps.platform.deposit(flake.x);
      flake.y = 6.3 + Math.random() * 2;
      flake.x = Math.random() * 10 - 5;
      flake.z = Math.random() * 4.4 - 2.2;
    } else if (flake.y < -0.2 || Math.abs(flake.x) > 5.5) {
      flake.y = 6.3 + Math.random() * 2;
      flake.x = Math.random() * 10 - 5;
      flake.z = Math.random() * 4.4 - 2.2;
    }
    field.positions[i * 3] = flake.x;
    field.positions[i * 3 + 1] = flake.y;
    field.positions[i * 3 + 2] = flake.z;
  });
  field.positionAttribute.needsUpdate = true;

  // Gradually refill any snow that was shaken loose
  stage.snowCaps.beam.refill(dt);
  if (stage.browser.scale.y > 0.7) stage.snowCaps.browser.refill(dt);
  stage.snowCaps.platform.refill(dt);

  // Advance gravity-driven shed snow clumps
  let shedMoved = false;
  for (let i = 0; i < field.shedParticles.length; i++) {
    const p = field.shedParticles[i];
    if (!p || !p.active) continue;
    shedMoved = true;
    p.vy -= 7.8 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.y <= 0.02) {
      if (Math.abs(p.x) < 4.5 && Math.abs(p.z) < 2.0) {
        stage.snowCaps.platform.deposit(p.x);
      }
      p.active = false;
      p.y = -20;
    }
    field.shedPositions[i * 3] = p.x;
    field.shedPositions[i * 3 + 1] = p.y;
    field.shedPositions[i * 3 + 2] = p.z;
  }
  if (shedMoved) field.shedAttr.needsUpdate = true;
}

function poseWorker(person: ReturnType<typeof worker>, t: number, walk: number, think: number, climb: number, carry: number, guide: number) {
  const stride = Math.sin(t * 8.5);
  const climbing = Math.sin(person.root.position.y / 0.43 * Math.PI);
  person.torso.rotation.z = think * 0.1 + carry * -0.06 + climb * Math.sin(t * 11) * 0.035;
  person.head.rotation.x = -think * 0.22;
  person.head.rotation.z = think * 0.18 + Math.sin(t * 1.5) * 0.018;
  for (const [index, side] of [-1, 1].entries()) {
    const leg = person.legs[index];
    const arm = person.arms[index];
    if (!leg || !arm) continue;
    const wave = side * stride;
    const rung = side * climbing;
    leg.upper.rotation.x = walk * wave * 0.48 + climb * rung * 0.58;
    leg.lower.rotation.x = walk * Math.max(0, -wave) * 0.48 + climb * (0.3 + Math.max(0, -rung) * 0.55);
    arm.upper.rotation.x = walk * -wave * 0.4 + climb * (-0.86 + rung * 0.3) - carry * 1.14 - guide * 0.7;
    arm.lower.rotation.x = climb * (-0.55 + rung * 0.18) - carry * 0.55 - guide * 0.38;
    arm.upper.rotation.z = side * (carry * 0.16 + guide * 0.12) + (index === 1 ? -think * 0.55 : 0);
    arm.lower.rotation.z = index === 1 ? think * 0.3 : 0;
  }
}

function moving(t: number, start: number, end: number) {
  return progress(t, start, start + 0.3) * (1 - progress(t, end - 0.3, end));
}
function hammer(t: number, start: number, end: number) {
  const p = progress(t, start, end);
  return Math.sin(p * Math.PI * 2) ** 2 * Math.sin(p * Math.PI);
}

function renderStage(stage: Stage, time: number) {
  const t = Math.max(0, Math.min(DURATION, time));
  const opening = Math.max(0.025, progress(t, 0.25, 3.1));
  stage.browser.scale.y = opening;
  stage.browser.position.set(-0.35, 0.18 + 2.175 * opening, -0.62);

  stage.ladder.visible = t >= 8.3;
  stage.ladder.position.set(mix(-5.4, -3.5, progress(t, 8.3, 10.3)), 0, 0.6);
  stage.ladder.rotation.z = -0.07;
  const leftEnter = progress(t, 3.05, 5.35), rightEnter = progress(t, 3.2, 5.5);
  stage.climber.root.visible = t >= 3.05 && t < 51;
  stage.builder.root.visible = t >= 3.2 && t < 51;
  const think = progress(t, 5.5, 6.1) * (1 - progress(t, 7.8, 8.4));
  const climbUp = progress(t, 10.3, 14.2);
  const descendMiddle = progress(t, 17.5, 21.7);
  const leftExit = progress(t, 48, 51);
  const rightExit = progress(t, 48, 51);
  const leftWalk = Math.min(1, moving(t, 3.05, 5.35) + moving(t, 21.7, 23.5) + moving(t, 24, 28) + moving(t, 48, 51));
  const rightWalk = Math.min(1, moving(t, 3.2, 5.5) + moving(t, 14.2, 16.2)
    + moving(t, 16.8, 22.5) + moving(t, 22.5, 25) + moving(t, 36, 37.2)
    + moving(t, 37.2, 41.3) + moving(t, 41.3, 42.3) + moving(t, 42.3, 46.5) + moving(t, 48, 51));
  const climbWeight = moving(t, 10.3, 14.2) + moving(t, 17.5, 21.7);
  const leftGuide = moving(t, 13.8, 17.5) + moving(t, 26.5, 30.1) + moving(t, 39.5, 46.5);
  const rightCarry = moving(t, 16.8, 22.5) + moving(t, 37.2, 41.3) + moving(t, 42.3, 46.5);
  const rightGuide = moving(t, 23.5, 36.5);
  stage.climber.root.position.set(
    mix(-5.5, -4.1, leftEnter) + progress(t, 9.7, 10.7) * 0.6 + climbUp * 0.2
      - progress(t, 21.7, 23.5) * 0.9 + progress(t, 24, 28) * 2.6 - 4.2 * leftExit,
    0.04 + climbUp * 2.55 - descendMiddle * 2.55 + Math.abs(Math.sin(t * 8.5)) * leftWalk * 0.035,
    mix(1.28, 0.62, climbUp) + descendMiddle * 0.8,
  );
  let leftFacing = mix(Math.PI / 2, Math.PI, progress(t, 5.4, 8.5));
  if (t >= 23.5 && t < 28) leftFacing = mix(Math.PI, Math.PI / 2, progress(t, 23.5, 24.2))
    + Math.PI / 2 * progress(t, 27.2, 28);
  if (t >= 46.5) leftFacing = mix(Math.PI, 2 * Math.PI, progress(t, 46.5, 47.3));
  if (t >= 48) leftFacing = mix(2 * Math.PI, 3 * Math.PI / 2, progress(t, 48, 48.5));
  stage.climber.root.rotation.y = leftFacing;
  const rightX = mix(5.7, 3.1, rightEnter) + 2.5 * progress(t, 14.2, 16.2)
    - 7.25 * progress(t, 16.8, 22.5) + 4.65 * progress(t, 22.5, 25)
    + 2.6 * progress(t, 36, 37.2) - 3 * progress(t, 37.2, 41.3)
    + 3 * progress(t, 41.3, 42.3) - 3 * progress(t, 42.3, 46.5) + 3.6 * rightExit;
  stage.builder.root.position.set(rightX, 0.04 + Math.abs(Math.sin(t * 8.5)) * rightWalk * 0.035, 1.1);
  let facing = mix(3 * Math.PI / 2, Math.PI, progress(t, 5.5, 8.5));
  if (t >= 14.2 && t < 16.2) facing = mix(Math.PI, Math.PI / 2, progress(t, 14.2, 14.8));
  if (t >= 16.2 && t < 16.8) facing = mix(Math.PI / 2, 3 * Math.PI / 2, progress(t, 16.2, 16.8));
  if (t >= 16.8 && t < 22.5) facing = mix(3 * Math.PI / 2, Math.PI, progress(t, 21.8, 22.5));
  if (t >= 35.6 && t < 37.2) facing = mix(Math.PI, Math.PI / 2, progress(t, 35.6, 36.2));
  if (t >= 37.2 && t < 41.3) facing = mix(Math.PI / 2, 3 * Math.PI / 2, progress(t, 37.2, 37.7));
  if (t >= 41.3 && t < 42.3) facing = mix(3 * Math.PI / 2, Math.PI / 2, progress(t, 41.3, 41.7));
  if (t >= 42.3 && t < 46.5) facing = mix(Math.PI / 2, 3 * Math.PI / 2, progress(t, 42.3, 42.8));
  if (t >= 46.5) facing = mix(3 * Math.PI / 2, Math.PI, progress(t, 46.5, 47.2));
  if (t >= 47.2 && t < 48) facing = mix(Math.PI, 2 * Math.PI, progress(t, 47.2, 47.8));
  if (t >= 48) facing = mix(2 * Math.PI, 5 * Math.PI / 2, progress(t, 48, 48.5));
  stage.builder.root.rotation.y = facing;
  poseWorker(stage.climber, t, leftWalk, think, climbWeight, 0, leftGuide);
  poseWorker(stage.builder, t, rightWalk, think, 0, rightCarry, rightGuide);
  stage.climber.arms[1].upper.rotation.x -= 0.65 * (hammer(t, 15.4, 17.5) + hammer(t, 29, 30.1) + hammer(t, 40.4, 41.3));
  stage.builder.arms[0].upper.rotation.x -= 0.65 * (hammer(t, 21.5, 22.5) + hammer(t, 29, 30.1)
    + hammer(t, 35.5, 36.5) + hammer(t, 40.4, 41.3) + hammer(t, 45.5, 46.5));
  for (const person of [stage.climber, stage.builder]) {
    person.thought.visible = think > 0.02;
    person.thought.scale.setScalar(Math.max(0.001, think));
    person.thought.position.y = 2.1 + Math.sin(t * 2.4) * 0.04;
  }

  const headerLift = progress(t, 10.5, 13.2), headerTravel = progress(t, 13.2, 15.4);
  const headerSet = progress(t, 15.4, 17.5);
  stage.header.visible = t >= 10.5;
  stage.header.position.set(mix(4, -0.35, headerTravel), mix(0.68, 3.83, headerLift) - 0.35 * headerSet
    + 0.035 * hammer(t, 15.4, 17.5), mix(0.38, -0.41, headerSet));
  stage.header.rotation.z = mix(-0.045, 0, headerSet);
  const leftFit = progress(t, 16.8, 22.5);
  stage.sidebar.visible = t >= 16.8;
  stage.sidebar.position.set(mix(5.0, -2.45, leftFit), mix(0.8, 2.25, leftFit)
    + 0.035 * hammer(t, 21.5, 22.5), mix(0.38, -0.41, progress(t, 21.5, 22.5)));
  stage.sidebar.rotation.z = mix(0.07, 0, leftFit);
  const contentLift = progress(t, 23.5, 26.5), contentTravel = progress(t, 26.5, 29), contentSet = progress(t, 29, 30.1);
  stage.content.visible = t >= 23.5;
  stage.content.position.set(mix(4, -0.35, contentTravel), mix(0.78, 2.62, contentLift) - 0.37 * contentSet
    + 0.035 * hammer(t, 29, 30.1), mix(0.38, -0.41, contentSet));
  stage.content.rotation.z = mix(0.05, 0, contentSet);
  const rightLift = progress(t, 31, 33.5), rightTravel = progress(t, 33.5, 34.7);
  const rightSet = progress(t, 34.7, 36.5);
  stage.rightSidebar.visible = t >= 31;
  stage.rightSidebar.position.set(mix(4, 1.75, rightTravel), mix(0.72, 2.58, rightLift) - 0.33 * rightSet
    + 0.035 * hammer(t, 35.5, 36.5), mix(0.38, -0.41, rightSet));
  stage.rightSidebar.rotation.z = mix(0.06, 0, rightSet);
  const lowerFit = progress(t, 37.2, 41.3);
  stage.lowerSidebar.visible = t >= 37.2;
  stage.lowerSidebar.position.set(mix(5, -0.35, lowerFit), mix(0.55, 1.1, lowerFit)
    + 0.035 * hammer(t, 40.4, 41.3), mix(0.38, -0.41, progress(t, 40.4, 41.3)));
  stage.lowerSidebar.rotation.z = mix(0.04, 0, lowerFit);
  const footerFit = progress(t, 42.3, 46.5);
  stage.footer.visible = t >= 42.3;
  stage.footer.position.set(mix(5, -0.35, footerFit), mix(0.42, 0.5, footerFit)
    + 0.035 * hammer(t, 45.5, 46.5), mix(0.38, -0.41, progress(t, 45.5, 46.5)));
  stage.footer.rotation.z = mix(0.04, 0, footerFit);

  const carrying = t >= 10.5 && t < 17.5 ? stage.header
    : t >= 23.5 && t < 30.1 ? stage.content
      : t >= 31 && t < 36.5 ? stage.rightSidebar : null;
  const craneX = carrying ? carrying.position.x
    : t < 10.5 ? mix(-0.35, 4, progress(t, 8.4, 10.5))
      : t < 23.5 ? mix(-0.35, 4, progress(t, 17.5, 23.5))
        : t < 31 ? mix(-0.35, 4, progress(t, 30.1, 31))
          : mix(1.75, 0.6, progress(t, 36.5, 39));
  const craneY = carrying ? carrying.position.y + (carrying === stage.header ? 0.58 : 1.06)
    : t < 10.5 ? mix(4.45, 1.26, progress(t, 8.4, 10.5))
      : t < 23.5 ? mix(4.06, 1.84, progress(t, 17.5, 23.5))
        : t < 31 ? mix(3.31, 1.78, progress(t, 30.1, 31))
          : mix(3.31, 4.15, progress(t, 36.5, 39));
  stage.trolley.position.set(craneX, 5.1, -0.45);
  stage.hook.position.set(craneX, craneY, 0.3);
  placeCable(stage.rope, new THREE.Vector3(craneX, 5.05, -0.45), stage.hook.position);
  for (const [index, sling] of stage.slings.entries()) {
    sling.visible = !!carrying;
    if (carrying) placeCable(sling, stage.hook.position, new THREE.Vector3(
      carrying.position.x + (index ? 1 : -1) * (carrying === stage.header ? 1.8 : carrying === stage.content ? 1 : 0.38),
      carrying.position.y + (carrying === stage.header ? 0.31 : 0.78),
      carrying.position.z + 0.15,
    ));
  }
}

function createMeteor(scene: THREE.Scene) {
  const body = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), new THREE.MeshStandardMaterial({ color: "#ff8c32", emissive: "#ff581c", emissiveIntensity: 2.8, roughness: 0.55 }));
  body.add(core);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), new THREE.MeshBasicMaterial({ color: "#ff9b36", transparent: true, opacity: 0.27, depthWrite: false }));
  body.add(glow);
  for (let i = 0; i < 3; i++) {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.25 - i * 0.055, 2.5 + i * 0.45, 9), new THREE.MeshBasicMaterial({ color: i === 2 ? "#fff1bd" : "#ff7c2a", transparent: true, opacity: 0.18 - i * 0.035, depthWrite: false }));
    tail.position.y = -1.45 - i * 0.2;
    body.add(tail);
  }
  body.visible = false;
  scene.add(body);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: "#ff9238", transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  flash.visible = false;
  scene.add(flash);
  return { body, flash, flashMaterial: flash.material as THREE.MeshBasicMaterial };
}

type WorkerSnapshot = { position: THREE.Vector3; facing: number; visible: boolean };
function snapshotWorker(person: ReturnType<typeof worker>): WorkerSnapshot {
  return { position: person.root.position.clone(), facing: person.root.rotation.y, visible: person.root.visible };
}
function escapeWorker(person: ReturnType<typeof worker>, snapshot: WorkerSnapshot, seconds: number, left: boolean, ladder: boolean) {
  person.root.visible = snapshot.visible;
  if (!snapshot.visible) return;
  const reaction = Math.min(1, seconds / 0.38);
  person.root.position.copy(snapshot.position);
  person.head.rotation.z = Math.sin(reaction * Math.PI) * (left ? -0.18 : 0.18);
  if (seconds < 0.38) {
    person.root.rotation.y = snapshot.facing;
    person.torso.rotation.z += (left ? -1 : 1) * 0.13 * reaction;
    for (const arm of person.arms) arm.upper.rotation.x -= 0.7 * reaction;
    return;
  }
  const elapsed = seconds - 0.38;
  const descent = ladder ? Math.min(1, elapsed / Math.max(0.2, snapshot.position.y / 1.25)) : 1;
  if (ladder && descent < 1) {
    person.root.position.y = snapshot.position.y * (1 - descent);
    person.root.position.x = mix(snapshot.position.x, -3.55, descent);
    person.root.position.z = mix(snapshot.position.z, 1.28, descent);
    person.root.rotation.y = Math.PI;
    poseWorker(person, elapsed, 0, 0, 1, 0, 0);
    return;
  }
  const walkTime = Math.max(0, elapsed - (ladder ? Math.max(0.2, snapshot.position.y / 1.25) : 0));
  const distance = Math.min(3.8, walkTime * 2.4);
  person.root.position.x = (ladder ? -3.55 : snapshot.position.x) + (left ? -distance : distance);
  person.root.position.y = 0.04 + Math.abs(Math.sin(walkTime * 9)) * 0.035;
  person.root.position.z = ladder ? 1.28 : snapshot.position.z;
  person.root.rotation.y = left ? 3 * Math.PI / 2 : Math.PI / 2;
  poseWorker(person, walkTime, 1, 0, 0, 0, 0);
  person.root.visible = Math.abs(person.root.position.x) < 6.3;
}

function createFragments(scene: THREE.Scene) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.09, 0.07), mat("#a9c6fa"), 72);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const dummy = new THREE.Object3D();
  const pieces: { born: number; x: number; y: number; z: number; vx: number; vy: number; vz: number }[] = [];
  const draw = (time: number) => {
    for (let i = 0; i < 72; i++) {
      const piece = pieces[i];
      if (piece) {
        const age = Math.max(0, time - piece.born);
        dummy.position.set(piece.x + piece.vx * age, Math.max(0.02, piece.y + piece.vy * age - 4.8 * age * age), piece.z + piece.vz * age);
        dummy.rotation.set(age * (i % 2 ? 4 : -3), age * 2.6, age * 5);
        dummy.scale.setScalar(age < 2.7 ? 1 : 0.001);
      } else { dummy.position.set(0, -20, 0); dummy.scale.setScalar(0.001); }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  const burst = (time: number, count: number) => {
    for (let i = 0; i < Math.min(72, count * 15); i++) {
      const seed = pieces.length + i + time * 17;
      pieces.push({ born: time, x: -0.35 + Math.sin(seed * 2.1) * 1.3, y: 1.2 + (i % 4) * 0.35, z: 0.25,
        vx: Math.sin(seed * 3.7) * 2.1, vy: 1.7 + (i % 5) * 0.35, vz: 1.3 + Math.cos(seed) * 0.9 });
    }
    if (pieces.length > 72) pieces.splice(0, pieces.length - 72);
  };
  const clear = () => { pieces.length = 0; draw(0); };
  clear();
  return { burst, draw, clear };
}

export function ConstructionScene({
  snowEnabled = true,
  showControls = true,
  theme = "winter",
}: {
  snowEnabled?: boolean;
  showControls?: boolean;
  theme?: "winter" | "sakura";
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const resetRef = useRef<() => void>(() => {});
  const meteorRef = useRef<() => void>(() => {});
  const autoLoopRef = useRef(true);
  const snowEnabledRef = useRef(snowEnabled);
  const stageVisualRef = useRef<Stage | null>(null);
  const themeTargetsRef = useRef(
    new Map<THREE.MeshStandardMaterial, { winter: THREE.Color; sakura: THREE.Color }>()
  );
  const themeTargetBlendRef = useRef(theme === "sakura" ? 1 : 0);
  const themeCurrentBlendRef = useRef(theme === "sakura" ? 1 : 0);
  const lightsRef = useRef<{ hemi: THREE.HemisphereLight; dir: THREE.DirectionalLight } | null>(null);
  const [phase, setPhase] = useState("Đang chuẩn bị công trình 3D");
  const [unavailable, setUnavailable] = useState(false);
  const [autoLoop, setAutoLoop] = useState(true);

  useEffect(() => { snowEnabledRef.current = snowEnabled; }, [snowEnabled]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      setUnavailable(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);
    const world = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(6.7, 5.1, 13);
    camera.lookAt(0, 2.5, 0);
    const hemiLight = new THREE.HemisphereLight("#e8f3ff", "#314269", 2.3);
    world.add(hemiLight);
    const light = new THREE.DirectionalLight("#fff2d9", 3);
    light.position.set(-4, 10, 8);
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.camera.left = light.shadow.camera.bottom = -11;
    light.shadow.camera.right = light.shadow.camera.top = 11;
    world.add(light);
    lightsRef.current = { hemi: hemiLight, dir: light };
    const stage = build(world);
    stageVisualRef.current = stage;
    const winterHemiSky = new THREE.Color("#d9ecff");
    const sakuraHemiSky = new THREE.Color("#fff6f8");
    const winterHemiGround = new THREE.Color("#2b3e68");
    const sakuraHemiGround = new THREE.Color("#7d5b77");
    const winterDirColor = new THREE.Color("#e4efff");
    const sakuraDirColor = new THREE.Color("#fff0d6");
    world.traverse((object) => {
      if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial) {
        const original = object.material.color.getHexString();
        const winter = new THREE.Color(`#${original}`);
        const sakura = new THREE.Color(SAKURA_COLORS[original] ?? `#${original}`);
        themeTargetsRef.current.set(object.material, { winter, sakura });
      }
    });
    const applyThemeBlend = (t: number) => {
      const eased = t * t * (3 - 2 * t);
      for (const [material, pair] of themeTargetsRef.current) {
        material.color.lerpColors(pair.winter, pair.sakura, eased);
      }
      hemiLight.color.lerpColors(winterHemiSky, sakuraHemiSky, eased);
      hemiLight.groundColor.lerpColors(winterHemiGround, sakuraHemiGround, eased);
      hemiLight.intensity = 2.25 + 0.3 * eased;
      light.color.lerpColors(winterDirColor, sakuraDirColor, eased);
      light.intensity = 2.85 + 0.25 * eased;
    };
    applyThemeBlend(themeCurrentBlendRef.current);
    const snow = createSnowField(world);
    const meteors = Array.from({ length: MAX_FLYING }, () => createMeteor(world));
    const fragments = createFragments(world);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 2.45, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 10;
    controls.maxDistance = 21;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = 1.8;
    controls.update();

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cycle = resetMeteorCycle(reduced, DURATION);
    let weatherTime = 0, previous = 0, frame = 0, visible = false, lastPhase = "";
    const impactAt = new THREE.Vector3(-0.35, 2.52, 0.35);
    const flightPaths = new Map<number, { from: THREE.Vector3; direction: THREE.Vector3 }>();
    let climberStart: WorkerSnapshot | null = null, builderStart: WorkerSnapshot | null = null;
    let ladderEscape = false;
    const panels = [stage.header, stage.sidebar, stage.content, stage.rightSidebar, stage.lowerSidebar, stage.footer];
    const hitTargets = [stage.platform, stage.browser.children[0], ...panels.map((panel) => panel.children[0])].filter((item): item is THREE.Object3D => !!item);
    stage.crane.traverse((item) => { if (item instanceof THREE.Mesh && !(item instanceof THREE.InstancedMesh) && item !== stage.mastSnow) hitTargets.push(item); });
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pointerStarts = new Map<number, { x: number; y: number; at: number }>();
    let lastShedAt = 0;
    const prevCamPos = camera.position.clone();
    resetSnow(stage, reduced);
    snow.points.visible = !reduced && snowEnabledRef.current;
    snow.shedPoints.visible = !reduced && snowEnabledRef.current;

    const triggerSnowShake = (strength: number, force = false) => {
      if (reduced || !snowEnabledRef.current) return;
      const nowMs = performance.now();
      if (!force && nowMs - lastShedAt < 340) return;
      lastShedAt = nowMs;
      world.updateMatrixWorld(true);
      const origins = [
        ...stage.snowCaps.beam.shed(strength, nowMs * 0.001),
        ...(stage.browser.scale.y > 0.7 ? stage.snowCaps.browser.shed(strength * 0.9, nowMs * 0.001 + 1.7) : []),
      ];
      spawnShedBurst(snow, origins);
    };

    const clearDestruction = () => {
      for (const meteor of meteors) { meteor.body.visible = false; meteor.flash.visible = false; }
      flightPaths.clear();
      fragments.clear();
      climberStart = builderStart = null;
      stage.browser.rotation.set(0, 0, 0);
      stage.crane.rotation.set(0, 0, 0);
      for (const panel of panels) panel.rotation.set(0, 0, 0);
    };
    const freezeScene = () => {
      renderStage(stage, cycle.buildTime);
      climberStart = snapshotWorker(stage.climber);
      builderStart = snapshotWorker(stage.builder);
      ladderEscape = !!climberStart.visible && climberStart.position.y > 0.22 && cycle.buildTime >= 10.3 && cycle.buildTime < 21.7;
    };
    const beginMeteor = () => {
      if (cycle.phase !== "destruction") freezeScene();
      cycle = enqueueMeteor(cycle, reduced);
      if (reduced) return;
    };
    meteorRef.current = beginMeteor;
    const handlePointerDown = (event: PointerEvent) => {
      triggerSnowShake(0.45);
      pointerStarts.set(event.pointerId, { x: event.clientX, y: event.clientY, at: performance.now() });
    };
    const handlePointerUp = (event: PointerEvent) => {
      const start = pointerStarts.get(event.pointerId);
      pointerStarts.delete(event.pointerId);
      if (!start || !isMeteorTap(event.clientX - start.x, event.clientY - start.y, performance.now() - start.at)) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(hitTargets, false).some(({ object }) => {
        for (let part: THREE.Object3D | null = object; part && part !== world; part = part.parent) if (!part.visible) return false;
        return true;
      });
      if (hit) beginMeteor();
    };
    const handlePointerCancel = (event: PointerEvent) => { pointerStarts.delete(event.pointerId); };
    renderer.domElement.addEventListener("pointerdown", handlePointerDown, { passive: true });
    renderer.domElement.addEventListener("pointerup", handlePointerUp, { passive: true });
    renderer.domElement.addEventListener("pointercancel", handlePointerCancel, { passive: true });
    const resize = () => {
      const width = mount.clientWidth, height = mount.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(world, camera);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!visible || document.visibilityState !== "visible") { previous = now; return; }
      const dt = previous ? Math.max(0, (now - previous) / 1000) : 0;
      previous = now;
      const formFocused = document.activeElement instanceof HTMLElement && !!document.activeElement.closest("form");
      const before = cycle;
      const next = advanceMeteorCycle(cycle, dt, !reduced && autoLoopRef.current && !formFocused, DURATION, reduced);
      if (before.phase !== "destruction" && next.phase === "destruction") freezeScene();
      cycle = next;
      if (before.phase === "destruction" && cycle.phase !== "destruction") { clearDestruction(); resetSnow(stage, reduced); }
      const newImpacts = cycle.phase === "destruction" ? cycle.impacts - before.impacts : 0;
      if (newImpacts > 0) { fragments.burst(cycle.destructionTime, newImpacts); triggerSnowShake(Math.min(0.85, 0.42 + newImpacts * 0.13), true); }
      renderStage(stage, cycle.buildTime);
      if (cycle.phase === "destruction") {
        if (climberStart) escapeWorker(stage.climber, climberStart, cycle.destructionTime, true, ladderEscape);
        if (builderStart) escapeWorker(stage.builder, builderStart, cycle.destructionTime, false, false);
        camera.updateMatrixWorld();
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        cycle.active.forEach((flight, index) => {
          let path = flightPaths.get(flight.id);
          if (!path) {
            const side = [-1, 1, -0.45][flight.id % 3] ?? -1;
            const from = impactAt.clone().addScaledVector(up, 5.2).addScaledVector(right, side * 4.5);
            path = { from, direction: impactAt.clone().sub(from) };
            flightPaths.set(flight.id, path);
          }
          const view = meteors[index];
          if (!view) return;
          const p = Math.min(1, flight.age / METEOR_APPROACH);
          view.body.visible = true;
          view.body.position.copy(path.from).addScaledVector(path.direction, p * p);
          view.body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), path.direction.clone().normalize());
          view.body.scale.setScalar(0.8 + p * 0.45);
        });
        meteors.forEach((view, index) => { if (index >= cycle.active.length) view.body.visible = false; });
        const flash = meteors[0];
        if (flash) {
          flash.flash.visible = cycle.impacts > 0 && cycle.sinceLastImpact < 0.7 && !reduced;
          flash.flash.position.copy(impactAt);
          flash.flash.scale.setScalar(0.3 + Math.min(1, cycle.sinceLastImpact / 0.35) * 1.8);
          flash.flashMaterial.opacity = Math.max(0, 0.38 * (1 - cycle.sinceLastImpact / 0.7));
        }
        if (cycle.impacts > 0 && !reduced) {
          const fall = Math.min(1, Math.max(0, cycle.destructionTime - METEOR_APPROACH) / METEOR_DEBRIS);
          const eased = fall * fall * (3 - 2 * fall);
          const angle = -1.12 * eased;
          const halfHeight = 2.175 * stage.browser.scale.y;
          stage.browser.rotation.x = angle;
          stage.browser.position.y = 0.18 + halfHeight * Math.cos(angle);
          stage.browser.position.z = -0.62 + halfHeight * Math.sin(angle);
          const shake = Math.sin(cycle.sinceLastImpact * 30) * 0.09 * Math.exp(-cycle.sinceLastImpact * 2);
          stage.crane.rotation.z = shake;
          panels.forEach((panel, i) => {
            if (!panel.visible) return;
            const side = i % 2 ? 1 : -1;
            const relative = panel.position.clone().sub(new THREE.Vector3(-0.35, 0.18, -0.62)).applyAxisAngle(new THREE.Vector3(1, 0, 0), angle);
            panel.position.set(-0.35, 0.18, -0.62).add(relative);
            panel.position.x += side * (0.25 + i * 0.07) * eased;
            panel.position.y -= (0.35 + i * 0.12) * eased * eased;
            panel.position.z += (0.18 + i * 0.04) * eased;
            panel.rotation.x = angle + side * 0.15 * eased;
            panel.rotation.z += side * (0.16 + i * 0.025) * eased;
          });
          if (fall > 0.08) for (const sling of stage.slings) sling.visible = false;
          else {
            const t = cycle.buildTime;
            const carrying = t >= 10.5 && t < 17.5 ? stage.header
              : t >= 23.5 && t < 30.1 ? stage.content
                : t >= 31 && t < 36.5 ? stage.rightSidebar : null;
            if (carrying) stage.slings.forEach((sling, index) => placeCable(sling, stage.hook.position, new THREE.Vector3(
              carrying.position.x + (index ? 1 : -1) * (carrying === stage.header ? 1.8 : carrying === stage.content ? 1 : 0.38),
              carrying.position.y + (carrying === stage.header ? 0.31 : 0.78), carrying.position.z + 0.15,
            )));
          }
        }
        fragments.draw(cycle.destructionTime);
      }
      snow.points.visible = !reduced && snowEnabledRef.current;
      snow.shedPoints.visible = !reduced && snowEnabledRef.current;
      if (snow.points.visible && dt) {
        const snowDt = Math.min(0.05, dt);
        weatherTime += snowDt;
        updateSnow(snow, stage, snowDt, weatherTime);
      }
      if (Math.abs(themeCurrentBlendRef.current - themeTargetBlendRef.current) > 0.0005) {
        if (reduced) {
          themeCurrentBlendRef.current = themeTargetBlendRef.current;
        } else {
          const step = Math.min(0.05, dt || 0.016) / 0.78;
          const diff = themeTargetBlendRef.current - themeCurrentBlendRef.current;
          themeCurrentBlendRef.current =
            Math.abs(diff) <= step
              ? themeTargetBlendRef.current
              : themeCurrentBlendRef.current + Math.sign(diff) * step;
        }
        applyThemeBlend(themeCurrentBlendRef.current);
      }
      const current = cycle.phase === "building" ? constructionPhase(cycle.buildTime)
        : cycle.phase === "complete" ? "Công trình hoàn thành · chạm để gọi thiên thạch"
          : cycle.impacts ? `Công trình đang đổ · ${cycle.impacts} va chạm` : `Công nhân đang thoát · ${cycle.active.length + cycle.pending.length} thiên thạch`;
      if (current !== lastPhase) { lastPhase = current; setPhase(current); }
      controls.update();
      // Brisk orbit rotation shakes snow off the crane beam & browser top
      const camDelta = camera.position.distanceTo(prevCamPos);
      if (camDelta > 0.16) {
        triggerSnowShake(Math.min(0.55, 0.24 + camDelta * 0.45));
      }
      prevCamPos.copy(camera.position);
      renderer.render(world, camera);
    };
    resetRef.current = () => {
      cycle = resetMeteorCycle(reduced, DURATION);
      previous = 0;
      clearDestruction();
      resetSnow(stage, reduced);
      renderStage(stage, cycle.buildTime);
      setPhase(reduced ? "Công trình hoàn thành" : constructionPhase(0));
      renderer.render(world, camera);
    };
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      previous = 0;
    }, { threshold: 0.1 });
    const resetElapsed = () => { previous = 0; };
    document.addEventListener("visibilitychange", resetElapsed);
    intersection.observe(mount);
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    renderStage(stage, cycle.buildTime);
    resize();
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("pointercancel", handlePointerCancel);
      pointerStarts.clear();
      meteorRef.current = () => {};
      resetRef.current = () => {};
      intersection.disconnect();
      document.removeEventListener("visibilitychange", resetElapsed);
      observer.disconnect();
      controls.dispose();
      stageVisualRef.current = null;
      lightsRef.current = null;
      themeTargetsRef.current.clear();
      const materials = new Set<THREE.Material>();
      world.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          object.geometry.dispose();
          (Array.isArray(object.material) ? object.material : [object.material]).forEach((item) => materials.add(item));
        }
      });
      materials.forEach((item) => {
        if (item instanceof THREE.MeshBasicMaterial) item.map?.dispose();
        item.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    const stage = stageVisualRef.current;
    if (!stage) return;
    const target = theme === "sakura" ? 1 : 0;
    themeTargetBlendRef.current = target;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      themeCurrentBlendRef.current = target;
      for (const [material, pair] of themeTargetsRef.current) {
        material.color.copy(target === 1 ? pair.sakura : pair.winter);
      }
    }
    stage.mastSnow.visible = snowEnabled;
    for (const cap of Object.values(stage.snowCaps)) cap.mesh.visible = snowEnabled;
  }, [theme, snowEnabled]);

  return (
    <section className="construction-shell relative z-10 w-full max-w-[520px]" aria-label="Công trình xây dựng website 3D">
      <div ref={mountRef} className="construction-viewport" aria-hidden="true" />
      {unavailable ? (
        <p className="construction-status">Trình duyệt chưa hỗ trợ cảnh 3D.</p>
      ) : showControls ? (
        <>
          <div className="construction-toolbar">
            <span className="construction-status" aria-live="polite" title={phase}>{phase}</span>
            <div className="construction-actions">
              <button type="button" className="construction-meteor-button" onClick={() => meteorRef.current()} aria-label="Gọi thiên thạch phá công trình">☄ Gọi thiên thạch</button>
              <button type="button" className="construction-loop-button" onClick={() => { autoLoopRef.current = !autoLoopRef.current; setAutoLoop(autoLoopRef.current); }} aria-pressed={autoLoop}>Tự lặp: {autoLoop ? "Bật" : "Tắt"}</button>
              <button type="button" onClick={() => resetRef.current()} aria-label="Xây lại công trình từ đầu">↺ Xây lại</button>
            </div>
          </div>
          <p className="construction-hint">Kéo để xoay góc nhìn · Cuộn để phóng to</p>
        </>
      ) : null}
    </section>
  );
}
