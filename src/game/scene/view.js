import { Vector3 } from 'three';
import { CAMERA } from '../lib/flight';

const DEG = Math.PI / 180;
/** How much bigger than the view the full-screen planes are, for the camera's sway and shake. */
export const SCREEN_MARGIN = 1.15;
const ahead = new Vector3();

/** Keeps a full-screen plane `distance` ahead of the camera, facing it. */
export const pinToCamera = (mesh, camera, distance) => {
  ahead.set(0, 0, -distance).applyQuaternion(camera.quaternion).add(camera.position);
  mesh.position.copy(ahead);
  mesh.quaternion.copy(camera.quaternion);
};

/** Width and height of the view at `distance`, with a margin for the camera's sway. */
export const viewSize = (distance, aspect) => {
  const h = 2 * distance * Math.tan((CAMERA.fov * DEG) / 2) * SCREEN_MARGIN;
  return [h * aspect, h];
};
