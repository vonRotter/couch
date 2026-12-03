import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from '../../core/palette.js';
import { calmOn } from '../../core/assist.js';

// The dive's world (the underwater round, tests/underwater/LOG.md): what the sea looks like, not how the dive plays
// (dive.js keeps the rules). A 2.5D side view: the camera looks along -z at the lane where the diver swims (z = 0).
//   - the water itself: a backdrop around the camera whose colour follows the view (brighter looking up, darker
//     looking down) and the depth (bright turquoise shallows, a blue reef, a dark deep); the fog is the same colour
//   - the surface seen from below: a wavy, moving sheet with light rippling on it that fades softly into the
//     distance; the dive boat's hull from below, with its ladder
//   - light: soft shafts from the surface (a gradient, fading with depth, slowly swaying) and caustics on the sand
//     in the shallows (the floor's own shader)
//   - the sea floor: a height field (the lane follows floorY exactly; behind it the ground rises into a back layer,
//     in front it falls away), sand with ripples and patches, rock where it is steep; rocks, corals, sponges,
//     anemones and sea grass in front of, on and behind the lane; a far silhouette layer of reef ridges
//   - plants: kelp (the picking kind) and sea grass, smooth curved ribbons that sway (a vertex shader)
//   - both ends of the dive are solid: the island's rock foundation rising from the floor to the surface on the west,
//     and on the east the glow cave's back wall under its rock roof (the roof's underside is a ceiling: dive.js)
// Simple graphics (core/gfx.js) draw a cheaper sea: a plain floor and a plain surface (their own shaders, with no
// caustics or rippling light compiled in), no drifting specks, fewer shafts, no back band of props and every other
// prop of the middle and front bands, no farthest ridges (tests/underwater/LOG.md, the cost). Reduce flashing: the caustics stand still and the shafts never breathe.

export const SURFACE_Y = 0;
/** How far the bean reaches from its centre when it lies flat (head or flippers): the walls' faces stand that far out. */
export const REACH = 0.62;

// ---------- small helpers ----------

/** A seeded noise in 1D (smooth, -1..1). */
function n1(x, s = 0) { return Math.sin(x * 1.31 + s) * 0.5 + Math.sin(x * 2.73 + s * 1.7) * 0.3 + Math.sin(x * 5.1 + s * 2.3) * 0.2; }
/** A smooth 2D noise (-1..1), cheap and good enough for rock faces. */
function n2(x, y, s = 0) { return (n1(x + y * 0.7, s) + n1(y - x * 0.4, s + 3.1)) * 0.5; }

const GLSL_NOISE = `
float uwHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float uwNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); vec2 u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( uwHash( i ), uwHash( i + vec2( 1.0, 0.0 ) ), u.x ), mix( uwHash( i + vec2( 0.0, 1.0 ) ), uwHash( i + vec2( 1.0, 1.0 ) ), u.x ), u.y ); }
// caustics: bright wavy lines (a well-known sine-warp pattern), tiles every 1 in uv
float uwCaustic( vec2 uv, float time ) {
  vec2 p = mod( uv * 6.28318, 6.28318 ) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for ( int n = 0; n < 4; n++ ) {
    float t = time * ( 1.0 - ( 3.5 / float( n + 1 ) ) );
    i = p + vec2( cos( t - i.x ) + sin( t + i.y ), sin( t - i.y ) + cos( t + i.x ) );
    c += 1.0 / length( vec2( p.x / ( sin( i.x + t ) / inten ), p.y / ( cos( i.y + t ) / inten ) ) );
  }
  c /= 4.0; c = 1.17 - pow( c, 1.4 );
  return clamp( pow( abs( c ), 8.0 ), 0.0, 1.5 );
}`;

// the water's colour in a view direction (the backdrop, the surface's far fade and the fog share it)
const GLSL_WATER = `
uniform vec3 uWater; uniform vec3 uUp; uniform vec3 uDown; uniform float uUpK;
vec3 uwWater( vec3 dir ) {
  vec3 c = mix( uWater, uUp, smoothstep( -0.05, 0.55, dir.y ) * uUpK );
  return mix( c, uDown, smoothstep( 0.0, -0.7, dir.y ) * 0.55 );
}`;

/** A material of our own from the toon look (the palette's materials are shared: never patch those). */
function ownToon(color = 0xffffff, opts = {}) {
  const m = toon(color).clone();
  m.userData = {};
  Object.assign(m, opts);
  return m;
}

// ---------- geometry building: many parts merged into a few meshes (vertex colours, a sway weight) ----------

class Parts {
  constructor() { this.list = []; }
  /**
   * geo: a geometry in its own space; col: a colour, or (pos, normal) => THREE.Color; m: a Matrix4; sway: 0, a
   * number (times the height above the part's foot, per metre), or (localPos) => weight.
   */
  add(geo, col, m, sway = 0, faceted = false) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    if (faceted || !g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal;
    const cols = new Float32Array(P.count * 3), sw = new Float32Array(P.count);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
      c.set(typeof col === 'function' ? col(p, n) : col);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      sw[i] = typeof sway === 'function' ? sway(p) : sway ? Math.max(0, p.y) * sway : 0;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('aSway', new THREE.BufferAttribute(sw, 1));
    g.applyMatrix4(m);
    this.list.push(g);
    return this;
  }
  /** Merge into meshes, one per `chunk` metres of x (so the far ones are culled). */
  build(mat, chunk = 24) {
    const by = new Map();
    for (const g of this.list) {
      g.computeBoundingBox();
      const k = Math.floor((g.boundingBox.min.x + g.boundingBox.max.x) / 2 / chunk);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(g);
    }
    const out = [];
    for (const gs of by.values()) {
      const merged = mergeGeometries(gs, false);
      for (const g of gs) g.dispose();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.receiveShadow = true;
      out.push(mesh);
    }
    this.list = [];
    return out;
  }
}

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3();
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => M4.clone().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S3.set(sx, sy, sz));
const C = (hex) => new THREE.Color(hex);
const lerpC = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(k, 0, 1));

