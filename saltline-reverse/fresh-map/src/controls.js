import * as THREE from 'three';

/** FPS controller nhỏ tự viết: không dùng input/player của Saltline. */
export function createControls(canvas, camera, colliders, spawn) {
  const keys = new Set();
  const pos = spawn.clone();
  const radius = .35, height = 1.7;
  let yaw = -Math.PI / 2, pitch = 0, vy = 0, onGround = false;
  let lookX = 0, lookY = 0;

  addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('click', () => canvas.requestPointerLock());
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    lookX += e.movementX * .0021;
    lookY += e.movementY * .0021;
  });

  const blocked = (x, y, z) => colliders.some((b) =>
    x + radius > b.min.x && x - radius < b.max.x &&
    z + radius > b.min.z && z - radius < b.max.z &&
    y + height > b.min.y && y < b.max.y);

  function update(dt) {
    yaw -= lookX; pitch = Math.max(-1.5, Math.min(1.5, pitch - lookY));
    lookX = lookY = 0;

    const fwd = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
    const side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const crouch = keys.has('KeyC') || keys.has('ControlLeft');
    const speed = crouch ? 1.9 : sprint ? 6.4 : 3.8;

    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = (fx * fwd + rx * side) * speed * dt;
    let dz = (fz * fwd + rz * side) * speed * dt;

    if (!blocked(pos.x + dx, pos.y, pos.z)) pos.x += dx;
    if (!blocked(pos.x, pos.y, pos.z + dz)) pos.z += dz;

    vy -= 21 * dt;
    if (onGround && keys.has('Space')) { vy = Math.sqrt(2 * 21 * 1); onGround = false; }
    const ny = pos.y + vy * dt;
    if (blocked(pos.x, ny, pos.z)) { vy = 0; onGround = true; }
    else { pos.y = ny; onGround = false; }
    if (pos.y < 0) { pos.y = 0; vy = 0; onGround = true; }

    // pos = chân; camera = mắt. Nếu không, người chơi đứng ngang mặt đất.
    camera.position.set(pos.x, pos.y + (crouch ? 1.15 : 1.7), pos.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    return { pos, yaw, onGround, speed: fwd || side ? speed : 0 };
  }

  return { update, state: () => ({ pos, yaw, onGround }), teleport: (v) => pos.copy(v) };
}
