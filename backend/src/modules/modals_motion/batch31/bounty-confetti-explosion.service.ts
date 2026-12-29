import { randomInt } from 'node:crypto';

function csprngUnit(): number {
  return randomInt(0, 1_000_000) / 1_000_000;
}

export class BountyConfettiExplosionService {
  generateParticles(count: number = 50, colors: string[] = ['#3b82f6', '#10b981', '#f59e0b', '#ec4899']) {
    const safeCount = Math.max(10, Math.min(count, 200));
    const safeColors = colors.length > 0 ? colors : ['#3b82f6'];

    return Array.from({ length: safeCount }, (_, i) => {
      const angle = (Math.PI / 3) + (csprngUnit() * (Math.PI / 3)); // 60 to 120 degrees
      const speed = 5 + csprngUnit() * 8;
      return {
        id: `particle-${i}`,
        vx: Math.cos(angle) * speed * (csprngUnit() > 0.5 ? 1 : -1),
        vy: -Math.sin(angle) * speed,
        size: 4 + csprngUnit() * 4,
        color: safeColors[i % safeColors.length],
        rotation: csprngUnit() * 360,
        decay: 0.92 + csprngUnit() * 0.05
      };
    });
  }

  calculateNextFrame(particle: {
    vx: number;
    vy: number;
    decay: number;
    gravity?: number;
  }) {
    const gravity = particle.gravity ?? 0.35;
    return {
      vx: particle.vx * particle.decay,
      vy: (particle.vy + gravity) * particle.decay
    };
  }
}
