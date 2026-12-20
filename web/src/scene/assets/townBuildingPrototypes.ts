import * as THREE from 'three';
import { getTerrainHeight, isSpotClearForYard, ROUNDABOUT_C1, type BuildingArchetype, type BuildingInstance } from '../worldGen';
import { AtlasBuilder } from './buildingAtlas';

export interface BuildingProto {
  geometry: THREE.BufferGeometry;
  glows: Array<{ lx: number; lz: number; r: number }>;
}

// =============================================================================
// 1. WOODSMAN / UTILITY CABINS (Pine Ridge — 1A, 1B, 1C)
// =============================================================================

function buildWoodsmanA(): BuildingProto {
  const b = new AtlasBuilder();
  // BaseW=7.4, BaseH=4.0, BaseD=6.0
  b.box(7.4, 0.6, 6.0, 'stone', '#8f969e', 0, 0.3, 0);
  b.box(7.0, 3.4, 5.6, 'log', '#8c6645', 0, 2.3, 0);
  b.gablePrism(7.0, 5.6, 2.3, 'vWood', '#6b4d35', 0, 4.0, 0);
  b.gableRoof(7.3, 6.0, 4.0, 0.68, 'corrugated', '#4f5964', 0, 0, true, 0.25, 0.65, 0.55);
  b.chimney(2.0, 4.6, -1.3, 2.0, 'brickRed', '#9c5848');
  // Downpipes at all 4 corners
  for (const sx of [-3.54, 3.54]) for (const sz of [-2.84, 2.84]) b.downpipe(sx, sz, 4.0);

  // FRONT (+Z): covered porch, door, lit window, firewood, chopping stump
  b.porch(0, 3.7, 5.2, 1.8, 2.2, 0, '#9c7856', true);
  b.door(-0.9, 1.55, 2.83, 1.15, 2.05, 0, '#5a3a24');
  b.win(1.5, 2.35, 2.84, 1.15, 1.05, 0, 'lit', '#315743');
  b.win(0, 4.8, 2.84, 0.85, 0.8, 0, 'lit');
  b.firewood(-2.3, 0.34, 3.15, 0, 4, 3);
  b.cyl(0.32, 0.38, 0.58, 7, 'vWood', '#6d4b31', 2.4, 0.29, 4.1);

  // REAR (-Z): rear service stoop, door, shuttered window, firewood rack, attic vent
  b.box(2.2, 0.32, 1.2, 'vWood', '#6d4d35', -1.2, 0.16, -3.4);
  b.door(-1.2, 1.5, -2.83, 1.05, 1.95, Math.PI, '#4c3220');
  b.win(1.5, 2.3, -2.84, 1.15, 1.05, Math.PI, 'dim', '#315743');
  b.win(0, 4.8, -2.84, 0.8, 0.72, Math.PI, 'dim');
  b.firewood(1.7, 0.0, -3.3, Math.PI, 5, 3);

  // RIGHT (+X) & LEFT (-X): shuttered windows, utility stovepipe/vent, side crate
  b.win(3.54, 2.35, -0.9, 1.1, 1.0, Math.PI / 2, 'lit', '#315743');
  b.win(3.54, 2.35, 1.1, 1.1, 1.0, Math.PI / 2, 'dim', '#315743');
  b.win(-3.54, 2.35, -0.7, 1.1, 1.0, -Math.PI / 2, 'lit', '#315743');
  b.win(-3.54, 2.35, 1.2, 1.0, 0.95, -Math.PI / 2, 'lit', '#315743');
  b.box(0.45, 0.72, 0.52, 'smooth', '#475569', -3.76, 1.85, 0.25); // electric meter box
  b.drum(-3.95, 0, -1.9, '#9f2f2b');

  return b.buildNormalized(7.6, 4.0, 6.2);
}

function buildWoodsmanB(): BuildingProto {
  const b = new AtlasBuilder();
  // Cabin shifted left inside footprint + attached lean-to workshop on right (total ~9.4 x 4.2 x 6.0)
  b.box(6.4, 0.55, 5.8, 'stone', '#8f969e', -1.4, 0.275, 0);
  b.box(6.0, 3.65, 5.4, 'vWood', '#7a5c44', -1.4, 2.375, 0);
  b.gablePrism(6.0, 5.4, 2.2, 'vWood', '#684e39', -1.4, 4.2, 0);
  b.gableRoof(6.3, 5.8, 4.2, 0.7, 'corrugated', '#4a5562', -1.4, 0, true, 0.24, 0.5, 0.5);
  b.chimney(-0.4, 5.3, -1.0, 1.8, 'smooth', '#2a323c');

  // Attached right lean-to workshop (fits inside collider!)
  b.box(3.0, 0.28, 5.4, 'stone', '#788088', 3.1, 0.14, 0);
  b.box(3.15, 0.2, 5.6, 'corrugated', '#4e5864', 3.1, 3.15, 0, 0, 0, -0.26);
  b.box(3.0, 0.16, 5.4, 'snow', '#e4edf7', 3.1, 3.31, 0, 0, 0, -0.26);
  for (const px of [4.45]) for (const pz of [-2.45, 2.45]) b.box(0.22, 2.75, 0.22, 'vWood', '#5d422d', px, 1.5, pz);
  // Workshop interior back half wall + bench + tarp crate + woodpile
  b.box(2.9, 2.4, 0.2, 'vWood', '#614632', 3.05, 1.48, -2.5);
  b.box(1.5, 0.9, 2.5, 'vWood', '#9b744f', 2.45, 0.72, -1.0);
  b.firewood(2.7, 0.28, 1.5, 0, 4, 3);
  b.drum(4.15, 0.28, -1.4, '#295c68');

  // FRONT (+Z)
  b.porch(-1.6, 3.55, 4.4, 1.7, 2.25, 0, '#9a7553', true);
  b.door(-2.2, 1.55, 2.73, 1.1, 2.0, 0, '#4f3523');
  b.win(-0.4, 2.45, 2.74, 1.1, 1.05, 0, 'lit');
  b.win(-1.4, 4.95, 2.74, 0.85, 0.8, 0, 'lit');

  // REAR (-Z)
  b.door(-2.3, 1.5, -2.73, 1.35, 2.0, Math.PI, '#4f3523');
  b.win(-0.3, 2.4, -2.74, 1.1, 1.0, Math.PI, 'lit');
  b.win(-1.4, 4.95, -2.74, 0.85, 0.8, Math.PI, 'dim');
  b.win(2.95, 1.65, -2.62, 1.15, 0.95, Math.PI, 'lit');

  // LEFT (-X) & RIGHT (+X)
  b.win(-4.44, 2.4, -1.0, 1.1, 1.05, -Math.PI / 2, 'lit');
  b.win(-4.44, 2.4, 1.1, 1.1, 1.05, -Math.PI / 2, 'dim');
  b.box(1.3, 0.95, 1.05, 'stucco', '#998c70', -4.95, 0.475, 0.2); // tarped crate
  b.win(1.64, 2.4, 0.9, 1.0, 0.95, Math.PI / 2, 'lit');
  b.glows.push({ lx: 3.2, lz: 0.4, r: 3.6 });

  return b.buildNormalized(9.6, 4.2, 6.2);
}

function buildWoodsmanC(): BuildingProto {
  const b = new AtlasBuilder();
  // Ranger Outpost with red trim, solar panel, radio mast, twin generators
  b.box(7.8, 0.55, 6.0, 'stone', '#8f969e', 0, 0.275, 0);
  b.box(7.4, 3.45, 5.6, 'log', '#896243', 0, 2.275, 0);
  b.gablePrism(7.4, 5.6, 2.3, 'vWood', '#6a4c36', 0, 4.0, 0);
  b.gableRoof(7.7, 6.1, 4.0, 0.72, 'corrugated', '#46505b', 0, 0, true, 0.26, 0.65, 0.55);

  b.box(2.3, 0.1, 1.7, 'solar', '#ffffff', 1.4, 5.15, 1.45, 0.72, 0, 0);
  b.radioMast(-2.1, 5.15, -0.5, 3.3, 'beaconRed');
  b.chimney(0.2, 5.2, -1.0, 1.8, 'smooth', '#2a323c');
  for (const sx of [-3.74, 3.74]) for (const sz of [-2.84, 2.84]) b.downpipe(sx, sz, 4.0);

  // FRONT (+Z)
  b.porch(0, 3.6, 5.2, 1.75, 2.25, 0, '#967252', true);
  b.door(-1.0, 1.55, 2.83, 1.15, 2.05, 0, '#99342b');
  b.win(1.5, 2.35, 2.84, 1.15, 1.05, 0, 'lit', '#99342b');
  b.win(0, 4.85, 2.84, 0.9, 0.85, 0, 'lit', '#99342b');

  // REAR (-Z)
  b.door(1.1, 1.55, -2.83, 1.05, 1.95, Math.PI, '#99342b');
  b.box(1.9, 0.26, 1.2, 'stone', '#8b929a', 1.1, 0.13, -3.4);
  b.win(-1.5, 2.35, -2.84, 1.2, 1.05, Math.PI, 'lit', '#99342b');
  b.win(0, 4.85, -2.84, 0.9, 0.8, Math.PI, 'dim', '#99342b');
  b.box(0.7, 0.85, 0.3, 'smooth', '#475569', -0.2, 1.7, -2.95); // utility panel

  // LEFT (-X) side firewood shed + windows & RIGHT (+X) twin generators + tires
  b.box(1.3, 0.14, 3.8, 'corrugated', '#4a5562', -4.3, 2.55, 0, 0, 0, 0.28);
  b.firewood(-4.15, 0, -0.1, Math.PI / 2, 5, 3);
  b.win(-3.74, 2.35, 1.3, 1.05, 0.95, -Math.PI / 2, 'lit', '#99342b');
  b.win(3.74, 2.35, -1.1, 1.05, 0.95, Math.PI / 2, 'lit', '#99342b');
  b.win(3.74, 2.35, 1.1, 1.05, 0.95, Math.PI / 2, 'dim', '#99342b');
  b.generator(4.3, 0, 1.2, 0.15, 0.82);
  b.tires(4.2, 0, -0.9, 2);

  return b.buildNormalized(8.2, 4.0, 6.2);
}