/** A lumpy rock (faceted): an icosahedron pushed about. */
function rockGeo(r, rand, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const P = g.attributes.position, v = new THREE.Vector3();
  const s = rand() * 10;
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const k = 1 + n2(v.x * 1.7 / r, v.z * 1.7 / r + v.y, s) * 0.22;
    v.multiplyScalar(k);
    if (v.y < -r * 0.35) v.y = -r * 0.35 - (v.y + r * 0.35) * 0.2; // a flat-ish underside that sits on the floor
    P.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** A ribbon (a blade of kelp or grass) in the xy plane, base at the origin, swaying more toward its tip. */
function ribbonGeo(h, w, bend, seg = 8, taper = 0.15) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const s = i / seg;
    const x = Math.sin(s * Math.PI * 0.9) * bend * s;
    const half = w * 0.5 * (taper + (1 - taper) * Math.sin(Math.PI * Math.min(1, 0.12 + s * 0.95)));
    pos.push(x - half, s * h, 0, x + half, s * h, 0);
    if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The sway weight of a ribbon or a plant: nothing at its foot, most at its top (height h). */
const tipSway = (h, k = 1) => (p) => Math.pow(THREE.MathUtils.clamp(p.y / h, 0, 1), 1.4) * k;

// ---------- the sea ----------

export class DiveSea {
  /**
   * host: the dive scene. opts: { xMin, xMax, caveX, floorY, rand } (dive.js). Builds everything into host.scene.
   */
  constructor(host, { xMin, xMax, caveX, floorY, rand }) {
    this.host = host;
    this.xMin = xMin; this.xMax = xMax; this.caveX = caveX; this.floorY = floorY;
    this.rand = rand || host.rand;
    this.t = 0;
    this.causT = 0;
    // shared uniforms (every shader of the sea reads these)
    this.U = {
      uTime: { value: 0 }, uCausT: { value: 0 }, uCaus: { value: 1 }, uSwayAmp: { value: 0.16 }, uDark: { value: 0 },
      uWater: { value: C(0x3cc8e0) }, uUp: { value: C(0xd8fbff) }, uDown: { value: C(0x0b3270) }, uUpK: { value: 1 },
      uRipple: { value: 1 }, uCaveX: { value: caveX }, uShaft: { value: 1 },
    };
    const sc = host.scene;
    this.group = new THREE.Group();
    sc.add(this.group);
    this.buildBackdrop();
    this.buildFloor();
    this.buildSurface();
    this.buildBoat();
    this.buildShafts();
    this.buildProps();
    this.buildFar();
    this.buildWalls();
    this.buildKelp();
    this.buildSnow();
  }

  /** The cave's roof underside at x (the lane): the diver's ceiling inside the glow cave. */
  roofY(x) {
    return -3.0 + Math.sin(x * 0.9) * 0.35 + Math.sin(x * 2.1 + 1) * 0.2;
  }

  /** The ground's height at (x, z): the lane is floorY exactly; behind it rises, in front it falls away. */
  groundY(x, z) {
    const fy = this.floorY(x);
    if (z > 0.8) {
      // in front of the lane the ground falls away to the lowest floor nearby (a slope or the trench's walls never
      // rise between the camera and the diver)
      let low = fy;
      for (let k = -4; k <= 4; k++) low = Math.min(low, this.floorY(x + k * 1.6));
      const w = THREE.MathUtils.smoothstep(z, 0.8, 4.5);
      return fy + (low - 1.2 - fy) * w - Math.max(0, z - 2) * 0.25 + n2(x * 0.3, z * 0.3, 1) * 0.25 * w;
    }
    if (z >= -2) return fy;
    // behind the lane: blend to a smoother back profile that sits a little higher, then rise toward the far ridges
    let avg = 0;
    for (let k = -3; k <= 3; k++) avg += this.floorY(x + k * 2.2);
    avg /= 7;
    const w = THREE.MathUtils.smoothstep(-z, 2, 12);
    const back = avg + 1.2 + n2(x * 0.18, z * 0.2, 4) * 1.6 + n2(x * 0.6, z * 0.5, 7) * 0.4;
    const far = THREE.MathUtils.smoothstep(-z, 16, 34) * (5 + n1(x * 0.09, 2) * 3);
    return fy + (back - fy) * w + far;
  }

  // ---------- the water ----------

  buildBackdrop() {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.U, depthWrite: false, depthTest: false, side: THREE.BackSide, fog: false,
      vertexShader: 'varying vec3 vDir; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vDir = normalize( w.xyz - cameraPosition ); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${GLSL_WATER}
        varying vec3 vDir;
        void main() { gl_FragColor = vec4( uwWater( normalize( vDir ) ), 1.0 );
        #include <colorspace_fragment>
        }`,
    });
    this.backdrop = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), mat);
    this.backdrop.renderOrder = -100;
    this.backdrop.frustumCulled = false;
    this.host.scene.add(this.backdrop);
  }

  // ---------- the sea floor ----------

  buildFloor() {
    const x0 = this.xMin - 34, x1 = this.xMax + 34, z0 = -38, z1 = 10;
    // rows: fine near the lane, coarser far back
    const zs = [];
    for (let z = z0; z < -12; z += 2) zs.push(z);
    for (let z = -12; z < -3; z += 1) zs.push(z);
    for (let z = -3; z <= z1 + 0.01; z += 0.5) zs.push(z);
    const nx = Math.round((x1 - x0) / 0.5);
    const pos = new Float32Array((nx + 1) * zs.length * 3), idx = [];
    let k = 0;
    for (let j = 0; j < zs.length; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * 0.5, z = zs[j];
      pos[k++] = x; pos[k++] = this.groundY(x, z); pos[k++] = z;
    }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.floorMat = this.floorMaterial(false);
    this.floorMatSimple = this.floorMaterial(true);
    // in pieces of 24 m along x (the pieces share the vertices, so the normals stay smooth across a seam): the ones
    // out of view are not drawn
    this.floors = [];
    const per = Math.round(24 / 0.5), rows = zs.length - 1;
    for (let i0 = 0; i0 < nx; i0 += per) {
      const sub = [];
      for (let j = 0; j < rows; j++) for (let k6 = j * nx * 6 + i0 * 6, e = j * nx * 6 + Math.min(nx, i0 + per) * 6; k6 < e; k6++) sub.push(idx[k6]);
      const piece = new THREE.BufferGeometry();
      piece.setAttribute('position', g.attributes.position);
      piece.setAttribute('normal', g.attributes.normal);
      piece.setIndex(sub);
      // (its own bounds: three's would take every vertex of the shared buffer)
      const box = new THREE.Box3(), v = new THREE.Vector3();
      for (const n of sub) box.expandByPoint(v.fromArray(pos, n * 3));
      piece.boundingBox = box;
      piece.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const floor = new THREE.Mesh(piece, this.floorMat);
      floor.receiveShadow = true;
      this.floors.push(floor);
      this.group.add(floor);
    }
  }

  /**
   * The floor's material. simple: simple graphics' own (plain sand and rock by depth and steepness, no noise and no
   * caustics compiled in: in software drawing, code behind a switch that is off still cost about a third of a frame).
   */
  floorMaterial(simple) {
    const m = ownToon(0xffffff);
    const U = this.U;
    if (!U.uSand1) Object.assign(U, {
      uSand1: { value: C(0xf2dca4) }, uSand2: { value: C(0xe2c58a) }, uSandDeep: { value: C(0x8f9aa0) },
      uRock1: { value: C(0x9a8e9e) }, uRock2: { value: C(0x7a7088) }, uMoss: { value: C(0x7aa85a) }, uCausCol: { value: C(0xfff6d8) },
    });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vWP;\nvarying vec3 vWN;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vWN = normalize( mat3( modelMatrix ) * objectNormal );');
      sh.fragmentShader = `varying vec3 vWP; varying vec3 vWN;
        uniform vec3 uSand1; uniform vec3 uSand2; uniform vec3 uSandDeep; uniform vec3 uRock1; uniform vec3 uRock2; uniform vec3 uMoss; uniform vec3 uCausCol;
        uniform float uCausT; uniform float uCaus; uniform float uCaveX; uniform float uDark;
        ${simple ? '#define UW_SIMPLE\n' : ''}${GLSL_NOISE}\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float deep = clamp( ( -vWP.y - 7.0 ) / 24.0, 0.0, 1.0 );
          float steep = 1.0 - smoothstep( 0.5, 0.78, vWN.y );
          // simple graphics (UW_SIMPLE): plain sand and rock by depth and steepness, no noise (a cheaper floor)
          vec3 sand = mix( uSand1, uSandDeep, deep * 0.75 ), rock = mix( uRock1, uRock2, 0.5 );
          #ifndef UW_SIMPLE
          {
            float spot = uwNoise( vWP.xz * 0.16 ) * 0.65 + uwNoise( vWP.xz * 0.7 + 3.0 ) * 0.35;
            sand = mix( uSand1, uSand2, smoothstep( 0.35, 0.75, spot ) );
            // ripples: soft bands across the sand, bent by the noise
            float rip = sin( vWP.x * 2.4 + vWP.z * 0.5 + uwNoise( vWP.xz * 0.4 ) * 6.0 );
            sand *= 1.0 + rip * 0.05 * ( 1.0 - deep * 0.6 );
            // pebbles and shell bits
            float peb = step( 0.985, uwHash( floor( vWP.xz * 5.0 ) ) );
            sand = mix( sand, sand * 0.72, peb );
            sand = mix( sand, uSandDeep, deep * 0.75 );
            // rock where it is steep: bands, a little moss on the ledges
            float band = sin( vWP.y * 2.6 + uwNoise( vWP.xz * 0.5 ) * 3.0 ) * 0.5 + 0.5;
            rock = mix( uRock1, uRock2, band );
            // soft blocks, and bright crusts of sponge and coralline on the rock (fewer in the deep)
            float blk = uwNoise( vec2( vWP.x * 1.1 + vWP.z * 0.6, vWP.y * 1.6 ) );
            rock *= 0.9 + blk * 0.16;
            // big soft patches, lighter and darker (no lines: lines read as a maze), darker streaks down the face
            rock *= 0.88 + uwNoise( vWP.xy * 0.18 + vWP.z * 0.1 + 11.0 ) * 0.24;
            rock *= 0.93 + 0.07 * smoothstep( 0.3, 0.7, uwNoise( vec2( vWP.x * 1.4 + vWP.z, vWP.y * 0.15 ) ) );
            rock = mix( rock, uMoss, smoothstep( 0.55, 0.85, uwNoise( vWP.xy * 0.6 + vWP.z ) ) * ( 1.0 - deep ) * 0.5 );
            float crust = smoothstep( 0.86, 0.9, uwNoise( vWP.xy * 3.1 + vWP.z * 0.8 + 7.0 ) );
            rock = mix( rock, mix( vec3( 0.9, 0.35, 0.45 ), vec3( 1.0, 0.55, 0.2 ), step( 0.5, uwNoise( vWP.xy * 0.3 ) ) ), crust * ( 1.0 - deep * 0.7 ) * 0.35 );
          }
          #endif
          vec3 col = mix( sand, rock, steep );
          // the glow cave: dark stone
          col = mix( col, rock * 0.55, smoothstep( uCaveX - 3.0, uCaveX + 2.0, vWP.x ) );
          diffuseColor.rgb = col;
        }`)
        .replace('#include <opaque_fragment>', simple ? '#include <opaque_fragment>' : `
        {
          // caustics: the sun through the waves, bright in the shallows, gone in the deep, the cave and the dark
          float k = uCaus * smoothstep( -17.0, -5.0, vWP.y ) * ( 1.0 - uDark ) * clamp( vWN.y * 1.2, 0.0, 1.0 ) * ( 1.0 - smoothstep( uCaveX - 4.0, uCaveX - 1.0, vWP.x ) );
          if ( k > 0.001 ) {
            float c = uwCaustic( vWP.xz * 0.16 + vec2( vWP.y * 0.05 ), uCausT ) * 0.6 + uwCaustic( vWP.xz * 0.11 + 0.37, uCausT * 0.8 + 3.0 ) * 0.4;
            outgoingLight += uCausCol * c * k * 0.55;
          }
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => (simple ? 'uw-floor-simple' : 'uw-floor');
    return m;
  }

  // ---------- the surface from below ----------

  buildSurface() {
    const g = new THREE.PlaneGeometry(300, 100, 150, 50);
    g.rotateX(Math.PI / 2); // facing down
    const mat = new THREE.ShaderMaterial({
      uniforms: this.U, side: THREE.DoubleSide, fog: false,
      vertexShader: `uniform float uTime; uniform float uRipple; varying vec3 vWP; varying vec3 vN;
        void main() {
          vec3 p = position;
          vec4 w0 = modelMatrix * vec4( p, 1.0 );
          float a = uTime * 0.9, x = w0.x, z = w0.z;
          float h = sin( x * 0.45 + a ) * 0.09 + sin( z * 0.6 - a * 0.8 + x * 0.2 ) * 0.07 + sin( ( x + z ) * 1.3 + a * 1.6 ) * 0.03;
          float dx = cos( x * 0.45 + a ) * 0.04 + cos( z * 0.6 - a * 0.8 + x * 0.2 ) * 0.014 + cos( ( x + z ) * 1.3 + a * 1.6 ) * 0.039;
          float dz = cos( z * 0.6 - a * 0.8 + x * 0.2 ) * 0.042 + cos( ( x + z ) * 1.3 + a * 1.6 ) * 0.039;
          h *= uRipple; dx *= uRipple; dz *= uRipple;
          vec4 w = w0; w.y += h;
          vWP = w.xyz;
          vN = normalize( vec3( -dx, 1.0, -dz ) );
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `${GLSL_NOISE}
        ${GLSL_WATER}
        uniform float uTime; uniform float uCausT; uniform float uRipple; uniform float uDark;
        varying vec3 vWP; varying vec3 vN;
        void main() {
          vec3 dir = normalize( vWP - cameraPosition );
          float dist = length( vWP - cameraPosition );
          // seen from below: bright where you look up through it, a soft teal mirror at a glancing angle
          float up = smoothstep( 0.05, 0.75, dir.y );
          vec3 bright = vec3( 0.86, 0.98, 1.0 );
          vec3 mirror = mix( uWater, uUp, 0.55 );
          vec3 col = mix( mirror, bright, up );
          // light rippling on it: wavy bright lines that move, and the waves' slopes
          #ifndef UW_SIMPLE
          float rip = uwCaustic( vWP.xz * 0.09, uCausT * 0.7 + 1.0 ) * uRipple;
          col += vec3( 0.75, 0.95, 1.0 ) * rip * 0.35;
          #endif
          col *= 0.92 + dot( vN, normalize( vec3( 0.3, 1.0, 0.2 ) ) ) * 0.08;
          // into the distance it fades softly into the water's own colour (no hard edge)
          float f = smoothstep( 16.0, 70.0, dist );
          col = mix( col, uwWater( dir ), f );
          col *= 1.0 - uDark * 0.8;
          gl_FragColor = vec4( col, 1.0 );
          #include <colorspace_fragment>
        }`,
    });
    // (the ShaderMaterial's colours are in linear light like the rest: the output pass or the renderer converts)
    // simple graphics: no rippling light lines and a coarser sheet (its waves are small then)
    this.surfaceMat = mat;
    this.surfaceGeo = g;
    this.surfaceMatSimple = mat.clone();
    this.surfaceMatSimple.uniforms = this.U;
    this.surfaceMatSimple.defines = { UW_SIMPLE: '' };
    this.surfaceGeoSimple = new THREE.PlaneGeometry(300, 100, 60, 12).rotateX(Math.PI / 2);
    this.surface = new THREE.Mesh(g, mat);
    this.surface.position.set(10, SURFACE_Y, -30);
    this.surface.frustumCulled = false;
    this.surface.renderOrder = -50;
    this.group.add(this.surface);
  }

  /** The dive boat seen from below: a rounded hull with a keel, a white stripe, and the ladder you climb out on. */
  buildBoat() {
    const boat = new THREE.Group();
    const sh = new THREE.Shape();
    // the hull's side profile (x along the boat, y up), the deck at 0.5
    sh.moveTo(-2.7, 0.5);
    sh.lineTo(2.9, 0.5);
    sh.quadraticCurveTo(3.0, -0.1, 2.2, -0.45);
    sh.quadraticCurveTo(0, -0.75, -2.3, -0.5);
    sh.quadraticCurveTo(-2.75, -0.2, -2.7, 0.5);
    const hull = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.18, bevelSegments: 4, curveSegments: 10 });
    hull.translate(0, 0, -1.3);
    hull.computeBoundingBox();
    const P = hull.attributes.position;
    // round the bottom across the beam (a boat is narrower at the keel)
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), z = P.getZ(i);
      const k = THREE.MathUtils.clamp((0.5 - y) / 1.3, 0, 1);
      P.setZ(i, z * (1 - 0.45 * k * k));
    }
    hull.computeVertexNormals();
    const cols = new Float32Array(P.count * 3), c = new THREE.Color();
    const red = C(0xff7a59), white = C(0xffffff), bottom = C(0xa8403a);
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i);
      c.copy(y > 0.25 ? red : y > 0.05 ? white : bottom);
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    hull.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const hm = ownToon(0xffffff, { vertexColors: true });
    const h = new THREE.Mesh(hull, hm);
    boat.add(h);
    // the keel and the propeller
    const keel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.28, 0.14), toon(0x7a2e2a));
    keel.position.set(0.2, -0.82, 0);
    const prop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8), toon(0xffd23f));
    prop.rotation.z = Math.PI / 2;
    prop.position.set(-2.55, -0.5, 0);
    boat.add(keel, prop);
    // the ladder at the stern: two rails and three steps, down into the water
    for (const z of [-0.32, 0.32]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), toon(0xd8d4e8));
      r.position.set(-2.95, -0.35, z + 0.9);
      boat.add(r);
    }
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.7), toon(0xd8d4e8));
      s.position.set(-2.95, -0.2 - i * 0.45, 0.9);
      boat.add(s);
    }
    boat.position.set(0, 0.1, -1);
    this.host.scene.add(boat);
    this.boat = boat;
    // its shadow on the surface: a soft dark patch around the hull
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x0b3a5a, transparent: true, opacity: 0.35, depthWrite: false, alphaMap: softDisc(), fog: false }));
    shadow.rotation.x = Math.PI / 2;
    shadow.scale.set(4.4, 3, 1);
    shadow.position.set(0.1, SURFACE_Y - 0.08, -1);
    shadow.renderOrder = -40;
    this.group.add(shadow);
  }

  // ---------- light shafts ----------

  buildShafts() {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...this.U, uPh: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `uniform float uTime; varying vec2 vUv; varying vec3 vWP; attribute float aPh;
        varying float vPh;
        void main() {
          vUv = uv; vPh = aPh;
          vec3 p = position;
          p.x += sin( uTime * 0.22 + aPh * 6.0 ) * 1.4 * ( 1.0 - uv.y ); // the far end sways slowly
          vec4 w = modelMatrix * vec4( p, 1.0 );
          vWP = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `uniform float uTime; uniform float uShaft; uniform float uDark; uniform float uCaveX; varying vec2 vUv; varying vec3 vWP; varying float vPh;
        void main() {
          float side = smoothstep( 0.0, 0.42, vUv.x ) * smoothstep( 1.0, 0.58, vUv.x );
          float len = pow( vUv.y, 1.6 );
          float depth = exp( vWP.y / 11.0 );
          float dist = 1.0 - smoothstep( 14.0, 46.0, length( vWP - cameraPosition ) );
          float breathe = 0.8 + 0.2 * sin( uTime * 0.35 + vPh * 9.0 ) * uShaft;
          float a = side * len * depth * dist * breathe * ( 1.0 - uDark ) * 0.16 * ( 1.0 - smoothstep( uCaveX - 4.0, uCaveX - 1.5, vWP.x ) );
          gl_FragColor = vec4( vec3( 0.85, 0.97, 1.0 ) * a, a );
          #include <colorspace_fragment>
        }`,
    });
    this.shaftMat = mat;
    const geos = [];
    const r = this.rand;
    const n = 22;
    for (let i = 0; i < n; i++) {
      const x = this.xMin + 2 + (i + r()) * ((this.caveX - 4 - this.xMin) / n);
      const z = i % 5 === 0 ? 2 + r() * 2 : -2 - r() * 12;
      const w = 1.4 + r() * 2.8, h = 30;
      const g = new THREE.PlaneGeometry(w, h, 1, 6);
      g.translate(0, -h / 2, 0);
      g.applyMatrix4(mat4(x, SURFACE_Y, z, 0, (r() - 0.5) * 0.6, 0.22 + (r() - 0.5) * 0.1));
      const ph = new Float32Array(g.attributes.position.count).fill(r());
      g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
      g.userData.simple = i % 2 === 0; // simple graphics: every other shaft
      geos.push(g);
    }
    this.shafts = new THREE.Mesh(mergeGeometries(geos), mat);
    this.shaftsSimple = new THREE.Mesh(mergeGeometries(geos.filter((g) => g.userData.simple)), mat);
    for (const m of [this.shafts, this.shaftsSimple]) { m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); }
    this.shaftsSimple.visible = false;
  }

  // ---------- rocks, corals, sponges, anemones, sea grass ----------

  propMaterial() {
    if (this.propMat) return this.propMat;
    const m = ownToon(0xffffff, { vertexColors: true, side: THREE.DoubleSide });
    const U = this.U;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'uniform float uTime;\nuniform float uSwayAmp;\nattribute float aSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        if ( aSway > 0.0 ) {
          vec3 wp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
          float ph = uTime * 1.05 + wp.x * 0.33 + wp.z * 0.47;
          float s = sin( ph ) * 0.7 + sin( ph * 2.1 + wp.y * 0.9 ) * 0.3;
          transformed.x += s * aSway * uSwayAmp;
          transformed.z += cos( ph * 0.8 ) * aSway * uSwayAmp * 0.35;
        }`);
    };
    m.customProgramCacheKey = () => 'uw-props';
    this.propMat = m;
    return m;
  }

  /** One rock (faceted, mossy on top); returns its height. */
  addRock(P, x, y, z, r, rand, deep = 0, tall = 1) {
    const base = lerpC(rand() < 0.5 ? 0x9a90a8 : 0xa89a88, 0x4a5670, deep), dark = lerpC(0x6f6884, 0x2e3a56, deep);
    const moss = lerpC(rand() < 0.6 ? 0x6aa85a : 0xc87a9a, 0x3a5a6a, deep);
    const seed = rand();
    P.add(rockGeo(r, rand), (p, n) => {
      const c = lerpC(dark, base, 0.5 + p.y / (r * 2.2) + n2(p.x * 3, p.z * 3, seed * 9) * 0.2);
      return n.y > 0.55 ? lerpC(c, moss, (n.y - 0.55) * 1.8) : c;
    }, mat4(x, y + r * 0.2 * tall, z, rand() * 0.4, rand() * 6, rand() * 0.3, 1, (0.65 + rand() * 0.25) * tall, 1), 0, true);
    return r * 1.2 * tall;
  }

  addBranchCoral(P, x, y, z, s, col, rand) {
    const tip = lerpC(col, 0xffffff, 0.35);
    const branch = (x0, y0, a, len, r, d) => {
      const x1 = x0 + Math.sin(a) * len, y1 = y0 + Math.cos(a) * len;
      const g = new THREE.CylinderGeometry(r * 0.75, r, len, 6, 1);
      P.add(g, col, mat4(x + (x0 + x1) / 2 * s, y + (y0 + y1) / 2 * s, z, 0, 0, -a, s), 0);
      if (d === 0 || len < 0.12) { P.add(new THREE.SphereGeometry(r * 1.05, 6, 4), tip, mat4(x + x1 * s, y + y1 * s, z, 0, 0, 0, s)); return; }
      branch(x1, y1, a - 0.45 - rand() * 0.2, len * 0.72, r * 0.75, d - 1);
      branch(x1, y1, a + 0.45 + rand() * 0.2, len * 0.72, r * 0.75, d - 1);
    };
    branch(0, 0, (rand() - 0.5) * 0.3, 0.42, 0.075, 3);
  }

  addBrainCoral(P, x, y, z, s, col, rand) {
    const dark = lerpC(col, 0x2b2340, 0.35);
    const g = new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const seed = rand() * 5;
    P.add(g, (p) => (Math.sin(p.x * 22 + Math.sin(p.z * 14 + seed) * 2.5) > 0.35 ? dark : col), mat4(x, y - 0.12 * s, z, 0, rand() * 6, 0, s * 1.1, s * 0.8, s));
  }

  addTubes(P, x, y, z, s, col, rand) {
    const inner = lerpC(col, 0x2b2340, 0.55);
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const h = 0.35 + rand() * 0.55, a = (i / n) * Math.PI * 2, rr = 0.12 + rand() * 0.05;
      const dx = Math.cos(a) * 0.16, dz = Math.sin(a) * 0.12;
      P.add(new THREE.CylinderGeometry(rr, rr * 0.8, h, 8, 1, true), (p, nn) => (nn.x * p.x + nn.z * p.z < 0 ? inner : col), mat4(x + dx * s, y + h / 2 * s, z + dz * s, (rand() - 0.5) * 0.3, 0, dx * 1.5, s), 0);
      P.add(new THREE.CircleGeometry(rr * 0.92, 8), inner, mat4(x + dx * s, y + (h - 0.06) * s, z + dz * s, -Math.PI / 2, 0, 0, s));
    }
  }

  addAnemone(P, x, y, z, s, col, rand) {
    const tip = lerpC(col, 0xffffff, 0.55), foot = lerpC(col, 0x2b2340, 0.3);
    P.add(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 10), foot, mat4(x, y + 0.11 * s, z, 0, 0, 0, s));
    const n = 13;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, out = 0.35 + (i % 3) * 0.15, h = 0.38 + (i % 2) * 0.1;
      const g = new THREE.CylinderGeometry(0.018, 0.04, h, 5, 3);
      g.translate(0, h / 2, 0);
      P.add(g, (p) => lerpC(col, tip, p.y / h), mat4(x + Math.cos(a) * 0.11 * s, y + 0.2 * s, z + Math.sin(a) * 0.09 * s, Math.sin(a) * out, 0, -Math.cos(a) * out, s), tipSway(h, 1.3));
    }
  }

  addFan(P, x, y, z, s, col, rand) {
    // a sea fan: a flat lacy fan that faces the camera (never edge-on), on a short stem
    const dark = lerpC(col, 0x2b2340, 0.25);
    const ry = (rand() - 0.5) * 0.5;
    const stem = (x0, y0, a, len, r, d) => {
      const x1 = x0 + Math.sin(a) * len, y1 = y0 + Math.cos(a) * len;
      const g = new THREE.CylinderGeometry(r * 0.8, r, len, 4, 2);
      g.translate(0, len / 2, 0);
      const top = y1;
      P.add(g, d > 1 ? dark : col, mat4(x + x0 * s, y + y0 * s, z, 0, ry, -a, s), (p) => Math.pow(THREE.MathUtils.clamp((y0 + p.y) / 1.3, 0, 1), 1.3) * 0.9);
      if (d === 0) return top;
      stem(x1, y1, a - 0.38, len * 0.78, r * 0.8, d - 1);
      stem(x1, y1, a + 0.38, len * 0.78, r * 0.8, d - 1);
      if (d > 2) stem(x1, y1, a, len * 0.85, r * 0.8, d - 1);
    };
    stem(0, 0, 0, 0.35, 0.05, 4);
  }

  addGrass(P, x, y, z, s, rand, deep = 0) {
    const n = 5 + Math.floor(rand() * 5);
    const c0 = lerpC(0x3f9a5a, 0x2f5a5a, deep), c1 = lerpC(0x9be05a, 0x4f8a7a, deep);
    for (let i = 0; i < n; i++) {
      const h = 0.45 + rand() * 0.6;
      P.add(ribbonGeo(h, 0.07, (rand() - 0.5) * 0.4, 5, 0.3), (p) => lerpC(c0, c1, p.y / h), mat4(x + (rand() - 0.5) * 0.5 * s, y - 0.03, z + (rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.8, (rand() - 0.5) * 0.5, s), tipSway(h, 1.4));
    }
  }

  addStarfish(P, x, y, z, s, col) {
    // lies on the sand tipped toward the camera (it reads as a star, not as a line)
    const tip = lerpC(col, 0xffffff, 0.3);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const g = new THREE.ConeGeometry(0.07, 0.26, 5);
      g.translate(0, 0.13, 0);
      const m = mat4(x, y + 0.08 * s, z, -1.05, 0, 0, s).multiply(mat4(0, 0, 0, 0, 0, a));
      P.add(g, (p) => lerpC(col, tip, p.y / 0.26), m);
    }
    P.add(new THREE.SphereGeometry(0.08, 8, 6), col, mat4(x, y + 0.08 * s, z, -1.05, 0, 0, s, s, s * 0.6));
  }

  buildProps() {
    const P = new Parts(), B = new Parts(), r = this.rand;
    const corals = [0xff7eb6, 0xff8c42, 0xffd23f, 0xb08bff, 0xff5d73, 0x3ddc97, 0x5ac8ff];
    const pick = (a) => a[Math.floor(r() * a.length)];
    const fy = (x, z) => this.groundY(x, z);
    const deepOf = (y) => THREE.MathUtils.clamp((-y - 12) / 18, 0, 1);
    const walls = (x) => x < this.xMin + 1.5 || x > this.xMax - 1;
    // the lane and just behind it: smaller things (the play happens here); behind: bigger rocks and coral heads
    // simple graphics leave out the back band, and every other prop of the middle and front bands
    let n = 0;
    for (const [z0, z1, step, scale] of [[-1.2, -2.6, 1.3, 0.8], [-3, -7, 1.6, 1.15], [-7.5, -14, 2.4, 1.6], [1.2, 3.2, 1.8, 0.7]]) {
      for (let x = this.xMin - 6; x < this.xMax + 6; x += step * (0.6 + r() * 0.8)) {
        const z = z0 + (z1 - z0) * r(), Q = z0 === -7.5 || (z0 === -3 || z0 === 1.2) && n++ % 2 ? B : P;
        if (z > 0 && walls(x)) continue;
        const y = fy(x, z), deep = deepOf(y), cave = x > this.caveX - 1;
        const k = r(), s = scale * (0.7 + r() * 0.6);
        if (k < 0.24 || cave && k < 0.5) this.addRock(Q, x, y, z, (0.35 + r() * 0.5) * s, r, deep + (cave ? 0.5 : 0), r() < 0.2 ? 1.7 : 1);
        else if (z > 0) { if (k < 0.7) this.addGrass(Q, x, y, z, s * 0.8, r, deep); else this.addStarfish(Q, x, y, z, 0.8, pick([0xff8c42, 0xff5d73, 0xffd23f])); }
        else if (cave) this.addTubes(Q, x, y, z, s * 0.8, pick([0x5a6aa8, 0x7a5aa8]), r);
        else if (k < 0.38) this.addBranchCoral(Q, x, y, z, s, lerpC(pick(corals), 0x4a6aa0, deep * 0.6), r);
        else if (k < 0.5) this.addBrainCoral(Q, x, y, z, s, lerpC(pick([0xffd27a, 0xb8e07a, 0xff9fd0, 0xc9a8ff]), 0x4a6aa0, deep * 0.6), r);
        else if (k < 0.6) this.addTubes(Q, x, y, z, s, lerpC(pick([0xb08bff, 0xff8c42, 0x5ac8ff]), 0x4a6aa0, deep * 0.6), r);
        else if (k < 0.7) this.addAnemone(Q, x, y, z, s * 0.9, lerpC(pick([0xc9a8ff, 0xff7eb6, 0x9ff0c8]), 0x4a6aa0, deep * 0.5), r);
        else if (k < 0.78) this.addFan(Q, x, y, z, s * 1.2, lerpC(pick([0xff5d73, 0xb08bff, 0xffb03a]), 0x4a6aa0, deep * 0.6), r);
        else if (k < 0.93) this.addGrass(Q, x, y, z, s, r, deep);
        else this.addStarfish(Q, x, y, z, s, pick([0xff8c42, 0xff5d73, 0xffd23f, 0xc9a8ff]));
      }
    }
    // the reef slope: ledges of rock with coral on them, so it reads as a reef and not a bare slope
    for (const side of [-1, 1]) {
      for (let ax = 11.5; ax < 18.5; ax += 0.9 + r() * 0.8) {
        const x = side * ax, z = -1.4 - r() * 3, y = fy(x, z);
        this.addRock(P, x, y - 0.2, z, 0.5 + r() * 0.5, r, deepOf(y), 0.8);
        if (r() < 0.7) this.addBranchCoral(P, x + (r() - 0.5) * 0.6, y + 0.35, z + 0.3, 0.7 + r() * 0.4, pick(corals), r);
        else this.addAnemone(P, x, y + 0.3, z + 0.3, 0.8, pick([0xc9a8ff, 0xff7eb6]), r);
      }
      for (let ax = 11.8; ax < 18; ax += 0.7 + r() * 0.6) {
        const x = side * ax, z = -0.9 - r() * 1.2, y = fy(x, z), k = r();
        if (k < 0.35) this.addFan(P, x, y - 0.1, z, 0.9 + r() * 0.5, pick([0xff5d73, 0xb08bff, 0xffb03a]), r);
        else if (k < 0.6) this.addTubes(P, x, y - 0.1, z, 0.8, pick([0xb08bff, 0xff8c42, 0x5ac8ff]), r);
        else if (k < 0.8) this.addBrainCoral(P, x, y, z, 0.7, pick([0xffd27a, 0xb8e07a, 0xff9fd0]), r);
        else this.addGrass(P, x, y, z, 0.9, r, 0.3);
      }
      // the trench's walls: boulders and deep-water corals at every depth
      for (let ax = 3.6; ax < 8; ax += 0.7 + r() * 0.6) {
        const x = side * ax, z = -1.2 - r() * 6, y = fy(x, z), k = r();
        if (k < 0.5) this.addRock(P, x, y - 0.2, z, 0.5 + r() * 0.7, r, 0.9, 1 + r() * 0.5);
        else if (k < 0.75) this.addFan(P, x, y - 0.1, z, 1 + r() * 0.6, pick([0x8a6ad8, 0x5a8ad8, 0xd86a9a]), r);
        else this.addTubes(P, x, y - 0.1, z, 0.9, pick([0x7a5ab8, 0x4a7ab8]), r);
      }
    }
    for (const m of P.build(this.propMaterial())) this.group.add(m);
    this.lessWhenSimple = [...(this.lessWhenSimple || []), ...B.build(this.propMaterial())];
    for (const m of this.lessWhenSimple) this.group.add(m);
  }

  /** The far layer: reef ridges in silhouette behind everything (the fog makes them soft and blue). */
  buildFar() {
    const P = new Parts(), F = new Parts(), r = this.rand;
    for (const [z, lift, step] of [[-24, 3, 3.5], [-36, 7, 5]]) {
      const Q = z < -30 ? F : P; // (the farthest row: not with simple graphics, the fog nearly hides it)
      for (let x = this.xMin - 30; x < this.xMax + 30; x += step * (0.6 + r() * 0.8)) {
        const y = this.groundY(x, z) - 0.5;
        const k = r();
        if (k < 0.55) this.addRock(Q, x, y, z, 1.4 + r() * 2.2, r, 0.6, 1.3 + r());
        else if (k < 0.8) this.addFan(Q, x, y, z, 3 + r() * 2.5, 0x5a7ab0, r);
        else this.addBranchCoral(Q, x, y, z, 3 + r() * 2, 0x5a8ab0, r);
      }
      void lift;
    }
    for (const m of P.build(this.propMaterial(), 40)) this.group.add(m);
    const far = F.build(this.propMaterial(), 40);
    for (const m of far) this.group.add(m);
    this.lessWhenSimple = [...(this.lessWhenSimple || []), ...far];
  }

  // ---------- the two ends: solid rock you bump against ----------

  /**
   * A rock face standing across the whole view at x = face (facing +x when dir = 1, -x when dir = -1), from yBot to
   * yTop, its surface rough but never closer to the lane than the face itself where the diver swims (|z| < 2).
   */
  rockFace(P, face, dir, yBot, yTop, seed, deepCol, palette = [0xa89a8e, 0x948aa0, 0xb8a890, 0x8a8296]) {
    const z0 = -40, z1 = 11, dz = 0.7, dy = 0.7;
    const nz = Math.round((z1 - z0) / dz), ny = Math.round((yTop - yBot) / dy);
    const pos = [], idx = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) {
      const z = z0 + i * dz, y = yBot + j * dy;
      const lane = 1 - THREE.MathUtils.smoothstep(Math.abs(z), 1.8, 4.5);
      // rough: recessed a little everywhere; away from the lane it also bulges out (depth for the eye)
      const rough = (n2(y * 0.45, z * 0.4, seed) * 0.5 + 0.5) * (0.25 + 0.9 * (1 - lane));
      const bulge = (1 - lane) * Math.max(0, n2(y * 0.12, z * 0.15, seed + 2)) * (z < 0 ? 2.6 : 0);
      const x = face - dir * rough + dir * bulge;
      pos.push(x, y + n2(z * 0.8, y * 0.3, seed) * 0.15, z);
      if (i < nz && j < ny) { const a = j * (nz + 1) + i, b = a + 1, c = a + nz + 1, d = c + 1; if (dir > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const warm = palette.map(C);
    P.add(g, (p, n) => {
      const band = Math.floor((p.y + n2(p.z * 0.3, 0, seed) * 0.8) * 1.4);
      let c = warm[((band % 4) + 4) % 4].clone();
      const deep = THREE.MathUtils.clamp((-p.y - 8) / 20, 0, 1);
      c.lerp(C(deepCol), deep * 0.7);
      if (n.y > 0.45) c.lerp(C(0x6aa85a), (n.y - 0.45) * (1 - deep) * 1.2); // moss and algae on the ledges
      if (n2(p.y * 1.3, p.z * 1.1, seed + 5) > 0.72) c.lerp(C(0xd87a9a), 0.5); // pink coralline crust
      return c;
    }, new THREE.Matrix4(), 0, true);
  }

  buildWalls() {
    const P = new Parts(), r = this.rand;
    const W = this.xMin - REACH, E = this.xMax + REACH;
    this.wallX = { west: W, east: E };
    // west: the island's rock foundation, from below the floor up through the surface
    this.rockFace(P, W, 1, -18, 3, 1.7, 0x3a4a6a);
    this.faceBoulders(P, W, 1, r, 0.2);
    // boulders at its foot and sea life on it (never closer to the lane than the face)
    for (let z = -16; z < 9; z += 1.4 + r() * 1.6) {
      const lane = Math.abs(z) < 2.2;
      const rr = lane ? 0.5 + r() * 0.3 : 0.7 + r() * 1.1;
      const x = lane || z > 0 ? W - rr * 1.25 : W + rr * 0.3 * r(); // (in front of the lane: never past the face)
      this.addRock(P, x, this.groundY(x + 1.5, z) - 0.15, z, rr, r, 0.2);
    }
    for (let i = 0; i < 9; i++) {
      const y = -1.5 - r() * 7, z = -1.2 - r() * 6;
      if (r() < 0.5) this.addAnemone(P, W - 0.25, y, z, 0.7, [0xc9a8ff, 0xff7eb6, 0x9ff0c8][i % 3], r);
      else this.addStarfish(P, W - 0.1, y, z + 0.3, 0.8, [0xff8c42, 0xff5d73][i % 2]);
    }
    // a kelp forest in front of the island's wall
    for (let i = 0; i < 9; i++) { const x = W + 0.8 + r() * 4, z = -2.8 - r() * 5; this.addKelpPlant(P, x, this.groundY(x, z), 4 + r() * 3.5, r, z); }
    // east: the glow cave's back wall, then the cave's rock roof joined to it (its underside: the diver's ceiling)
    this.rockFace(P, E, -1, -18, 3, 4.2, 0x23304a, [0x5a5670, 0x4a4a62, 0x605a6e, 0x46465c]);
    this.faceBoulders(P, E, -1, r, 0.8);
    this.buildRoof(P);
    for (const m of P.build(this.propMaterial(), 30)) this.group.add(m);
  }

  /** Big boulders set into a rock face: at the lane their outermost point stays on the face; elsewhere they stand out. */
  faceBoulders(P, face, dir, r, deep) {
    for (let i = 0; i < 26; i++) {
      const z = -14 + r() * 22, lane = Math.abs(z) < 2.6;
      const y = -1 - r() * 14, rr = 0.8 + r() * 1.4;
      const out = lane || z > 0 ? -rr * 1.25 : rr * (0.1 + r() * 0.6); // (in front of the lane: never past the face)
      if (y < this.groundY(face + dir, z) - rr) continue;
      this.addRock(P, face + dir * out, y, z, rr, r, deep + THREE.MathUtils.clamp(-y / 20, 0, 0.5), 1.2);
    }
  }

  /** The glow cave's roof: a rock mass from the surface down to roofY, its front face a wall at the cave's mouth. */
  buildRoof(P) {
    const x0 = this.caveX, x1 = this.xMax + REACH + 1.5; // (the mouth's face: the diver stops REACH before it)
    const z0 = -40, z1 = 11, dx = 0.6, dz = 0.7;
    const nx = Math.round((x1 - x0) / dx), nz = Math.round((z1 - z0) / dz);
    const pos = [], idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx, z = z0 + j * dz;
      const lane = 1 - THREE.MathUtils.smoothstep(Math.abs(z), 1.8, 4.5);
      // the underside: never lower than the ceiling at the lane; away from it, hanging rock
      const drop = (1 - lane) * Math.max(0, n2(x * 0.5, z * 0.4, 3)) * 1.6;
      const edge = THREE.MathUtils.smoothstep(x - x0, 0, 1.5); // rounds up into the front face
      pos.push(x, this.roofY(x) + 0.05 - drop * edge + (1 - edge) * 0.8 + n2(x * 1.7, z * 1.3, 8) * 0.08 * (1 - lane), z);
      if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    P.add(g, (p) => lerpC(0x4a4a66, 0x2e3048, 0.5 + n2(p.x, p.z, 2) * 0.5), new THREE.Matrix4(), 0, true);
    // the roof's front face at the cave's mouth (a wall from the roof up through the surface)
    this.rockFace(P, x0, -1, this.roofY(x0) - 0.2, 3, 6.1, 0x2e3048, [0x6a6680, 0x5a5872, 0x706a7e, 0x56566c]);
  }

  // ---------- plants ----------

  kelpMaterial() {
    return this.propMaterial();
  }

  /** A kelp plant (a stem with leaves and little floats) into a Parts builder; returns its height. */
  addKelpPlant(P, x, y, h, r, z = null) {
    const zz = z ?? -3 - r() * 8;
    const stem = C(0x5a8a3a), leafA = C(0x3fae6a), leafB = C(0x9be05a);
    const g = ribbonGeo(h, 0.08, (r() - 0.5) * 0.6, 10, 0.6);
    P.add(g, stem, mat4(x, y, zz), tipSway(h, 2.2));
    const n = Math.floor(h / 0.55);
    for (let i = 1; i < n; i++) {
      const yy = (i / n) * h, side = i % 2 ? 1 : -1, len = 0.55 + r() * 0.35;
      const lg = ribbonGeo(len, 0.2, side * 0.12, 6, 0.1);
      const m = mat4(x + Math.sin((yy / h) * Math.PI * 0.9) * 0.1, y + yy, zz, 0, (r() - 0.5) * 0.6, -side * (0.7 + r() * 0.3));
      P.add(lg, (p) => lerpC(leafA, leafB, p.y / len), m, () => Math.pow(yy / h, 1.4) * 2.2 + 0.2);
    }
    return h;
  }

  /** The kelp you pick (dive.js kelps): one mesh each (picked ones shrink), swaying in the same current. */
  buildKelp() {
    this.kelpGeos = [];
    const r = this.rand;
    for (let v = 0; v < 4; v++) {
      const P = new Parts();
      const h = 4.4 + v * 0.7;
      // two or three stems from one holdfast, leaves on alternate sides, a float near the top of each
      const stems = 2 + (v % 2);
      for (let s = 0; s < stems; s++) {
        const hh = h * (1 - s * 0.18), bend = (s - 1) * 0.35;
        P.add(ribbonGeo(hh, 0.09, bend, 12, 0.6), C(0x5a8a3a), mat4((s - 1) * 0.12, 0, s * 0.05), tipSway(hh, 2.2));
        const n = Math.floor(hh / 0.5);
        for (let i = 1; i <= n; i++) {
          const yy = (i / (n + 0.5)) * hh, side = (i + s) % 2 ? 1 : -1, len = 0.6 + r() * 0.4;
          const bx = (s - 1) * 0.12 + Math.sin((yy / hh) * Math.PI * 0.9) * bend * (yy / hh);
          const m = mat4(bx, yy, s * 0.05, 0, (r() - 0.5) * 0.5, -side * (0.75 + r() * 0.35));
          P.add(ribbonGeo(len, 0.24, side * 0.15, 6, 0.1), (p) => lerpC(0x3fae6a, 0x9be05a, p.y / len), m, () => Math.pow(yy / hh, 1.4) * 2.2 + 0.25);
        }
        P.add(new THREE.SphereGeometry(0.09, 8, 6), C(0xc8b84a), mat4(bx_at(hh * 0.92, hh, bend) + (s - 1) * 0.12, hh * 0.92, s * 0.05), () => Math.pow(0.92, 1.4) * 2.2);
      }
      P.add(new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), C(0x5a6a3a), mat4(0, -0.05, 0, 0, 0, 0, 1, 0.6, 1));
      const [g] = P.build(this.propMaterial(), 1e6).map((m) => m.geometry);
      g.userData.h = h;
      this.kelpGeos.push(g);
    }
  }

  /** A pickable kelp at (x, y, z): { g (a group: scale.y shrinks it when picked), top }. */
  makeKelp(x, y, z, i) {
    const geo = this.kelpGeos[i % this.kelpGeos.length];
    const g = new THREE.Group();
    const m = new THREE.Mesh(geo, this.propMaterial());
    m.receiveShadow = true;
    g.add(m);
    g.position.set(x, y, z);
    return { g, top: y + geo.userData.h };
  }

  // ---------- drifting specks (the living-world look) ----------

  buildSnow() {
    const n = 380, pos = new Float32Array(n * 3), r = this.rand;
    for (let i = 0; i < n; i++) { pos[i * 3] = (r() - 0.5) * 40; pos[i * 3 + 1] = (r() - 0.5) * 24; pos[i * 3 + 2] = -14 + r() * 22; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snowMat = new THREE.PointsMaterial({ color: 0xe8fbff, size: 0.07, map: softDisc(), transparent: true, opacity: 0.55, depthWrite: false });
    this.snow = new THREE.Points(g, this.snowMat);
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 6;
    this.group.add(this.snow);
    this.snowBase = pos.slice();
  }

  // ---------- every frame ----------

  /**
   * dt; cam: the camera; water: { col (fog colour at the camera), up, down, upK }; dark: 0..1 (night, the cave);
   * on: the looks ({ glow, life, light } from core/gfx.js; all false with simple graphics).
   */
  update(dt, cam, water, dark, on) {
    const calm = calmOn();
    this.t += dt;
    const U = this.U;
    U.uTime.value = this.t;
    if (!calm) this.causT += dt * 0.55; // with Reduce flashing the caustics stand still
    U.uCausT.value = this.causT;
    U.uCaus.value = on.light || on.life ? 1 : 0;
    U.uRipple.value = on.life ? 1 : 0.35;
    U.uShaft.value = calm ? 0 : 1;
    U.uDark.value = dark;
    U.uWater.value.copy(water.col);
    U.uUp.value.copy(water.up);
    U.uDown.value.copy(water.down);
    U.uUpK.value = water.upK;
    U.uSwayAmp.value = on.life ? 0.2 : 0.14;
    this.backdrop.position.copy(cam.position);
    const simple = !on.glow && !on.life && !on.light;
    this.shafts.visible = !simple && dark < 0.98;
    this.shaftsSimple.visible = simple && dark < 0.98;
    // simple graphics: a cheaper sea (a plain floor, a plain surface, no back band of props, no farthest ridges)
    for (const f of this.floors) f.material = simple ? this.floorMatSimple : this.floorMat;
    this.surface.material = simple ? this.surfaceMatSimple : this.surfaceMat;
    this.surface.geometry = simple ? this.surfaceGeoSimple : this.surfaceGeo;
    for (const m of this.lessWhenSimple || []) m.visible = !simple;
    // drifting specks: around the camera, drifting slowly (they wrap round a box that follows the view)
    this.snow.visible = !!on.life;
    if (this.snow.visible) {
      const a = this.snow.geometry.attributes.position, b = this.snowBase;
      const ox = cam.position.x, oy = cam.position.y;
      for (let i = 0; i < a.count; i++) {
        const x = b[i * 3] + Math.sin(this.t * 0.2 + i) * 0.4, y = b[i * 3 + 1] - this.t * 0.12;
        a.setXYZ(i, ox + wrap(x - ox, 40), oy + wrap(y - oy, 24), b[i * 3 + 2]);
      }
      a.needsUpdate = true;
      this.snowMat.opacity = 0.5 * (1 - dark * 0.6);
    }
    this.boat.rotation.z = Math.sin(this.t * 0.8) * 0.03;
    this.boat.position.y = 0.1 + Math.sin(this.t * 0.9) * 0.04 * (on.life ? 1 : 0.5);
  }
}

/** bx at height y of a ribbon of height h bent by `bend` (ribbonGeo's centre line). */
function bx_at(y, h, bend) { const s = y / h; return Math.sin(s * Math.PI * 0.9) * bend * s; }
/** Wrap v into [-size/2, size/2). */
function wrap(v, size) { return ((((v + size / 2) % size) + size) % size) - size / 2; }

let _disc = null;
/** A soft round spot (white in the middle, fading out): a texture for specks and soft shadows. */
export function softDisc() {
  if (_disc) return _disc;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  _disc = new THREE.CanvasTexture(cv);
  _disc.userData.shared = true;
  return _disc;
}
