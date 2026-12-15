import { useEffect, useMemo } from 'react';
import {
  CircleGeometry,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  RingGeometry,
  Shape,
  TorusGeometry,
  Vector2,
} from 'three';
import { NOSE_END, profileSlice, radiusAtSvg, SVG_HEIGHT } from './rocketProfile';
import { bandTexture, hullTexture } from './textures';

/**
 * AK-01, procedural (plan §3: no model file). Built in svg units divided by
 * SVG_HEIGHT, origin at the middle of the rocket (svg y 235), +y toward the
 * nose, +z toward the camera. Every part mirrors a shape in RocketSvg.jsx.
 */

const u = (v) => v / SVG_HEIGHT;
const ym = (ySvg) => (235 - ySvg) / SVG_HEIGHT;

// Lathe points must run bottom-up for outward-facing normals.
const lathe = (pts, segments = 48) =>
  new LatheGeometry(
    pts
      .slice()
      .reverse()
      .map((p) => new Vector2(u(p.r), ym(p.y))),
    segments
  );

const finGeometry = () => {
  // RocketSvg fin (right side), x as distance from the axis: (48,330)
  // (94,440) (96,452)->(84,450) (44,420), slightly tucked into the hull.
  const s = new Shape();
  s.moveTo(u(44), ym(330));
  s.lineTo(u(94), ym(440));
  s.quadraticCurveTo(u(96), ym(452), u(84), ym(450));
  s.lineTo(u(44), ym(420));
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: u(6), bevelEnabled: false });
  g.translate(0, 0, -u(3));
  // Gradient from the deep blue root to the bright blue tip (vertex colours).
  const pos = g.attributes.position;
  const deep = new Color('#14427c');
  const tip = new Color('#4da6ff');
  const colors = [];
  for (let i = 0; i < pos.count; i += 1) {
    const t = Math.min(1, Math.max(0, (pos.getX(i) - u(44)) / u(52)));
    const c = deep.clone().lerp(tip, t);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return g;
};

const engineProfile = [
  { r: 36, y: 424 },
  { r: 30, y: 446 },
  { r: 28, y: 446 },
  { r: 40, y: 470 },
  { r: 34, y: 470 },
];

const HULL_BOTTOM = 424; // svg y where the hull meets the engine
const PORT_Y = ym(230);
/** Hull radius where the porthole sits (the straight section, svg r 52). */
export const HULL_R = u(52);
const PORT_R = u(29); // the window; smaller than the hull is wide, so it reads as a window

/**
 * Wraps a flat part (built in the XY plane, facing +z) onto the hull's
 * cylinder: x becomes arc length around the axis, z an offset from the
 * surface. A flat disc in front of a curved hull is what made the photo
 * look stuck on.
 */
const wrapOntoHull = (geometry, offset) => {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const angle = pos.getX(i) / HULL_R;
    const r = HULL_R + offset + pos.getZ(i);
    pos.setXYZ(i, r * Math.sin(angle), pos.getY(i), r * Math.cos(angle));
  }
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * Hand-made geometries and textures are disposed on unmount; declarative
 * children are disposed by react-three-fiber itself.
 */
const useOwned = (factory) => {
  const owned = useMemo(() => factory(), [factory]);
  useEffect(
    () => () => Object.values(owned).forEach((o) => o?.dispose?.()),
    [owned]
  );
  return owned;
};

const buildParts = () => ({
  hull: lathe(profileSlice(NOSE_END, HULL_BOTTOM)),
  nose: lathe(profileSlice(0, NOSE_END)),
  engine: lathe(engineProfile, 32),
  fin: finGeometry(),
  band: bandTexture(),
  // RocketSvg's panel seams (svg y 180, 300, 380), as fractions of the hull from nose end to engine.
  finish: hullTexture([180, 300, 380].map((y) => (y - NOSE_END) / (HULL_BOTTOM - NOSE_END))),
  // Layered just above the hull (anything below it is hidden by the hull):
  // a dark seal ring, the photo, the glass, and a metal rim standing
  // proudest, so the photo reads as set in behind it. The gaps (with
  // polygonOffset below) keep the hull from bleeding through where the
  // surface turns away from the camera.
  portGasket: wrapOntoHull(new RingGeometry(PORT_R - u(0.5), PORT_R + u(2.5), 48, 2), u(0.6)),
  portPhoto: wrapOntoHull(new CircleGeometry(PORT_R, 48), u(0.9)),
  portGlass: wrapOntoHull(new CircleGeometry(PORT_R, 48), u(1.4)),
  portRim: wrapOntoHull(new TorusGeometry(PORT_R + u(1.5), u(2.2), 12, 64), u(1.8)),
});