// =============================================================================
// 2. SMALL ALPINE COTTAGES (Pine Ridge — 2A, 2B, 2C)
// =============================================================================

function buildAlpineA(): BuildingProto {
  const b = new AtlasBuilder();
  // Fieldstone ground floor + dark timber gable upper + slate snow roof
  b.box(7.6, 3.2, 6.4, 'stone', '#c4beb2', 0, 1.6, 0);
  b.box(7.6, 0.24, 6.55, 'vWood', '#4a3728', 0, 3.2, 0);
  b.gablePrism(7.6, 6.4, 3.0, 'vWood', '#523e2f', 0, 3.3, 0);
  b.gableRoof(8.0, 6.9, 3.3, 0.78, 'slateRoof', '#44505e', 0, 0, true, 0.3, 0.65, 0.55);
  b.chimney(2.2, 4.9, -1.3, 2.1, 'stone', '#9a9e9f');
  for (const sx of [-3.84, 3.84]) for (const sz of [-3.24, 3.24]) b.downpipe(sx, sz, 3.3);

  // FRONT (+Z)
  b.porch(-1.1, 4.0, 3.2, 1.8, 2.4, 0, '#8f6c4c', true);
  b.door(-1.1, 1.45, 3.23, 1.15, 2.1, 0, '#5a3a24');
  b.win(1.85, 1.8, 3.24, 1.15, 1.15, 0, 'lit', '#2e5842');
  b.win(0, 4.5, 3.24, 1.0, 1.0, 0, 'lit', '#2e5842');
  b.firewood(2.0, 0, 3.65, 0, 5, 2);

  // REAR (-Z): back timber balcony/deck, door, shuttered windows, gable window
  b.box(3.4, 0.2, 1.3, 'vWood', '#7a593d', 0, 3.25, -3.85);
  b.box(3.4, 0.75, 0.1, 'vWood', '#5a412e', 0, 3.68, -4.45);
  b.win(0, 4.5, -3.24, 1.05, 1.05, Math.PI, 'lit', '#2e5842');
  b.door(1.4, 1.45, -3.23, 1.05, 2.0, Math.PI, '#543622');
  b.win(-1.7, 1.8, -3.24, 1.15, 1.15, Math.PI, 'lit', '#2e5842');

  // BOTH SIDES (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    b.win(s * 3.84, 1.8, 1.3, 1.1, 1.1, ry, 'lit', '#2e5842');
    b.win(s * 3.84, 1.8, -1.3, 1.1, 1.1, ry, s > 0 ? 'dim' : 'lit', '#2e5842');
  }
  b.firewood(-4.1, 0, 0, -Math.PI / 2, 4, 2);

  return b.buildNormalized(8.0, 3.5, 6.6);
}

function buildAlpineB(): BuildingProto {
  const b = new AtlasBuilder();
  // Dark timber chalet left + attached carport/woodshed right
  b.box(6.8, 1.0, 6.0, 'stone', '#bab6ae', -1.4, 0.5, 0);
  b.box(6.6, 2.7, 5.8, 'vWood', '#513c2e', -1.4, 2.35, 0);
  b.gablePrism(6.6, 5.8, 2.9, 'vWood', '#4b372a', -1.4, 3.7, 0);
  b.gableRoof(7.0, 6.4, 3.7, 0.78, 'slateRoof', '#414c5a', -1.4, 0, true, 0.3, 0.55, 0.5);
  // Front & Rear Roof Dormers!
  for (const sz of [1.45, -1.45]) {
    const ry = sz > 0 ? 0 : Math.PI;
    b.box(1.8, 1.35, 1.9, 'vWood', '#4d3a2c', 0.4, 4.95, sz);
    b.box(2.05, 0.24, 2.15, 'snow', '#e8f0f8', 0.4, 5.7, sz);
    b.win(0.4, 4.95, sz + (sz > 0 ? 0.98 : -0.98), 0.85, 0.8, ry, sz > 0 ? 'lit' : 'dim');
  }
  b.chimney(-0.6, 5.5, -1.2, 1.9, 'stone', '#9a9e9f');

  // FRONT (+Z)
  b.porch(-1.6, 3.75, 3.5, 1.85, 2.5, 0, '#967252', true);
  b.door(-1.6, 1.5, 2.93, 1.15, 2.05, 0, '#5a3a24');
  b.win(0.8, 2.15, 2.94, 1.15, 1.1, 0, 'lit', '#8f342c');
  b.win(-1.4, 4.85, 2.94, 0.95, 0.9, 0, 'lit', '#8f342c');

  // REAR (-Z)
  b.box(3.4, 0.26, 1.4, 'vWood', '#7a593d', -1.4, 0.13, -3.55);
  b.door(-2.2, 1.5, -2.93, 1.05, 2.0, Math.PI, '#543622');
  b.win(-0.1, 2.15, -2.94, 1.15, 1.1, Math.PI, 'lit', '#8f342c');
  b.win(-1.4, 4.85, -2.94, 0.95, 0.9, Math.PI, 'lit', '#8f342c');

  // LEFT (-X)
  b.win(-4.74, 2.15, 1.2, 1.1, 1.05, -Math.PI / 2, 'lit', '#8f342c');
  b.win(-4.74, 2.15, -1.2, 1.1, 1.05, -Math.PI / 2, 'dim', '#8f342c');

  // Attached Right Carport + Snowmobile silhouette + woodshed
  b.box(3.8, 0.24, 5.8, 'snow', '#e8f0f8', 3.7, 3.3, 0, 0, 0, -0.22);
  b.box(3.8, 0.16, 5.8, 'corrugated', '#4a5562', 3.7, 3.16, 0, 0, 0, -0.22);
  for (const pz of [-2.55, 2.55]) b.box(0.24, 2.95, 0.24, 'vWood', '#5d422d', 5.3, 1.475, pz);
  b.firewood(2.9, 0, -1.7, 0, 5, 3);
  // Snowmobile parked inside carport
  b.box(1.15, 0.65, 2.35, 'smooth', '#232830', 4.1, 0.42, 0.5);
  b.box(0.95, 0.42, 0.95, 'smooth', '#9c2f27', 4.1, 0.72, 1.15);

  return b.buildNormalized(10.2, 3.8, 6.4);
}

function buildAlpineC(): BuildingProto {
  const b = new AtlasBuilder();
  // Winterized Mountain Cabin w/ bay window, solar, satellite dish, mast, generator
  b.box(7.4, 0.95, 6.0, 'stone', '#bab6ae', 0, 0.475, 0);
  b.box(7.0, 2.85, 5.6, 'vWood', '#7b5e46', 0, 2.375, 0);
  b.gablePrism(7.0, 5.6, 2.9, 'vWood', '#6d523d', 0, 3.8, 0);
  b.gableRoof(7.4, 6.1, 3.8, 0.76, 'corrugated', '#4c5764', 0, 0, true, 0.28, 0.6, 0.55);

  b.box(2.3, 0.1, 1.75, 'solar', '#ffffff', -1.0, 5.2, 1.48, 0.76, 0, 0);
  b.cone(0.58, 0.3, 10, 'smooth', '#cbd5e1', 3.0, 4.5, 0.3, -0.9, 0, -0.45); // satellite dish
  b.radioMast(-2.6, 5.25, -0.6, 2.9, 'beaconAmber');
  b.chimney(2.0, 5.2, -1.1, 2.0, 'brickRed', '#9e5c4c');

  // FRONT (+Z)
  b.porch(-0.4, 3.65, 5.6, 1.85, 2.5, 0, '#967252', true);
  b.door(-0.8, 1.5, 2.83, 1.15, 2.05, 0, '#99342b');
  b.win(1.5, 2.3, 2.84, 1.25, 1.05, 0, 'lit');
  b.win(0, 4.8, 2.84, 1.0, 0.9, 0, 'lit');
  b.firewood(-2.5, 0.34, 3.15, 0, 4, 2);

  // RIGHT (+X) projecting bay window + utility gear
  b.box(0.85, 1.5, 2.4, 'vWood', '#6b503b', 3.9, 2.25, 0.2);
  b.box(0.95, 0.2, 2.55, 'snow', '#e8f0f8', 3.9, 3.08, 0.2);
  b.win(4.36, 2.25, 0.2, 1.7, 1.1, Math.PI / 2, 'lit');
  b.generator(4.1, 0, -1.85, -0.2, 0.78);
  b.tires(3.9, 0, 2.1, 2);

  // LEFT (-X) & REAR (-Z)
  b.win(-3.54, 2.3, 1.1, 1.15, 1.05, -Math.PI / 2, 'lit');
  b.win(-3.54, 2.3, -1.1, 1.15, 1.05, -Math.PI / 2, 'lit');
  b.box(2.1, 2.4, 1.35, 'vWood', '#654c38', 0, 1.6, -3.45); // rear mudroom annex
  b.box(2.25, 0.2, 1.5, 'snow', '#e8f0f8', 0, 2.88, -3.45);
  b.door(0, 1.45, -4.15, 1.05, 1.9, Math.PI, '#5a3a24');
  b.win(-2.2, 2.3, -2.84, 1.1, 1.05, Math.PI, 'lit');
  b.win(2.2, 2.3, -2.84, 1.1, 1.05, Math.PI, 'dim');
  b.win(0, 4.8, -2.84, 0.95, 0.9, Math.PI, 'lit');

  return b.buildNormalized(8.2, 4.0, 6.2);
}

