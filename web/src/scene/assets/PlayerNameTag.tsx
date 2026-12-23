import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { RoleId } from '../../types/game';

const ROLE_CHAR: Record<RoleId, string> = {
  1: 'S',
  2: 'V',
  3: 'D',
};

/**
 * Lightweight billboarded canvas sprite showing a remote friend's callsign & role color.
 * Zero DOM overlays, zero useFrame allocations.
 */
export function PlayerNameTag({
  name,
  role,
  color = '#38bdf8',
  y = 4.6,
}: {
  name: string;
  role: RoleId;
  color?: string;
  y?: number;
}) {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 256, 64);

    // Dark flat hairline pill
    ctx.fillStyle = 'rgba(9, 16, 29, 0.88)';
    ctx.fillRect(8, 12, 240, 40);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 12, 240, 40);

    // Color role badge square on left
    ctx.fillStyle = color;
    ctx.fillRect(14, 18, 28, 28);
    ctx.fillStyle = '#060b16';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ROLE_CHAR[role] || 'V', 28, 33);

    // Player name
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label = name.length > 14 ? `${name.slice(0, 13)}…` : name;
    ctx.fillText(label, 52, 33);

    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [name, role, color]);

  useEffect(() => {
    return () => tex.dispose();
  }, [tex]);

  return (
    <sprite position={[0, y, 0]} scale={[4.4, 1.1, 1]}>
      <spriteMaterial map={tex} transparent depthTest={false} sizeAttenuation />
    </sprite>
  );
}