const Rocket = ({ photo }) => {
  const parts = useOwned(buildParts);

  return (
    <group name="rocket">
      <mesh name="hull" geometry={parts.hull}>
        {/* Worn flight hardware: a warmer white, rougher, with the hull finish. */}
        <meshStandardMaterial map={parts.finish} color="#efebe3" metalness={0.18} roughness={0.55} side={DoubleSide} />
      </mesh>
      <mesh name="nose" geometry={parts.nose}>
        <meshStandardMaterial color="#d8875a" metalness={0.2} roughness={0.6} side={DoubleSide} />
      </mesh>
      <mesh name="nose-ring" position={[0, ym(NOSE_END), 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[u(radiusAtSvg(NOSE_END)), u(1.6), 8, 48]} />
        <meshStandardMaterial color="#9c5a33" roughness={0.6} />
      </mesh>
      {/* Faint panel seams, as in the SVG (y 180, 300, 380). */}
      {[180, 300, 380].map((y) => (
        <mesh key={y} name="panel-line" position={[0, ym(y), 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[u(radiusAtSvg(y)) + u(0.2), u(0.6), 6, 48]} />
          <meshStandardMaterial color="#7d8aa6" roughness={0.8} />
        </mesh>
      ))}
      <mesh name="band" position={[0, ym(329), 0]}>
        <cylinderGeometry args={[u(53.5), u(53.5), u(22), 48, 1, true]} />
        <meshStandardMaterial map={parts.band} color="#ffffff" roughness={0.5} metalness={0.1} />
      </mesh>

      <group name="porthole" position={[0, PORT_Y, 0]}>
        <mesh name="porthole-photo" geometry={parts.portPhoto}>
          {/* Lit like the hull, with a faint cabin glow so the face stays
              readable. Keyed on the photo: a material compiled without a
              map needs a new shader once the texture arrives. */}
          <meshStandardMaterial
            key={photo ? 'photo' : 'empty'}
            map={photo || null}
            emissiveMap={photo || null}
            emissive={photo ? '#ffffff' : '#000000'}
            emissiveIntensity={0.28}
            color={photo ? '#ffffff' : '#1b263b'}
            roughness={0.6}
            metalness={0}
            polygonOffset
            polygonOffsetFactor={-4}
            polygonOffsetUnits={-4}
          />
        </mesh>
        <mesh name="porthole-gasket" geometry={parts.portGasket}>
          <meshStandardMaterial
            color="#1a2131"
            roughness={0.9}
            metalness={0.1}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>
        <mesh name="porthole-glass" geometry={parts.portGlass}>
          <meshPhysicalMaterial
            color="#bcd6ff"
            transparent
            opacity={0.2}
            depthWrite={false}
            roughness={0.04}
            metalness={0}
            clearcoat={1}
            clearcoatRoughness={0.03}
          />
        </mesh>
        <mesh name="porthole-rim" geometry={parts.portRim}>
          <meshStandardMaterial color="#b4bfd2" metalness={0.7} roughness={0.28} />
        </mesh>
      </group>

      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} name="fin" geometry={parts.fin} rotation={[0, (k * Math.PI) / 2, 0]}>
          <meshStandardMaterial vertexColors metalness={0.25} roughness={0.4} side={DoubleSide} />
        </mesh>
      ))}

      <mesh name="engine" geometry={parts.engine}>
        <meshStandardMaterial color="#556079" metalness={0.5} roughness={0.45} side={DoubleSide} />
      </mesh>
      <mesh name="engine-rim" position={[0, ym(468), 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[u(36), u(2), 8, 32]} />
        <meshStandardMaterial color="#ffb070" emissive="#ff8a3d" emissiveIntensity={2} toneMapped={false} />
      </mesh>
    </group>
  );
};

export default Rocket;