// =============================================================================
// 3. OLD MARKET SHOPS (Upgraded 4-Sided — M_A, M_B, M_C)
// =============================================================================

function buildShopA(): BuildingProto {
  const b = new AtlasBuilder();
  // Alpine Bakery / General Store: warm stucco upper + dark storefront base + striped awning
  b.box(9.0, 2.9, 7.6, 'smooth', '#242d38', 0, 1.45, 0);
  b.box(9.0, 5.1, 7.6, 'stucco', '#d6c2a8', 0, 5.45, 0);
  b.box(9.35, 0.36, 7.95, 'limestone', '#bdb5a8', 0, 2.95, 0);
  b.box(9.45, 0.45, 8.05, 'limestone', '#c9c2b6', 0, 8.05, 0);
  b.box(8.8, 0.3, 7.4, 'snow', '#e8f0f8', 0, 8.42, 0);
  b.chimney(-2.8, 8.45, -1.6, 1.8, 'brickRed', '#9a5a4a');
  b.box(1.5, 0.9, 1.3, 'smooth', '#9aa4b0', 2.4, 8.95, -1.2); // rooftop HVAC
  for (const sx of [-4.54, 4.54]) for (const sz of [-3.84, 3.84]) b.downpipe(sx, sz, 8.0);

  // FRONT (+Z): glowing display windows + striped awning + upper apt windows
  b.box(8.4, 0.16, 1.9, 'awningStripe', '#e59a28', 0, 3.0, 4.55, 0.34, 0, 0);
  b.win(-2.6, 1.45, 3.84, 2.35, 1.85, 0, 'tall', undefined, false);
  b.win(2.6, 1.45, 3.84, 2.35, 1.85, 0, 'tall', undefined, false);
  b.door(0, 1.25, 3.83, 1.35, 2.35, 0, '#5a3a24');
  for (const wx of [-2.8, 0, 2.8]) b.win(wx, 5.55, 3.84, 1.2, 1.55, 0, wx === 0 ? 'dim' : 'lit', '#385446');
  b.glows.push({ lx: 0, lz: 4.9, r: 4.5 });

  // REAR (-Z): alley service door + step + crate + upper windows
  b.door(-2.2, 1.2, -3.83, 1.25, 2.15, Math.PI, '#38414c');
  b.box(2.0, 0.28, 1.2, 'smooth', '#7d8690', -2.2, 0.14, -4.35);
  b.box(1.1, 0.85, 0.9, 'vWood', '#8d6a49', 1.2, 0.425, -4.25);
  for (const wx of [-2.8, 0, 2.8]) b.win(wx, 5.55, -3.84, 1.2, 1.5, Math.PI, wx === -2.8 ? 'dim' : 'lit', '#385446');
  b.win(2.4, 1.65, -3.84, 1.3, 1.25, Math.PI, 'lit');

  // SIDES (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    b.win(s * 4.54, 1.6, 1.6, 1.45, 1.35, ry, 'lit');
    b.win(s * 4.54, 5.55, -1.5, 1.15, 1.45, ry, s > 0 ? 'lit' : 'dim', '#385446');
    b.win(s * 4.54, 5.55, 1.5, 1.15, 1.45, ry, 'lit', '#385446');
  }
  return b.buildNormalized(9.2, 8.2, 7.8);
}

function buildShopB(): BuildingProto {
  const b = new AtlasBuilder();
  // Brick Corner Merchant: civic brick + teal awning + bay window + rear fire door
  b.box(9.0, 3.0, 7.6, 'stone', '#8f969e', 0, 1.5, 0);
  b.box(9.0, 6.2, 7.6, 'brickCivic', '#b87664', 0, 6.1, 0);
  b.box(9.45, 0.4, 8.05, 'limestone', '#c9c2b6', 0, 3.05, 0);
  b.box(9.45, 0.48, 8.05, 'limestone', '#c9c2b6', 0, 9.25, 0);
  b.box(8.8, 0.3, 7.4, 'snow', '#e8f0f8', 0, 9.6, 0);
  b.box(1.9, 1.1, 1.4, 'smooth', '#9aa4b0', -2.2, 10.1, -1.4);
  b.cyl(0.28, 0.34, 1.6, 6, 'smooth', '#38414c', 2.9, 10.3, -1.6);

  // FRONT (+Z)
  b.box(8.3, 0.16, 1.9, 'awningStripe', '#28909c', 0, 3.05, 4.55, 0.34, 0, 0);
  b.win(-2.5, 1.55, 3.84, 2.3, 1.85, 0, 'tall', undefined, false);
  b.win(2.5, 1.55, 3.84, 2.3, 1.85, 0, 'tall', undefined, false);
  b.door(0, 1.25, 3.83, 1.35, 2.35, 0, '#4f3320');
  for (const wy of [4.8, 7.3]) {
    for (const wx of [-2.8, 0, 2.8]) {
      b.win(wx, wy, 3.84, 1.15, 1.5, 0, wy === 4.8 || wx !== 0 ? 'lit' : 'dim');
    }
  }
  b.glows.push({ lx: 0, lz: 4.9, r: 4.5 });

  // REAR (-Z)
  b.door(2.1, 1.25, -3.83, 1.3, 2.25, Math.PI, '#38414c');
  b.box(2.0, 0.16, 1.1, 'smooth', '#28313b', 2.1, 2.55, -4.3, -0.2, 0, 0);
  b.drum(-2.8, 0, -4.25, '#2b5f6c');
  for (const wy of [4.8, 7.3]) {
    for (const wx of [-2.8, 0, 2.8]) {
      b.win(wx, wy, -3.84, 1.15, 1.45, Math.PI, wx === 2.8 && wy === 7.3 ? 'dim' : 'lit');
    }
  }

  // SIDES (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wy of [4.8, 7.3]) {
      b.win(s * 4.54, wy, -1.6, 1.15, 1.45, ry, wy === 4.8 ? 'lit' : 'dim');
      b.win(s * 4.54, wy, 1.6, 1.15, 1.45, ry, 'lit');
    }
    b.win(s * 4.54, 1.65, 0, 1.75, 1.4, ry, 'lit');
  }
  return b.buildNormalized(9.2, 9.4, 7.8);
}

function buildShopC(): BuildingProto {
  const b = new AtlasBuilder();
  // Timber Arcade Shop: warm vertical wood lower + stucco upper + pitched snow gable roof
  b.box(9.0, 3.0, 7.6, 'vWood', '#725138', 0, 1.5, 0);
  b.box(9.0, 4.3, 7.6, 'stucco', '#d4c3aa', 0, 5.15, 0);
  b.box(9.2, 0.25, 7.8, 'vWood', '#4c3626', 0, 3.05, 0);
  b.gablePrism(9.0, 7.6, 2.2, 'stucco', '#d4c3aa', 0, 7.3, 0);
  b.gableRoof(9.3, 7.9, 7.3, 0.54, 'slateRoof', '#414c5a', 0, 0, true, 0.26, 0.6, 0.5);
  b.chimney(-3.1, 8.2, -1.2, 1.8, 'brickRed', '#9c5848');
  b.chimney(3.1, 8.2, -1.2, 1.8, 'brickRed', '#9c5848');

  // FRONT (+Z): striped awning + arcade posts + display glass
  b.box(8.5, 0.16, 1.8, 'awningStripe', '#c93a54', 0, 2.95, 4.5, 0.3, 0, 0);
  for (const px of [-3.9, 3.9]) b.box(0.24, 2.75, 0.24, 'vWood', '#4e3726', px, 1.375, 4.4);
  b.win(-2.3, 1.45, 3.84, 2.3, 1.85, 0, 'tall', undefined, false);
  b.win(2.3, 1.45, 3.84, 2.3, 1.85, 0, 'tall', undefined, false);
  b.door(0, 1.25, 3.83, 1.3, 2.25, 0, '#5a3a24');
  for (const wx of [-2.8, 0, 2.8]) b.win(wx, 5.2, 3.84, 1.2, 1.45, 0, 'lit', '#8f342c');
  b.win(0, 8.05, 3.84, 1.0, 0.9, 0, 'lit');
  b.glows.push({ lx: 0, lz: 4.85, r: 4.4 });

  // REAR (-Z): back timber porch landing + crates + windows
  b.box(4.2, 0.28, 1.4, 'vWood', '#7a593d', 0, 0.14, -4.3);
  b.door(-0.9, 1.3, -3.83, 1.15, 2.1, Math.PI, '#543622');
  b.firewood(1.2, 0.28, -4.25, Math.PI, 4, 2);
  for (const wx of [-2.8, 0, 2.8]) b.win(wx, 5.2, -3.84, 1.2, 1.45, Math.PI, wx === 0 ? 'dim' : 'lit', '#8f342c');
  b.win(0, 8.05, -3.84, 0.95, 0.85, Math.PI, 'dim');

  // SIDES (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    b.win(s * 4.54, 1.55, 0, 1.9, 1.45, ry, 'lit');
    b.win(s * 4.54, 5.2, -1.6, 1.15, 1.4, ry, 'lit', '#8f342c');
    b.win(s * 4.54, 5.2, 1.6, 1.15, 1.4, ry, s < 0 ? 'lit' : 'dim', '#8f342c');
  }
  return b.buildNormalized(9.2, 7.6, 7.8);
}

