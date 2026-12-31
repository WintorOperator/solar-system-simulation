/** For the timeline: coming to rest like a good chauffeur: the brake is eased off while the car still rolls, so there is no jolt at the end.
 * v: speed in pixels a second. After dt seconds: the speed that is left, and how far it went. The speed falls with the fourth power of the time that is left, so it truly reaches zero, softly; a plain fading never does and has to be cut off somewhere.
 * ease: how firmly. A swing of 600 pixels a second lasts 4.95 / ease seconds. */
export const brake = (v, dt, ease = 2.4) => { const a = Math.max(0, v) ** .25, b = Math.max(0, a - ease * dt); return { v: b ** 4, went: (a ** 5 - b ** 5) / (5 * ease) }; };
