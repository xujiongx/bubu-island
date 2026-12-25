// Call after pose has selected the expression for the current frame. The top
// lip stays on the curved muzzle while the jaw follows this bear's audio only.
export function articulate(rig, level) {
  const { mouth, smile, pout, worry, moveId } = rig;
  const talking = level > 0.045 && !worry?.visible && !pout.visible && moveId !== 6;
  const open = talking ? 0.36 + 0.64 * Math.min(1, level * 1.8) : 1;
  mouth.scale.y = open;
  mouth.position.y = (1 - open) * 0.59;
  if (talking) {
    smile.visible = false;
    mouth.visible = true;
  }
}