// =============================================================================
// 4. CIVIC SQUARE / TOWN CENTER (3A Municipal, 3B Archive, 3C Regional Bank)
// =============================================================================

function buildCivicA(): BuildingProto {
  const b = new AtlasBuilder();
  // Civic Municipal Hall: Ashlar limestone + brick belt + mansard slate roof + clock pediment + portico
  b.box(11.0, 0.7, 7.8, 'smooth', '#8c949c', 0, 0.35, 0);
  b.box(10.4, 8.1, 7.2, 'limestone', '#d8d0c2', 0, 4.75, 0);
  b.box(10.65, 0.52, 7.45, 'brickCivic', '#b56d5c', 0, 5.7, 0);
  b.box(11.1, 0.5, 7.9, 'limestone', '#ded7ca', 0, 8.95, 0);

  // Mansard slate roof + snow cap + clock pediment + flagpole
  b.cyl(4.4, 6.2, 2.2, 4, 'slateRoof', '#3f4a5a', 0, 10.25, 0, 0, Math.PI / 4, 0);
  b.parts[b.parts.length - 1].scale(1.28, 1.0, 0.9); // squash slightly along Z after rotateY
  b.box(7.8, 0.3, 4.9, 'snow', '#e8f0f8', 0, 11.45, 0);
  b.box(3.2, 2.2, 0.85, 'limestone', '#ded7ca', 0, 10.2, 3.6);
  b.box(1.75, 1.75, 0.14, 'clockFace', '#ffffff', 0, 10.2, 4.05);
  b.cyl(0.07, 0.1, 4.0, 6, 'smooth', '#c5d0dc', 0, 13.5, 0);
  b.box(1.8, 1.0, 0.08, 'smooth', '#b91c1c', 0.9, 14.8, 0);
  b.chimney(-3.6, 10.9, -1.2, 1.6, 'brickCivic', '#a66252');
  b.chimney(3.6, 10.9, -1.2, 1.6, 'brickCivic', '#a66252');

  // Corner pilasters wrapping 360°
  for (const sx of [-5.2, 5.2]) for (const sz of [-3.6, 3.6]) b.box(0.55, 8.2, 0.55, 'limestone', '#e2dcd0', sx, 4.8, sz);

  // FRONT (+Z): 4-column portico & steps
  b.box(4.4, 0.5, 2.0, 'limestone', '#ded7ca', 0, 3.9, 4.5);
  b.box(4.7, 0.25, 2.2, 'snow', '#e8f0f8', 0, 4.25, 4.5);
  for (const cx of [-1.7, -0.65, 0.65, 1.7]) b.cyl(0.2, 0.22, 3.35, 8, 'limestone', '#e2dcd0', cx, 2.15, 5.2);
  b.box(3.8, 0.35, 1.4, 'smooth', '#9aa2ab', 0, 0.175, 5.2);
  b.door(0, 1.75, 3.63, 1.75, 2.6, 0, '#5a3a24');
  b.glows.push({ lx: 0, lz: 5.5, r: 4.8 });

  // REAR (-Z): employee rear entrance portico + full 3-floor window grid
  b.box(3.2, 0.28, 1.3, 'limestone', '#ded7ca', 0, 3.45, -4.15);
  b.box(3.35, 0.18, 1.4, 'snow', '#e8f0f8', 0, 3.66, -4.15);
  for (const cx of [-1.25, 1.25]) b.cyl(0.16, 0.18, 2.95, 6, 'limestone', '#e2dcd0', cx, 1.9, -4.65);
  b.door(0, 1.65, -3.63, 1.5, 2.35, Math.PI, '#4f3320');
  b.box(2.8, 0.3, 1.2, 'smooth', '#9aa2ab', 0, 0.15, -4.5);

  for (const wx of [-3.6, -1.8, 1.8, 3.6]) {
    for (const wy of [2.25, 4.65, 7.15]) {
      b.win(wx, wy, 3.64, 1.05, 1.55, 0, wy === 7.15 && wx === -1.8 ? 'dim' : 'lit');
      b.win(wx, wy, -3.64, 1.05, 1.55, Math.PI, wy === 4.65 && wx === 3.6 ? 'dim' : 'lit');
    }
  }
  // BOTH SIDES (+X & -X): 3-floor windows
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wz of [-1.8, 0, 1.8]) {
      for (const wy of [2.25, 4.65, 7.15]) {
        b.win(s * 5.24, wy, wz, 1.05, 1.5, ry, wy === 7.15 && wz === 0 ? 'dim' : 'lit');
      }
    }
  }
  return b.buildNormalized(10.8, 9.2, 7.8);
}

function buildCivicB(): BuildingProto {
  const b = new AtlasBuilder();
  // Commercial Archive Block: 3-story brick, dark iron base, striped awning, fire escape, rooftop HVAC + mast
  b.box(10.0, 9.4, 7.2, 'brickCivic', '#b56d5c', 0, 4.7, 0);
  b.box(10.2, 2.7, 7.4, 'smooth', '#252c36', 0, 1.35, 0);
  b.box(10.55, 0.48, 7.75, 'limestone', '#d4cdc0', 0, 9.45, 0);
  b.box(9.8, 0.3, 7.0, 'snow', '#e8f0f8', 0, 9.8, 0);
  b.box(2.1, 1.15, 1.65, 'smooth', '#b4bec8', -2.6, 10.45, -1.2);
  b.radioMast(2.4, 9.9, -0.9, 4.0, 'beaconRed');
  b.chimney(-3.6, 9.8, 1.5, 1.5, 'smooth', '#28313b');

  // FRONT (+Z): striped awning + storefronts + mailboxes + upper windows
  b.box(4.6, 0.16, 1.65, 'awningStripe', '#d98c24', 2.1, 2.75, 4.35, 0.36, 0, 0);
  for (const sx of [-3.1, -0.3, 2.6]) b.win(sx, 1.35, 3.74, 2.1, 1.8, 0, 'tall', undefined, false);
  b.mailbox(4.0, 0, 4.2, 0, '#b91c1c');
  b.mailbox(4.6, 0, 4.2, 0, '#1d4ed8');
  b.glows.push({ lx: 0.4, lz: 4.9, r: 4.8 });

  // REAR (-Z): rear loading bay + steel canopy + upper windows + downpipes
  b.box(2.8, 2.25, 0.16, 'rollDoor', '#5a6674', -2.2, 1.25, -3.72);
  b.box(3.3, 0.16, 1.25, 'smooth', '#28313b', -2.2, 2.55, -4.25, -0.2, 0, 0);
  b.door(2.4, 1.25, -3.73, 1.25, 2.15, Math.PI, '#38414c');
  for (const sx of [-5.04, 5.04]) for (const sz of [-3.64, 3.64]) b.downpipe(sx, sz, 9.4);

  for (const wx of [-3.3, -1.1, 1.1, 3.3]) {
    for (const wy of [4.85, 7.35]) {
      b.win(wx, wy, 3.64, 1.18, 1.6, 0, wy === 7.35 && wx === -1.1 ? 'dim' : 'lit');
      b.win(wx, wy, -3.64, 1.18, 1.55, Math.PI, wy === 4.85 && wx === 1.1 ? 'dim' : 'lit');
    }
  }

  // LEFT (-X): iron fire escape platforms & diagonal stair flights!
  for (const fy of [4.1, 6.6]) {
    b.box(1.05, 0.14, 3.2, 'smooth', '#222831', -5.52, fy, 0.3);
    b.box(0.08, 0.85, 3.2, 'smooth', '#222831', -6.0, fy + 0.42, 0.3);
  }
  b.box(0.7, 3.4, 0.14, 'smooth', '#222831', -5.55, 5.35, 0.1, 0.65, 0, 0);
  // Side windows (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wz of [-1.5, 1.5]) {
      for (const wy of [4.85, 7.35]) b.win(s * 5.04, wy, wz, 1.1, 1.5, ry, wy === 7.35 && s > 0 && wz < 0 ? 'dim' : 'lit');
    }
    b.win(s * 5.04, 1.4, 0, 1.6, 1.5, ry, 'lit');
  }
  return b.buildNormalized(10.6, 9.6, 7.6);
}

