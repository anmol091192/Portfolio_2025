import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  DoubleSide,
  Euler,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mulberry32 } from '../../three/lib/stars';
import { GLOW_FRAG, GLOW_VERT, TAIL_FRAG, TAIL_VERT } from './shaders';

/** Where the Sun is (far ahead and up-left): it lights the rocks and points the comet tails. */
export const SUN = new Vector3(-90, 45, -280);

const ROCK_CAP = 48;
const GLOW_CAP = 96;
const TAILS = 6;

/**
 * Lumpy rocks: an icosphere dented by seeded craters, faceted. Every
 * displacement depends on the direction only, so corners shared by
 * neighbouring faces move together and the surface has no cracks.
 */
const rockGeometry = (seed) => {
  const g = new IcosahedronGeometry(1, 2);
  const rng = mulberry32(seed);
  const bumps = Array.from({ length: 7 }, () => [new Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), 0.1 + rng() * 0.22]);
  const pos = g.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1;
    bumps.forEach(([dir, amount]) => {
      r -= amount * Math.max(0, v.dot(dir) - 0.55) * 2.2;
    });
    r += Math.sin(v.x * 7.1 + seed) * Math.sin(v.y * 6.3) * Math.sin(v.z * 5.7) * 0.06;
    v.multiplyScalar(r);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
};

// Rock colours per kind (sRGB), varied a little per object.
const ROCK_COLOR = {
  rock: '#8f8478',
  moon: '#9a958c',
  comet: '#5d6675',
  icy: '#c9d8ee',
  clump: '#5a2414',
};
const WARN = new Color('#ffb070');
// Glow colours (linear, may exceed 1 for a hot core) and size per radius.
const GLOW = {
  comet: { color: [0.55, 0.9, 1.0], size: 7 },
  star: { color: [1.3, 1.45, 1.8], size: 8 },
  knot: { color: [1.5, 1.35, 1.1], size: 6 },
  clump: { color: [1.5, 0.55, 0.18], size: 5 },
};
const ROCKY = new Set(['rock', 'comet', 'icy', 'moon', 'clump']);

