import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget } from 'three';
import { useJourneyFlags } from '../hooks/useJourneyProgress';
import { worldHeight } from '../lib/placement';

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/**
 * A full-screen shader at depth z: a plane that exactly fills the view, so
 * the fragment shader works in screen pixels (vUv * uResolution). It sits
 * in front of the stars and photos and behind the rocket (z = 0), which
 * depth-tests in front of it.
 *
 * Props: `fragmentShader`; `uniforms`, a stable factory for the scene's own
 * uniforms (uTime, uResolution and uOpacity are added); `onFrame(uniforms)`,
 * which sets them and returns the opacity (at 0 the plane is skipped).
 *
 * With `scale` < 1 (the low tier) the shader is drawn into a smaller render
 * target first and the plane shows that texture, so it shades a quarter of
 * the pixels. Time stops under ?freeze and while the tab is hidden;
 * otherwise a visible plane keeps the demand frame loop running.
 */
const ShaderPlane = ({ name, fragmentShader, uniforms, z, scale = 1, onFrame }) => {
  const { camera, size, gl, invalidate } = useThree();
  const { freeze } = useJourneyFlags();
  const mesh = useRef();
  const offscreen = useRef(null);
  const H = worldHeight(camera.fov, camera.position.z - z);
  const W = H * (size.width / Math.max(1, size.height));

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader,
        uniforms: { uTime: { value: 0 }, uResolution: { value: [1, 1] }, uOpacity: { value: 0 }, ...uniforms() },
        transparent: true,
        depthWrite: false,
      }),
    [fragmentShader, uniforms]
  );
  useEffect(() => () => material.dispose(), [material]);

  // Low tier: the shader moves to an offscreen quad; the plane shows its target.
  useEffect(() => {
    const plane = mesh.current;
    if (scale >= 1 || !plane) return undefined;
    const scene = new Scene();
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.position.z = -0.5;
    scene.add(quad);
    const target = new WebGLRenderTarget(1, 1);
    const display = new MeshBasicMaterial({ map: target.texture, transparent: true, depthWrite: false, toneMapped: false });
    plane.material = display;
    offscreen.current = { scene, quad, target, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1) };
    return () => {
      offscreen.current = null;
      plane.material = material;
      quad.geometry.dispose();
      target.dispose();
      display.dispose();
    };
  }, [scale, material]);

  useFrame((_, dt) => {
    const plane = mesh.current;
    if (!plane || document.hidden) return;
    const off = offscreen.current;
    const u = (off ? off.quad.material : plane.material).uniforms;
    if (!freeze) u.uTime.value += dt;
    u.uResolution.value = [size.width, size.height];
    const opacity = onFrame(u);
    plane.visible = opacity > 0.001;
    if (!plane.visible) return;

    if (off) {
      const ratio = gl.getPixelRatio() * scale;
      const w = Math.max(1, Math.round(size.width * ratio));
      const h = Math.max(1, Math.round(size.height * ratio));
      if (off.target.width !== w || off.target.height !== h) off.target.setSize(w, h);
      u.uOpacity.value = 1;
      const previous = gl.getRenderTarget();
      gl.setRenderTarget(off.target);
      gl.clear();
      gl.render(off.scene, off.camera);
      gl.setRenderTarget(previous);
      plane.material.opacity = opacity;
    } else {
      u.uOpacity.value = opacity;
    }
    if (!freeze) invalidate();
  });

  return (
    <mesh ref={mesh} name={name} position={[0, 0, z]} visible={false} material={material}>
      <planeGeometry args={[W, H]} />
    </mesh>
  );
};

export default ShaderPlane;