function buildCivicC(): BuildingProto {
  const b = new AtlasBuilder();
  // Regional Bank & Post: Chamfered octagonal limestone corner + copper hip skylight
  b.chamferPrism(9.8, 7.4, 2.3, 8.2, 'limestone', '#d8d0c2', 0, 0, 0);
  b.chamferPrism(10.25, 7.85, 2.4, 0.48, 'limestone', '#e2dcd0', 0, 8.2, 0);
  b.cone(4.5, 2.2, 6, 'slateRoof', '#4a8579', 0, 9.7, -0.2); // oxidized copper hip roof
  b.parts[b.parts.length - 1].scale(1.18, 1.0, 0.88);
  b.box(7.0, 0.25, 4.3, 'snow', '#e8f0f8', 0, 8.8, -0.25);
  b.box(1.8, 0.95, 1.35, 'smooth', '#b4bec8', -2.3, 9.2, -1.7);
  b.radioMast(2.8, 8.7, -1.9, 3.1, 'beaconAmber');

  // FRONT (+Z): double timber bank doors + concrete steps + mailboxes
  b.door(0, 1.55, 3.74, 1.9, 2.65, 0, '#5a3a24');
  b.box(3.4, 0.36, 1.2, 'smooth', '#9aa2ab', 0, 0.18, 4.25);
  b.win(0, 5.7, 3.74, 1.4, 1.7, 0, 'tall');
  b.mailbox(2.4, 0, 4.15, 0, '#1d4ed8');
  b.mailbox(3.1, 0, 4.15, 0, '#b91c1c');
  b.glows.push({ lx: 0, lz: 4.6, r: 4.2 });

  // Chamfered diagonal corner windows
  for (const s of [-1, 1]) {
    b.win(s * 3.78, 2.15, 2.58, 1.5, 1.85, s * (Math.PI / 4), 'lit');
    b.win(s * 3.78, 5.7, 2.58, 1.4, 1.65, s * (Math.PI / 4), 'lit');
  }

  // REAR (-Z): armored vault/service rear door + concrete ramp + full 2-story windows
  b.door(0, 1.45, -3.74, 1.65, 2.35, Math.PI, '#38414c');
  b.box(2.8, 0.28, 1.15, 'smooth', '#8e96a0', 0, 0.14, -4.25);
  for (const wx of [-3.0, -1.3, 1.3, 3.0]) {
    b.win(wx, 5.7, -3.74, 1.15, 1.55, Math.PI, wx === -1.3 ? 'dim' : 'lit');
    if (Math.abs(wx) > 2) b.win(wx, 2.15, -3.74, 1.15, 1.55, Math.PI, 'lit');
  }

  // SIDES (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wz of [-2.1, -0.3]) {
      b.win(s * 4.94, 2.15, wz, 1.1, 1.55, ry, 'lit');
      b.win(s * 4.94, 5.7, wz, 1.1, 1.55, ry, s < 0 && wz < -1 ? 'dim' : 'lit');
    }
  }
  return b.buildNormalized(10.2, 8.6, 7.8);
}

// =============================================================================
// 5. RESIDENTIAL SOCIETIES (New Archetype — 4A Duplex, 4B Apartment, 4C Walk-Up)
// =============================================================================

function buildResA(): BuildingProto {
  const b = new AtlasBuilder();
  // Modular Duplex Townhouse: brick lower + cream Tudor stucco upper + twin gables & chimneys
  b.box(10.4, 3.1, 6.2, 'brickRed', '#a85f50', 0, 1.55, 0);
  b.box(10.4, 3.1, 6.2, 'stucco', '#d6c8b2', 0, 4.65, 0);
  b.box(10.65, 0.26, 6.45, 'vWood', '#4d3728', 0, 3.12, 0);
  b.gablePrism(10.4, 6.2, 2.6, 'stucco', '#d6c8b2', 0, 6.2, 0);
  b.gableRoof(10.8, 6.6, 6.2, 0.68, 'slateRoof', '#44505e', 0, 0, true, 0.28, 0.6, 0.5);
  b.chimney(-4.6, 7.2, -0.6, 1.8, 'brickRed', '#9e5848');
  b.chimney(4.6, 7.2, -0.6, 1.8, 'brickRed', '#9e5848');

  // FRONT (+Z): twin gables, twin covered porches, twin doors
  for (const tx of [-2.55, 2.55]) {
    b.box(3.4, 1.8, 1.4, 'stucco', '#d6c8b2', tx, 6.6, 2.6);
    b.box(3.6, 0.2, 1.6, 'snow', '#e8f0f8', tx, 7.58, 2.6);
    b.porch(tx, 3.7, 2.5, 1.35, 2.25, 0, '#967252', tx < 0);
    b.door(tx, 1.35, 3.14, 1.0, 2.0, 0, '#5a3a24');
    b.win(tx, 4.6, 3.14, 1.45, 1.25, 0, 'lit', '#2e5842');
  }
  b.win(0, 1.65, 3.14, 1.05, 1.2, 0, 'lit', '#2e5842');
  b.win(0, 4.6, 3.14, 1.05, 1.2, 0, 'dim', '#2e5842');

  // REAR (-Z): twin back patio decks + back doors + firewood + upper shuttered windows
  for (const tx of [-2.55, 2.55]) {
    b.box(2.8, 0.24, 1.25, 'vWood', '#7a593d', tx, 0.12, -3.7);
    b.door(tx, 1.35, -3.14, 1.0, 2.0, Math.PI, '#543622');
    b.win(tx, 4.6, -3.14, 1.45, 1.25, Math.PI, tx > 0 ? 'lit' : 'dim', '#2e5842');
  }
  b.firewood(0, 0, -3.45, Math.PI, 4, 2);

  // SIDES (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    b.win(s * 5.24, 1.65, 1.2, 1.1, 1.15, ry, 'lit', '#2e5842');
    b.win(s * 5.24, 4.6, -1.2, 1.1, 1.2, ry, 'lit', '#2e5842');
    b.win(s * 5.24, 4.6, 1.2, 1.1, 1.2, ry, s > 0 ? 'dim' : 'lit', '#2e5842');
  }
  return b.buildNormalized(10.6, 6.4, 6.6);
}

function buildResB(): BuildingProto {
  const b = new AtlasBuilder();
  // 4-story Society Apartment Block: central glowing stairwell, balconies front & rear, twin water tanks
  b.box(10.2, 10.6, 6.8, 'stucco', '#c9b79f', 0, 5.3, 0);
  b.box(3.1, 10.8, 7.3, 'stucco', '#d6c6af', 0, 5.4, 0);
  b.box(10.6, 0.45, 7.35, 'limestone', '#d8d0c2', 0, 10.8, 0);
  b.box(9.8, 0.28, 6.4, 'snow', '#e8f0f8', 0, 11.08, 0);

  // Twin rooftop cylindrical water tanks + HVAC
  for (const tx of [-2.9, -1.1]) {
    b.cyl(0.75, 0.75, 1.6, 10, 'smooth', '#b8c4d0', tx, 11.95, -1.2);
    b.cone(0.82, 0.38, 10, 'smooth', '#28313b', tx, 12.9, -1.2);
  }
  b.box(1.5, 0.9, 1.25, 'smooth', '#8e96a0', 2.6, 11.55, -1.0);

  // FRONT (+Z) & REAR (-Z) canopies + glowing stairwell + balconies on both sides!
  for (const dir of [1, -1]) {
    const ry = dir > 0 ? 0 : Math.PI;
    b.box(3.0, 0.22, 1.5, 'smooth', '#242c36', 0, 2.75, dir * 4.25);
    b.box(2.9, 0.14, 1.4, 'snow', '#e8f0f8', 0, 2.9, dir * 4.25);
    b.win(0, 1.35, dir * 3.68, 1.75, 2.2, ry, 'tall', undefined, false);
    for (const wy of [4.4, 6.9, 9.3]) b.win(0, wy, dir * 3.68, 1.45, 1.45, ry, 'tall');

    for (const bx of [-3.4, 3.4]) {
      for (const by of [3.7, 6.2, 8.7]) {
        b.win(bx, by + 0.7, dir * 3.44, 1.3, 1.35, ry, (bx * dir + by) % 2 > 0 ? 'lit' : 'dim');
        if (by < 8) {
          b.box(2.45, 0.18, 1.1, 'smooth', '#9aa2ab', bx, by, dir * 3.92);
          b.box(2.45, 0.72, 0.08, 'smooth', '#252c36', bx, by + 0.44, dir * 4.42);
        }
      }
    }
  }
  b.glows.push({ lx: 0, lz: 4.5, r: 4.2 });

  // SIDES (+X & -X): full 4-story window grid + downpipes
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wy of [1.8, 4.4, 6.9, 9.3]) {
      for (const wz of [-1.6, 1.6]) b.win(s * 5.14, wy, wz, 1.15, 1.35, ry, wy === 6.9 && wz < 0 ? 'dim' : 'lit');
    }
    for (const sz of [-3.42, 3.42]) b.downpipe(s * 5.12, sz, 10.6);
  }
  return b.buildNormalized(10.6, 10.8, 7.2);
}