const glowMaterial = () =>
  new ShaderMaterial({
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

/** Whether an incoming hazard is on course for the rocket (tinted as a warning). */
const onCourse = (o, rocket) => o.hazard && !o.hit && o.z > -95 && o.z < 0 && Math.hypot(o.x - rocket.x, o.y - rocket.y) < o.r + 0.45;

/**
 * Everything that can hit the rocket, drawn in a handful of draw calls:
 * three instanced rock shapes, one instanced set of glows and a few comet
 * tails.
 */
const Hazards = ({ gameRef, sky, reduced }) => {
  const parts = useMemo(() => {
    const rockMaterial = new MeshStandardMaterial({ flatShading: true, roughness: 0.92, metalness: 0.05 });
    const rocks = [11, 23, 37].map((seed) => {
      const mesh = new InstancedMesh(rockGeometry(seed), rockMaterial, ROCK_CAP);
      mesh.setColorAt(0, new Color());
      mesh.count = 0;
      mesh.frustumCulled = false;
      return mesh;
    });
    const glowGeometry = new PlaneGeometry(1, 1);
    glowGeometry.setAttribute('aColor', new InstancedBufferAttribute(new Float32Array(GLOW_CAP * 3), 3));
    glowGeometry.setAttribute('aSize', new InstancedBufferAttribute(new Float32Array(GLOW_CAP), 1));
    const glows = new InstancedMesh(glowGeometry, glowMaterial(), GLOW_CAP);
    glows.count = 0;
    glows.frustumCulled = false;
    glows.renderOrder = 2;
    const tailGeometry = new ConeGeometry(1, 1, 18, 1, true);
    tailGeometry.translate(0, -0.5, 0);
    tailGeometry.rotateX(-Math.PI / 2);
    const tails = Array.from({ length: TAILS }, () => {
      const m = new ShaderMaterial({
        vertexShader: TAIL_VERT,
        fragmentShader: TAIL_FRAG,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
        uniforms: { uColor: { value: new Color(0.55, 0.85, 1.0) }, uOpacity: { value: 0 } },
      });
      return m;
    });
    return { rockMaterial, rocks, glows, tailGeometry, tails };
  }, []);

  useEffect(
    () => () => {
      parts.rocks.forEach((m) => m.geometry.dispose());
      parts.rockMaterial.dispose();
      parts.glows.geometry.dispose();
      parts.glows.material.dispose();
      parts.tailGeometry.dispose();
      parts.tails.forEach((m) => m.dispose());
    },
    [parts]
  );

  const tailMeshes = useRef([]);
  const helpers = useMemo(() => ({ m: new Matrix4(), q: new Quaternion(), e: new Euler(), s: new Vector3(), p: new Vector3(), c: new Color(), o: new Object3D() }), []);
  const time = useRef(0);

  useFrame((_, dt) => {
    const g = gameRef.current;
    const { m, q, e, s, p, c, o: dummy } = helpers;
    time.current += g.phase === 'playing' ? dt : 0;
    const t = time.current;
    const counts = [0, 0, 0];
    let glowCount = 0;
    let tailCount = 0;
    const gColor = parts.glows.geometry.attributes.aColor;
    const gSize = parts.glows.geometry.attributes.aSize;
    const pulse = reduced ? 0.55 : 0.4 + 0.3 * Math.sin(t * 14);

    const addGlow = (x, y, z, size, rgb) => {
      if (glowCount >= GLOW_CAP) return;
      m.makeTranslation(x, y, z);
      parts.glows.setMatrixAt(glowCount, m);
      gColor.setXYZ(glowCount, rgb[0], rgb[1], rgb[2]);
      gSize.setX(glowCount, size);
      glowCount += 1;
    };

    // The Sun, far behind everything in the Solar System chapters.
    const sun = sky.current?.sun ?? 0;
    if (sun > 0.01) addGlow(SUN.x, SUN.y, SUN.z, 70 * (0.5 + 0.5 * sun), [1.0 * sun, 0.82 * sun, 0.55 * sun]);

    for (const o of g.objects) {
      // Fade in from the far distance instead of popping into view.
      const fade = Math.min(1, (o.z + 170) / 30);
      if (ROCKY.has(o.kind)) {
        const v = o.id % 3;
        if (counts[v] < ROCK_CAP) {
          const r = o.kind === 'comet' ? o.r * 0.55 : o.r;
          e.set(o.spin * 6 + t * (0.4 + o.spin), t * 0.3 + o.id, 0);
          q.setFromEuler(e);
          s.set(r * (o.stretch || 1) * fade, r * fade, r * fade);
          p.set(o.x, o.y, o.z);
          m.compose(p, q, s);
          parts.rocks[v].setMatrixAt(counts[v], m);
          c.set(o.color || ROCK_COLOR[o.kind]).multiplyScalar(0.85 + (o.spin % 0.3));
          if (onCourse(o, g.rocket)) c.lerp(WARN, pulse);
          parts.rocks[v].setColorAt(counts[v], c);
          counts[v] += 1;
        }
      }
      const glow = GLOW[o.kind];
      if (glow) addGlow(o.x, o.y, o.z, o.r * glow.size * fade, onCourse(o, g.rocket) ? [glow.color[0] * 1.3, glow.color[1] * 0.8, glow.color[2] * 0.6] : glow.color);

      if (o.kind === 'comet' && tailCount < TAILS) {
        const mesh = tailMeshes.current[tailCount];
        if (mesh) {
          // Comet tails point away from the Sun; between the stars, back along the path.
          dummy.position.set(o.x, o.y, o.z);
          const away = sun > 0.01 ? p.set(o.x - SUN.x, o.y - SUN.y, (o.z - SUN.z) * 0.35) : p.set(0.35, -0.2, 1);
          away.normalize().add(dummy.position);
          dummy.lookAt(away);
          mesh.position.copy(dummy.position);
          mesh.quaternion.copy(dummy.quaternion);
          const len = 12 * g.area.k * (0.6 + o.r);
          const w = o.r * 2.2;
          mesh.scale.set(w, w, len);
          mesh.material.uniforms.uOpacity.value = 0.55 * fade;
          mesh.visible = true;
        }
        tailCount += 1;
      }
    }

    parts.rocks.forEach((mesh, i) => {
      mesh.count = counts[i];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
    parts.glows.count = glowCount;
    parts.glows.instanceMatrix.needsUpdate = true;
    gColor.needsUpdate = true;
    gSize.needsUpdate = true;
    for (let i = tailCount; i < TAILS; i += 1) if (tailMeshes.current[i]) tailMeshes.current[i].visible = false;
  });

  return (
    <group name="hazards">
      {parts.rocks.map((mesh, i) => (
        <primitive key={i} object={mesh} />
      ))}
      <primitive object={parts.glows} />
      {parts.tails.map((material, i) => (
        <mesh
          key={i}
          ref={(el) => {
            tailMeshes.current[i] = el;
          }}
          geometry={parts.tailGeometry}
          material={material}
          visible={false}
          renderOrder={1}
          frustumCulled={false}
        />
      ))}
    </group>
  );
};

export default Hazards;
