// The WebGL skyline and the elevated roadway share this off-axis camera.
// At z=0 its projection is the identity, so street markings stay registered.
export const cameraHeight = (p) => 1120 + p.speed * 0.34
export const lean = 0.49
export const lift = (p, h) => (lean * h) / (1 - h / cameraHeight(p))
