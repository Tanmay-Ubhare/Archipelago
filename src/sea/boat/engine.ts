import { chrome, graphite, group, orange, Parts, type Point, type Workshop } from './parts'

// A soft-shouldered cowling, narrower at the mounting bracket and upper vent.
function cowl(y: number, halfWidth: number, depth: number): Point[] {
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.53
  return Array.from({ length: 21 }, (_, i) => {
    const angle = 2 * Math.PI * i / 20
    const z = depth * round(Math.sin(angle))
    return [halfWidth * round(Math.cos(angle)), y - z * 0.095, 0.411 + z]
  })
}

export function createEngine(shop: Workshop) {
  const bracket = new Parts(shop)
  for (const side of [-1, 1]) {
    const x = side * 0.147
    bracket.block([x, 0.41, 2.42], [0.072, 0.396, 0.163], 0.025, graphite, 'steel')
    bracket.rod([x, 0.341, 2.446], [x * 0.38, 0.32, 2.574], 0.04)
  }
  bracket.rod([-0.199, 0.515, 2.466], [0.199, 0.515, 2.466], 0.044)
  const mount = bracket.build('Transom mount')
  const pivot = group('Engine pivot', [0, 0.46, 2.441])
  mount.add(pivot)

  const engine = new Parts(shop)
  const profiles = [
    cowl(0.026, 0.187, 0.22), cowl(0.09, 0.24, 0.278),
    cowl(0.147, 0.251, 0.292), cowl(0.164, 0.251, 0.292),
    cowl(0.19, 0.258, 0.303), cowl(0.246, 0.258, 0.303),
    cowl(0.447, 0.246, 0.285), cowl(0.512, 0.214, 0.246), cowl(0.533, 0.175, 0.21),
  ]
  const colors = [graphite, 0x3b4a50, 0x101d24, 0x45555b, orange, graphite, 0x293d48, 0x354956]
  colors.forEach((color, i) => engine.strip(profiles[i], profiles[i + 1], color, 'enamel'))
  engine.panel(profiles[0].slice(0, -1), graphite, 'enamel')
  engine.panel(profiles.at(-1)!.slice(0, -1).reverse(), 0x354956, 'enamel')
  for (let i = 0; i < 4; i++) {
    engine.block([0, 0.261 + i * 0.036, 0.706 - i * 0.003], [0.238, 0.019, 0.033],
      0.008, 0x101b21, 'rubber')
  }
  for (const side of [-1, 1]) {
    engine.block([0.249 * side, 0.328, 0.407], [0.016, 0.029, 0.206], 0.007, chrome, 'steel', [-0.15, 0, 0])
  }
  engine.rod([0, -0.1, 0.06], [0, 0.126, 0.225], 0.096, graphite, 'steel')
  engine.oval([0, -0.017, 0.382], [0.182, 0.179, 0.212], graphite, 'steel')
  engine.block([0, -0.39, 0.351], [0.155, 0.72, 0.245], 0.07, 0x344753, 'steel', [0.082, 0, 0])
  engine.block([0, -0.55, 0.384], [0.334, 0.036, 0.463], 0.017, graphite, 'steel')
  engine.oval([0, -0.758, 0.338], [0.09, 0.09, 0.218], graphite, 'steel')
  engine.rod([0, -0.758, 0.471], [0, -0.758, 0.594], 0.049)
  const housing = engine.build('Outboard')
  pivot.add(housing)

  const rotor = new Parts(shop)
  rotor.rod([0, 0, -0.051], [0, 0, 0.063], 0.056, 0xafa68d)
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * Math.PI / 3
    const blade = (r: number, sweep: number, depth: number): Point =>
      [Math.sin(a + sweep) * r, Math.cos(a + sweep) * r, depth]
    const edgeA = [blade(0.04, -0.1, -0.024), blade(0.14, -0.28, -0.018), blade(0.183, 0.07, 0)]
    const edgeB = [blade(0.04, 0.45, 0.023), blade(0.14, 0.53, 0.026), blade(0.171, 0.4, 0.015)]
    rotor.strip(edgeA, edgeB, 0xc1b08c, 'steel')
    rotor.strip(edgeB, edgeA, 0xb6a98c, 'steel')
  }
  const propeller = rotor.build('Propeller', [0, -0.758, 0.572])
  housing.add(propeller)
  return { mount, pivot, housing, propeller }
}