function buildResC(): BuildingProto {
  const b = new AtlasBuilder();
  // 3-story Suburban Walk-Up Complex: steep gable + twin dormers + 3-tier open timber porches front & rear
  b.box(10.0, 8.0, 6.0, 'stucco', '#c9b79f', 0, 4.0, 0);
  b.gablePrism(10.0, 6.0, 2.7, 'stucco', '#c9b79f', 0, 8.0, 0);
  b.gableRoof(10.5, 6.5, 8.0, 0.72, 'slateRoof', '#44505e', 0, 0, true, 0.3, 0.6, 0.5);
  b.chimney(-4.3, 9.1, -0.8, 1.7, 'brickRed', '#9e5848');
  b.chimney(4.3, 9.1, -0.8, 1.7, 'brickRed', '#9e5848');

  // Front & Rear Roof Dormers
  for (const dir of [1, -1]) {
    const ry = dir > 0 ? 0 : Math.PI;
    for (const dx of [-2.4, 2.4]) {
      b.box(1.65, 1.3, 1.65, 'vWood', '#4f3a2c', dx, 9.2, dir * 1.7);
      b.box(1.9, 0.22, 1.9, 'snow', '#e8f0f8', dx, 9.9, dir * 1.7);
      b.win(dx, 9.2, dir * 2.56, 0.82, 0.74, ry, dir > 0 ? 'lit' : 'dim');
    }
    // 3-tier timber side balconies/porches front & rear (compact depth!)
    for (const px of [-3.15, 3.15]) {
      for (const py of [0.22, 2.85, 5.45]) {
        b.box(2.9, 0.16, 1.25, 'vWood', '#6b4d34', px, py, dir * 3.6);
        b.box(2.9, 0.68, 0.08, 'vWood', '#8d6847', px, py + 0.42, dir * 4.2);
        b.win(px, py + 1.25, dir * 3.04, 1.35, 1.4, ry, py === 5.45 && px * dir < 0 ? 'dim' : 'lit');
      }
      for (const cx of [px - 1.3, px + 1.3]) b.box(0.18, 8.0, 0.18, 'vWood', '#5d422d', cx, 4.0, dir * 4.18);
    }
  }
  // Central entries front & rear
  b.porch(0, 3.65, 2.7, 1.3, 2.25, 0, '#967252', true);
  b.door(0, 1.35, 3.04, 1.1, 2.0, 0, '#5a3a24');
  b.door(0, 1.35, -3.04, 1.1, 2.0, Math.PI, '#543622');
  b.box(2.3, 0.24, 1.0, 'vWood', '#7a593d', 0, 0.12, -3.55);
  for (const wy of [4.3, 6.75]) {
    b.win(0, wy, 3.04, 1.3, 1.25, 0, wy < 5 ? 'lit' : 'dim');
    b.win(0, wy, -3.04, 1.3, 1.25, Math.PI, wy > 5 ? 'lit' : 'dim');
  }

  // SIDES (+X & -X)
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const wy of [1.7, 4.3, 6.75]) {
      b.win(s * 5.04, wy, -1.2, 1.1, 1.25, ry, 'lit', '#2e5842');
      b.win(s * 5.04, wy, 1.2, 1.1, 1.25, ry, wy === 4.3 ? 'dim' : 'lit', '#2e5842');
    }
  }
  return b.buildNormalized(10.2, 8.2, 6.4);
}

// =============================================================================
// 6. INDUSTRIAL HUB (5A Storage, 5B Intermodal Freight, 5C Inland Transfer)
// =============================================================================

function buildIndA(): BuildingProto {
  const b = new AtlasBuilder();
  // Small Storage Warehouse: corrugated slate steel + amber roll bay + bollards + rear bay door
  b.box(10.4, 0.3, 8.0, 'smooth', '#7e868e', 0, 0.15, 0);
  b.box(9.6, 4.8, 7.0, 'corrugated', '#5a6875', 0, 2.7, 0);
  b.gablePrism(9.6, 7.0, 2.0, 'corrugated', '#5a6875', 0, 5.1, 0);
  b.gableRoof(10.0, 7.4, 5.1, 0.48, 'corrugated', '#45505c', 0, 0, true, 0.22, 0.5, 0.45);
  // Roof turbine vents
  for (const vx of [-2.2, 2.2]) b.cyl(0.42, 0.34, 0.55, 7, 'smooth', '#c5d0dc', vx, 6.65, 0);

  // FRONT (+Z): amber roll-up bay, awning, bollards, personnel door, drums
  b.box(3.8, 3.1, 0.2, 'rollDoor', '#d98c24', -1.5, 1.85, 3.55);
  b.box(4.4, 0.16, 1.45, 'smooth', '#242c36', -1.5, 3.6, 4.15, 0.2, 0, 0);
  for (const bx of [-3.6, 0.6]) b.cyl(0.14, 0.16, 1.0, 6, 'smooth', '#d98c24', bx, 0.8, 4.25);
  b.door(2.9, 1.35, 3.55, 1.05, 2.1, 0, '#2c3540');
  b.drum(-4.5, 0.3, 3.4, '#a12b26');
  b.drum(-4.0, 0.3, 3.8, '#295c68');
  b.glows.push({ lx: -1.5, lz: 4.5, r: 4.2 });

  // REAR (-Z): secondary roll-up bay + hazard curb + clerestory windows + propane cylinder
  b.box(3.2, 2.7, 0.2, 'rollDoor', '#a0abb8', 1.8, 1.65, -3.55);
  b.box(3.8, 0.22, 0.4, 'hazard', '#ffffff', 1.8, 0.4, -3.62);
  b.win(-2.2, 3.85, -3.55, 2.1, 0.9, Math.PI, 'lit', undefined, false);
  b.win(1.8, 3.85, -3.55, 2.1, 0.9, Math.PI, 'dim', undefined, false);
  b.cyl(0.45, 0.45, 1.8, 8, 'smooth', '#e5e9ed', -3.6, 0.9, -3.9, 0, 0, Math.PI / 2);

  // SIDES (+X & -X): clerestory windows + exterior conduit pipes
  for (const s of [-1, 1]) {
    const ry = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    b.win(s * 4.84, 3.85, -1.6, 2.0, 0.85, ry, 'lit', undefined, false);
    b.win(s * 4.84, 3.85, 1.6, 2.0, 0.85, ry, s > 0 ? 'lit' : 'dim', undefined, false);
    b.downpipe(s * 4.85, -3.3, 5.1);
  }
  return b.buildNormalized(10.6, 5.2, 8.0);
}

function buildIndB(): BuildingProto {
  const b = new AtlasBuilder();
  // Intermodal Freight Depot: raised dock + dual bay doors + brick dispatch wing + containers (inside footprint)
  b.box(14.8, 0.3, 9.6, 'smooth', '#7e868e', 0, 0.15, 0);
  // Main warehouse shifted slightly left
  b.box(9.0, 5.2, 6.4, 'corrugated', '#5a6875', -0.7, 2.9, -0.8);
  b.gablePrism(9.0, 6.4, 1.7, 'corrugated', '#5a6875', -0.7, 5.5, -0.8);
  b.gableRoof(9.4, 6.8, 5.5, 0.44, 'corrugated', '#45505c', -0.7, -0.8, true, 0.2, 0.45, 0.45);
  // Raised loading dock + hazard curb front
  b.box(9.4, 1.0, 2.4, 'smooth', '#8c949c', -0.7, 0.8, 3.2);
  b.box(9.5, 0.22, 0.16, 'hazard', '#ffffff', -0.7, 1.2, 4.44);
  for (const dx of [-3.0, 1.5]) b.box(3.0, 2.8, 0.2, 'rollDoor', '#d98c24', dx, 2.7, 2.44);
  b.box(8.4, 0.16, 1.8, 'smooth', '#242c36', -0.7, 4.35, 3.1, 0.18, 0, 0);
  b.glows.push({ lx: -0.7, lz: 4.9, r: 5.0 });

  // Attached 2-story brick dispatch office right wing
  b.box(4.2, 5.8, 5.8, 'brickCivic', '#b56d5c', 5.2, 3.2, -0.5);
  b.box(4.4, 0.26, 6.0, 'snow', '#e8f0f8', 5.2, 6.22, -0.5);
  b.radioMast(5.5, 6.3, -1.6, 3.6, 'beaconRed');
  b.win(5.2, 4.6, 2.44, 2.9, 1.25, 0, 'lit');
  b.win(5.2, 4.6, -3.44, 2.4, 1.2, Math.PI, 'lit');
  b.win(7.34, 4.6, -0.5, 2.0, 1.2, Math.PI / 2, 'lit');
  b.win(7.34, 1.9, -0.5, 1.6, 1.1, Math.PI / 2, 'dim');

  // Stacked red & teal containers left wing
  b.box(2.2, 2.3, 4.8, 'corrugated', '#295c68', -6.3, 1.45, -0.5);
  b.box(2.2, 2.3, 4.8, 'corrugated', '#8c3c2e', -6.3, 3.75, -0.5);

  // REAR (-Z): clerestory windows + service door + transformer cage
  b.door(-2.2, 1.35, -4.04, 1.25, 2.15, Math.PI, '#2c3540');
  b.win(1.2, 4.2, -4.04, 2.4, 0.9, Math.PI, 'lit', undefined, false);
  b.win(-2.2, 4.2, -4.04, 2.2, 0.9, Math.PI, 'lit', undefined, false);
  b.generator(1.9, 0.3, -4.3, Math.PI, 0.9);
  return b.buildNormalized(15.0, 6.0, 9.6);
}

function buildIndC(): BuildingProto {
  const b = new AtlasBuilder();
  // Inland Transfer Shed (adapted without fake water strip!): raised timber transfer deck + open cargo canopy
  b.box(13.6, 0.85, 8.6, 'vWood', '#5d4635', 0, 0.425, 0);
  b.box(13.8, 0.16, 0.18, 'hazard', '#ffffff', 0, 0.8, 4.35);

  // Main maintenance / transfer shed left
  b.box(7.4, 4.6, 6.0, 'corrugated', '#5a6875', -2.7, 3.15, -0.9);
  b.gablePrism(7.4, 6.0, 1.8, 'corrugated', '#5a6875', -2.7, 5.45, -0.9);
  b.gableRoof(7.8, 6.4, 5.45, 0.46, 'corrugated', '#45505c', -2.7, -0.9, true, 0.24, 0.5, 0.45);
  // Warm open bay recess front
  b.box(3.6, 2.9, 0.22, 'winTall', '#f5a846', -2.7, 2.35, 2.14);
  b.box(4.2, 0.16, 1.4, 'smooth', '#242c36', -2.7, 3.9, 2.7, 0.2, 0, 0);
  b.tires(0.0, 0.85, 2.5, 3);
  b.drum(-5.7, 0.85, 2.4, '#a12b26');
  b.radioMast(-1.9, 6.4, -1.6, 2.6, 'beaconAmber');
  b.chimney(-4.6, 6.1, -0.8, 1.5, 'smooth', '#2a323c');
  b.glows.push({ lx: -2.7, lz: 3.4, r: 4.5 });

  // Open timber cargo canopy right covering container & tarp crate
  b.box(3.2, 0.18, 5.8, 'snow', '#e8f0f8', 2.6, 4.7, -0.6, 0, 0, 0.34);
  b.box(3.2, 0.18, 5.8, 'snow', '#dce7f2', 5.2, 4.7, -0.6, 0, 0, -0.34);
  for (const px of [1.2, 6.4]) for (const pz of [-3.2, 2.0]) b.box(0.24, 3.55, 0.24, 'vWood', '#523c2a', px, 2.62, pz);
  b.box(2.2, 2.2, 4.6, 'corrugated', '#295c68', 5.0, 1.95, -0.7);
  b.box(2.0, 1.4, 2.2, 'stucco', '#a09072', 2.4, 1.55, -0.7);

  // REAR (-Z) & SIDES (+X & -X)
  b.win(-2.7, 3.9, -3.94, 2.8, 0.9, Math.PI, 'lit', undefined, false);
  b.door(-4.8, 1.9, -3.94, 1.15, 2.1, Math.PI, '#2c3540');
  b.drum(-1.4, 0.85, -4.05, '#295c68');
  b.win(-6.44, 3.85, -0.9, 2.2, 0.85, -Math.PI / 2, 'lit', undefined, false);
  b.box(2.6, 0.32, 1.5, 'smooth', '#7e868e', -2.7, 0.45, -4.9, 0.25, 0, 0); // rear loading ramp

  return b.buildNormalized(14.0, 5.6, 8.8);
}

// =============================================================================
// 7. PROTOYPE REGISTRY (18 VARIANTS)
// =============================================================================

export const BUILDING_VARIANT_MAP: Record<BuildingArchetype, [BuildingProto, BuildingProto, BuildingProto]> = {
  woodsman: [buildWoodsmanA(), buildWoodsmanB(), buildWoodsmanC()],
  alpine: [buildAlpineA(), buildAlpineB(), buildAlpineC()],
  shop: [buildShopA(), buildShopB(), buildShopC()],
  civic: [buildCivicA(), buildCivicB(), buildCivicC()],
  residential: [buildResA(), buildResB(), buildResC()],
  industrial: [buildIndA(), buildIndB(), buildIndC()],
};

// =============================================================================
// 8. WORLD-BAKED PRIVATE YARDS & BOUNDARIES (1 DRAW CALL TOTAL!)
//    Residential Societies: picket fences, garden beds, mini pines, benches, mailboxes
//    Civic Square: low limestone curbs, iron rails/bollards, hedge planters, benches, lanterns
// =============================================================================

export function buildTownYardGeometry(buildings: BuildingInstance[]): THREE.BufferGeometry {
  const b = new AtlasBuilder();

  const pushPicketRun = (
    cx: number,
    cz: number,
    lx0: number,
    lz0: number,
    lx1: number,
    lz1: number,
    rotY: number,
    ownerIdx: number
  ) => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [cx + lx * c + lz * s, cz - lx * s + lz * c];

    const [wx0, wz0] = toWorld(lx0, lz0);
    const [wx1, wz1] = toWorld(lx1, lz1);
    const len = Math.hypot(wx1 - wx0, wz1 - wz0);
    const steps = Math.max(2, Math.round(len / 1.65));
    const segAngle = Math.atan2(wx1 - wx0, wz1 - wz0);

    // Sample midpoint for clearance check so fences NEVER touch roads or neighbor houses
    const [mx, mz] = toWorld((lx0 + lx1) * 0.5, (lz0 + lz1) * 0.5);
    if (!isSpotClearForYard(mx, mz, ownerIdx, buildings, 1.05)) return;
    if (!isSpotClearForYard(wx0, wz0, ownerIdx, buildings, 0.9) || !isSpotClearForYard(wx1, wz1, ownerIdx, buildings, 0.9)) {
      return;
    }

    const my = getTerrainHeight(mx, mz);
    // Horizontal cream rails + crisp low plinth strip (reads cleanly without moiré aliasing!)
    b.box(0.08, 0.14, len, 'vWood', '#cbbda8', mx, my + 0.34, mz, 0, segAngle, 0);
    b.box(0.08, 0.14, len, 'vWood', '#e2d7c5', mx, my + 0.78, mz, 0, segAngle, 0);
    b.box(0.1, 0.08, len, 'snow', '#e8f0f8', mx, my + 0.89, mz, 0, segAngle, 0);

    // Spaced vertical pickets & capped corner posts snapped to terrain height
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const [px, pz] = toWorld(lx0 + (lx1 - lx0) * t, lz0 + (lz1 - lz0) * t);
      const py = getTerrainHeight(px, pz);
      const isPost = i === 0 || i === steps;
      b.box(
        isPost ? 0.18 : 0.14,
        isPost ? 1.12 : 0.92,
        isPost ? 0.18 : 0.1,
        'vWood',
        isPost ? '#e2d7c5' : '#ede4d5',
        px,
        py + (isPost ? 0.56 : 0.46),
        pz,
        0,
        segAngle,
        0
      );
      if (isPost) b.box(0.22, 0.07, 0.22, 'snow', '#e8f0f8', px, py + 1.15, pz, 0, segAngle, 0);
    }
  };

  const pushCivicCurbRun = (
    cx: number,
    cz: number,
    lx0: number,
    lz0: number,
    lx1: number,
    lz1: number,
    rotY: number,
    ownerIdx: number
  ) => {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [cx + lx * c + lz * s, cz - lx * s + lz * c];

    const [wx0, wz0] = toWorld(lx0, lz0);
    const [wx1, wz1] = toWorld(lx1, lz1);
    const [mx, mz] = toWorld((lx0 + lx1) * 0.5, (lz0 + lz1) * 0.5);
    if (
      !isSpotClearForYard(mx, mz, ownerIdx, buildings, 1.0) ||
      !isSpotClearForYard(wx0, wz0, ownerIdx, buildings, 0.9) ||
      !isSpotClearForYard(wx1, wz1, ownerIdx, buildings, 0.9)
    ) {
      return;
    }

    const len = Math.hypot(wx1 - wx0, wz1 - wz0);
    const segAngle = Math.atan2(wx1 - wx0, wz1 - wz0);
    const my = getTerrainHeight(mx, mz);

    // Low limestone curb + iron top rail
    b.box(0.42, 0.5, len, 'limestone', '#cfc8bc', mx, my + 0.25, mz, 0, segAngle, 0);
    b.box(0.44, 0.09, len, 'snow', '#e6eef6', mx, my + 0.54, mz, 0, segAngle, 0);
    b.box(0.08, 0.08, len, 'smooth', '#222831', mx, my + 0.98, mz, 0, segAngle, 0);

    // Bollard posts at ends
    for (const [px, pz] of [[wx0, wz0], [wx1, wz1]]) {
      const py = getTerrainHeight(px, pz);
      b.box(0.32, 1.1, 0.32, 'limestone', '#dcd5c8', px, py + 0.55, pz, 0, segAngle, 0);
      b.box(0.24, 0.2, 0.24, 'beaconAmber', '#ffe49a', px, py + 1.2, pz, 0, segAngle, 0);
    }
  };

  for (let i = 0; i < buildings.length; i++) {
    const bd = buildings[i];
    if (bd.archetype !== 'residential' && bd.archetype !== 'civic') continue;

    const c = Math.cos(bd.rotY);
    const s = Math.sin(bd.rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [bd.x + lx * c + lz * s, bd.z - lx * s + lz * c];

    const ySide = bd.w * 0.5 + 1.55;
    const yFront = bd.d * 0.5 + 2.35;
    const yBack = -(bd.d * 0.5 + 1.95);
    const gateHalf = 1.65;

    if (bd.archetype === 'residential') {
      // Picket fence boundary hugging yard (front opening for walkway!)
      pushPicketRun(bd.x, bd.z, -ySide, yFront, -gateHalf, yFront, bd.rotY, i);
      pushPicketRun(bd.x, bd.z, gateHalf, yFront, ySide, yFront, bd.rotY, i);
      pushPicketRun(bd.x, bd.z, -ySide, yBack, -ySide, yFront, bd.rotY, i);
      pushPicketRun(bd.x, bd.z, ySide, yBack, ySide, yFront, bd.rotY, i);
      pushPicketRun(bd.x, bd.z, -ySide, yBack, ySide, yBack, bd.rotY, i);

      // Stone stepping footpath slabs in front opening
      for (const lz of [bd.d * 0.5 + 0.75, bd.d * 0.5 + 1.75]) {
        const [px, pz] = toWorld(0, lz);
        if (isSpotClearForYard(px, pz, i, buildings, 0.8)) {
          b.box(1.5, 0.14, 0.72, 'stone', '#babfc4', px, getTerrainHeight(px, pz) + 0.07, pz, 0, bd.rotY, 0);
        }
      }
      // Corner garden beds + mini evergreen pine + shrubs + mailbox
      const gardenX = bd.w * 0.5 - 1.3;
      for (const side of [-1, 1]) {
        const [gx, gz] = toWorld(side * gardenX, yFront - 0.85);
        if (isSpotClearForYard(gx, gz, i, buildings, 1.1)) {
          const gy = getTerrainHeight(gx, gz);
          b.hedge(gx, gy, gz, 1.6, 0.62, 0.78, bd.rotY);
          if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
            const [tx, tz] = toWorld(side * (ySide - 0.65), yFront - 0.7);
            if (isSpotClearForYard(tx, tz, i, buildings, 1.2)) {
              b.pine(tx, getTerrainHeight(tx, tz), tz, 0.62 + (i % 3) * 0.12);
            }
          }
        }
      }
      // Front mailbox + occasional backyard bench
      const [mx, mz] = toWorld(gateHalf + 0.45, yFront - 0.25);
      if (isSpotClearForYard(mx, mz, i, buildings, 1.0)) {
        b.mailbox(mx, getTerrainHeight(mx, mz), mz, bd.rotY, i % 2 === 0 ? '#1d4ed8' : '#b91c1c');
      }
      if (i % 2 === 0) {
        const [bx, bz] = toWorld(0, yBack + 0.75);
        if (isSpotClearForYard(bx, bz, i, buildings, 1.1)) {
          b.bench(bx, getTerrainHeight(bx, bz), bz, bd.rotY);
        }
      }
    } else {
      // CIVIC SQUARE: low limestone curb walls + bollards + hedge planters + courtyard mini-pines + benches
      const cGate = 2.4;
      pushCivicCurbRun(bd.x, bd.z, -ySide, yFront, -cGate, yFront, bd.rotY, i);
      pushCivicCurbRun(bd.x, bd.z, cGate, yFront, ySide, yFront, bd.rotY, i);
      pushCivicCurbRun(bd.x, bd.z, -ySide, yBack * 0.9, -ySide, yFront, bd.rotY, i);
      pushCivicCurbRun(bd.x, bd.z, ySide, yBack * 0.9, ySide, yFront, bd.rotY, i);

      // Symmetrical front hedge planters & benches
      for (const side of [-1, 1]) {
        const [hx, hz] = toWorld(side * (cGate + 1.45), yFront - 0.95);
        if (isSpotClearForYard(hx, hz, i, buildings, 1.1)) {
          const hy = getTerrainHeight(hx, hz);
          b.box(2.2, 0.38, 1.05, 'limestone', '#cfc8bc', hx, hy + 0.19, hz, 0, bd.rotY, 0);
          b.hedge(hx, hy + 0.38, hz, 1.9, 0.52, 0.8, bd.rotY);
        }
        if ((i + (side > 0 ? 1 : 0)) % 3 === 0) {
          const [tx, tz] = toWorld(side * (ySide - 0.6), yFront - 1.1);
          if (isSpotClearForYard(tx, tz, i, buildings, 1.3)) {
            b.pine(tx, getTerrainHeight(tx, tz), tz, 0.72);
          }
        }
      }
      if (i % 2 === 0) {
        const [bx, bz] = toWorld(-(cGate + 1.1), bd.d * 0.5 + 1.1);
        if (isSpotClearForYard(bx, bz, i, buildings, 1.1)) {
          b.bench(bx, getTerrainHeight(bx, bz), bz, bd.rotY);
        }
      }
    }
  }

  return b.buildRaw();
}

// =============================================================================
// 9. UPGRADED C1 CLOCK TOWER PLAZA COURTYARD (1 MERGED ATLAS MESH!)
// =============================================================================

export function buildClockTowerPlaza(): { geometry: THREE.BufferGeometry; glowOffsets: Array<{ x: number; z: number; r: number }> } {
  const b = new AtlasBuilder();
  const r = ROUNDABOUT_C1.islandRadius; // 18
  const baseY = 0.98;

  // Sculpted cobble circular island pad + snow rim
  b.cyl(r, r + 0.6, 1.4, 28, 'stone', '#c4beb2', 0, 0.28, 0);
  b.cyl(r - 0.8, r - 0.8, 0.08, 28, 'limestone', '#ded7ca', 0, baseY + 0.01, 0);

  // 4 cardinal stone walkways leading to tower plinth
  b.box(4.2, 0.14, r * 1.92, 'limestone', '#d2cbc0', 0, baseY + 0.04, 0);
  b.box(r * 1.92, 0.14, 4.2, 'limestone', '#d2cbc0', 0, baseY + 0.04, 0);

  // Perimeter low limestone balustrade & iron railing segments (leaving 4 cardinal walkways open!)
  const glowOffsets: Array<{ x: number; z: number; r: number }> = [];
  const wallR = r - 1.35;
  for (let q = 0; q < 4; q++) {
    const startA = q * (Math.PI / 2) + 0.28;
    const endA = (q + 1) * (Math.PI / 2) - 0.28;
    const segs = 3;
    for (let k = 0; k < segs; k++) {
      const a0 = startA + ((endA - startA) * k) / segs;
      const a1 = startA + ((endA - startA) * (k + 1)) / segs;
      const x0 = Math.cos(a0) * wallR;
      const z0 = Math.sin(a0) * wallR;
      const x1 = Math.cos(a1) * wallR;
      const z1 = Math.sin(a1) * wallR;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const midA = (a0 + a1) * 0.5;
      const ry = Math.atan2(x1 - x0, z1 - z0);
      b.box(0.55, 0.72, len, 'limestone', '#cfc8bc', Math.cos(midA) * wallR, baseY + 0.36, Math.sin(midA) * wallR, 0, ry, 0);
      b.box(0.58, 0.12, len, 'snow', '#e8f0f8', Math.cos(midA) * wallR, baseY + 0.76, Math.sin(midA) * wallR, 0, ry, 0);
      b.box(0.1, 0.1, len, 'smooth', '#232a32', Math.cos(midA) * wallR, baseY + 1.25, Math.sin(midA) * wallR, 0, ry, 0);
    }
    // Corner gate piers + warm lantern globes flanking each cardinal opening
    for (const pa of [startA, endA]) {
      const px = Math.cos(pa) * wallR;
      const pz = Math.sin(pa) * wallR;
      b.box(0.9, 1.55, 0.9, 'limestone', '#e2dcd0', px, baseY + 0.775, pz);
      b.box(0.52, 0.55, 0.52, 'beaconAmber', '#ffe49a', px, baseY + 1.82, pz);
    }
    // 4 Symmetrical corner garden beds + clipped hedges + pines + benches facing tower!
    const diagA = q * (Math.PI / 2) + Math.PI / 4;
    const gx = Math.cos(diagA) * 10.6;
    const gz = Math.sin(diagA) * 10.6;
    b.box(4.6, 0.45, 4.6, 'limestone', '#cfc8bc', gx, baseY + 0.225, gz, 0, -diagA, 0);
    b.box(4.2, 0.16, 4.2, 'snow', '#e8f0f8', gx, baseY + 0.5, gz, 0, -diagA, 0);
    b.pine(gx, baseY + 0.48, gz, 1.15);
    b.hedge(gx + Math.cos(diagA + 0.55) * 1.4, baseY + 0.48, gz + Math.sin(diagA + 0.55) * 1.4, 1.6, 0.65, 0.85, -diagA);

    const benchR = 7.4;
    const bx = Math.cos(diagA) * benchR;
    const bz = Math.sin(diagA) * benchR;
    b.bench(bx, baseY + 0.06, bz, Math.atan2(-bx, -bz));

    // Inner plaza lamp bollard glow spots
    const lx = Math.cos(diagA) * 13.0;
    const lz = Math.sin(diagA) * 13.0;
    b.cyl(0.14, 0.2, 3.4, 6, 'smooth', '#2a323c', lx, baseY + 1.7, lz);
    b.box(0.65, 0.68, 0.65, 'beaconAmber', '#ffe49a', lx, baseY + 3.7, lz);
    glowOffsets.push({ x: lx, z: lz, r: 6.2 });
  }

  // Grand Clock Tower Stone Base + Mid Shaft + Cornice + 4 Clock Faces + Oxidized Spire + Finial
  b.box(8.8, 1.0, 8.8, 'limestone', '#d8d0c2', 0, baseY + 0.5, 0);
  b.box(8.2, 4.2, 8.2, 'stone', '#c4beb2', 0, baseY + 3.1, 0);
  b.box(8.7, 0.55, 8.7, 'limestone', '#e2dcd0', 0, baseY + 5.4, 0);
  b.box(6.6, 16.2, 6.6, 'limestone', '#cfc8bc', 0, baseY + 13.6, 0);
  b.box(7.0, 0.48, 7.0, 'brickCivic', '#b56d5c', 0, baseY + 12.2, 0);
  b.box(7.6, 0.85, 7.6, 'limestone', '#e2dcd0', 0, baseY + 21.8, 0);
  b.box(7.4, 0.28, 7.4, 'snow', '#e8f0f8', 0, baseY + 22.35, 0);
  // Warm arched tower doors & vertical slit windows on all 4 faces
  for (let i = 0; i < 4; i++) {
    const ry = i * (Math.PI / 2);
    const sx = Math.sin(ry);
    const sz = Math.cos(ry);
    b.door(sx * 4.14, baseY + 2.1, sz * 4.14, 1.85, 2.75, ry, '#543622');
    b.win(sx * 3.34, baseY + 8.9, sz * 3.34, 1.35, 2.2, ry, 'tall');
    b.win(sx * 3.34, baseY + 14.0, sz * 3.34, 1.25, 1.9, ry, 'lit');
    b.box(4.5, 4.5, 0.16, 'clockFace', '#ffffff', sx * 3.38, baseY + 18.2, sz * 3.38, 0, ry, 0);
  }
  // Steep teal-copper spire + glowing amber lantern finial
  b.cone(5.5, 9.2, 4, 'slateRoof', '#3b96a8', 0, baseY + 27.0, 0, 0, Math.PI / 4, 0);
  b.cyl(0.45, 0.55, 1.0, 8, 'beaconAmber', '#ffe49a', 0, baseY + 32.0, 0);

  return { geometry: b.buildRaw(), glowOffsets };
}
