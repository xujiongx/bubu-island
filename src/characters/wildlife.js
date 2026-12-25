import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { coat, fringe, vane, butterflyWing } from './plumage.js';

// One geometry per moving part, shared by all animals of the same color.
const parts = new Map();
const sides = [-1, 1];
const { sin, cos } = Math;

function part(parent, key, build) {
  if (!parts.has(key)) {
    const pieces = [];
    function oval(color, x, y, z, w, h = w, d = w, rx = 0, rz = 0, ry = 0, n = 8) {
      const fluffy =
        /^(rabbit|bunny|ear|duckling)/.test(key) &&
        Math.min(h, w, d) > 0.032 &&
        Math.max(h, w, d) > 0.068 &&
        color !== 0xff971b &&
        color !== 0xe1681d;
      if (fluffy) n = Math.max(n, Math.max(h, w, d) > 0.16 ? 23 : 13);
      const g = new THREE.SphereGeometry(1, n, Math.max(5, Math.round(n * 0.67)));
      g.scale(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
      g.deleteAttribute('uv');
      const rgb = new THREE.Color(color);
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) {
        const up = g.attributes.normal.getY(i / 3);
        const f = (0.92 + 0.11 * up) * (fluffy ? 0.96 + 0.052 * sin(i * 156.22) : 1);
        colors[i] = rgb.r * f;
        colors[i + 1] = rgb.g * f;
        colors[i + 2] = rgb.b * f;
      }
      if (fluffy)
        pieces.push(fringe(g, color, Math.round((w + h + d) * 420), key.startsWith('ear') ? 0.011 : 0.016));
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      pieces.push(g);
    }
    build(oval, pieces);
    parts.set(key, mergeGeometries(pieces));
  }
  const mesh = new THREE.Mesh(parts.get(key), coat);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function animal(species, name, pose) {
  const root = new THREE.Group();
  root.name = name;
  root.userData.species = species;
  root.userData.update = pose;
  return root;
}

export function duck(baby = false) {
  const root = animal(baby ? 'duckling' : 'duck', baby ? '小鸭' : '白鸭', (t, dip, paddle, rest) => {
    body.position.y = 0.018 * sin(2.9 * t);
    body.rotation.x = 0.045 * sin(2.2 * t) + 0.25 * dip;
    body.rotation.z = (0.024 + 0.05 * paddle) * cos((baby ? 10 : 8) * t);
    head.rotation.x = 0.065 * sin(3 * t) + dip * 0.94;
    head.rotation.y = 0.33 * sin(1.6 * t) * cos(0.66 * t) + 2.4 * rest;
    head.position.y = 0.34 - 0.095 * rest;
    head.scale.y = 1 - 0.042 * rest;
    feet.forEach((leg, i) => {
      const phase = t * (baby ? 10 : 7) + Math.PI * i;
      leg.rotation.x = 0.46 + paddle * 0.89 * sin(phase);
      leg.position.y = -0.04 + 0.056 * paddle * cos(phase);
    });
  });
  const white = baby ? 0xffcf4b : 0xfff7df;
  const cream = baby ? 0xffe77b : 0xfffdf4;
  const key = baby ? 'duckling' : 'duck';
  const body = part(root, key, (oval, pieces) => {
    if (!baby)
      for (const side of sides) {
        for (let j = 0; j < 8; j++) {
          const f = j / 7;
          pieces.push(
            vane(
              side * (0.25 + 0.074 * sin(f * Math.PI)),
              0.067 + 0.215 * f,
              0.049 - 0.063 * f,
              side * (-0.123 + 0.044 * f),
              0.105,
              -0.51 + 0.17 * f,
              0.044,
              j % 2 ? 0xfff6e6 : 0xe4d5bc,
              side * 1.32,
            ),
          );
        }
        for (let j = 0; j < 4; j++)
          pieces.push(
            vane(
              0.027 * j * side,
              0.15,
              -0.245,
              side * 0.053,
              0.176 - 0.021 * j,
              -0.397 + 0.042 * j,
              0.047,
              cream,
            ),
          );
      }
    oval(white, 0, 0.118, -0.025, 0.296, 0.237, 0.437, 0, 0, 0, 14);
    oval(white, 0, 0.22, -0.37, 0.146, 0.102, 0.213, 0.51);
    for (const s of sides) {
      oval(cream, s * 0.225, 0.155, -0.092, 0.104, 0.135, 0.313, 0.25, 0, 0.22 * s, 12);
      oval(cream, s * 0.19, 0.19, -0.318, 0.074, 0.061, 0.126, 0.28, 0, 0.27 * s);
    }
  });
  if (baby) body.scale.setScalar(0.62);
  const head = part(body, key + '-head', (oval) => {
    oval(cream, 0, 0.136, 0.035, 0.222, 0.211, 0.213, 0, 0, 0, 23);
    oval(0xe1681d, 0, 0.055, 0.244, 0.112, 0.034, 0.105, 0.09);
    oval(0xff971b, 0, 0.084, 0.243, 0.123, 0.041, 0.121, 0.04, 0, 0, 12);
    for (const s of sides) {
      oval(0xa14e1a, 0.036 * s, 0.121, 0.284, 0.012, 0.006, 0.018, 0.19);
      oval(0x382625, 0.135 * s, 0.152, 0.198, 0.027, 0.035, 0.026);
      oval(0xffffff, 0.136 * s - 0.006, 0.166, 0.218, 0.009, 0.009, 0.009);
      oval(0xffaa81, 0.161 * s, 0.093, 0.176, 0.04, 0.017, 0.013, 0, 0, 0.79 * s);
    }
    oval(white, 0.013, 0.324, -0.024, 0.045, 0.04, 0.105, 0.53, 0, 0.24);
  });
  head.position.set(0, 0.34, 0.201);
  const feet = sides.map((side) => {
    const foot = part(body, 'duck-foot', (oval) => {
      oval(0xcb6019, 0, -0.057, 0, 0.022, 0.086, 0.021);
      oval(0xee8a23, 0, -0.148, 0.078, 0.073, 0.019, 0.121);
      for (let j = -1; j <= 1; j++)
        oval(0xdd7018, j * 0.047, -0.143, 0.122, 0.014, 0.014, 0.1, 0, 0, j * 0.41);
    });
    foot.position.set(0.145 * side, 0, -0.081);
    return foot;
  });
  return root;
}

const fur = [
  [0xfff3d9, 0xfffdf3, 0xf7a89e],
  [0x9f999c, 0xfff6e7, 0xe9919b],
  [0xd78c54, 0xffe7bf, 0xffac8c],
];

export function rabbit(variant = 0) {
  const [base, light, pink] = fur[variant % fur.length];
  const ears = [];
  const root = animal('rabbit', '草地兔', (t, hop, alert, rest) => {
    const sniff = Math.max(0, cos(1.35 * t)) ** 3 * (1 - alert) * (1 - hop) * (1 - rest);
    body.scale.y = 1 + 0.016 * sin(4.4 * t) - 0.23 * sniff + 0.11 * alert - 0.24 * rest;
    body.rotation.x = 0.38 * sniff + 0.36 * hop;
    feet.rotation.x = hop * 0.8;
    feet.position.z = -hop * 0.16;
    head.rotation.y = sin(1.7 * t) * 0.42 * (1 - alert);
    head.rotation.x = 0.67 * sniff + 0.06 * sin(17 * t) * sniff + 0.38 * rest - 0.26 * hop;
    head.rotation.z = 0.085 * sin(2.3 * t);
    eyes.scale.y = Math.max(0.08, Math.min(1, Math.abs(sin(t * 1.13)) * 18) * (1 - 0.92 * rest));
    muzzle.position.y = 0.0026 * sin(23 * t) * (0.22 + sniff);
    muzzle.scale.x = 1 + 0.045 * sin(23 * t);
    for (let i = 0; i < 2; i++) {
      const twitch = Math.max(0, sin(2.2 * t + i)) ** 9;
      ears[i].rotation.z = -sides[i] * (0.17 + 0.22 * twitch + i * 0.08);
      ears[i].rotation.x =
        -0.22 - 0.7 * sniff + 0.14 * sin(t * 17) * twitch + 0.19 * alert - 1.42 * rest - 0.95 * hop;
    }
  });
  const body = part(root, 'rabbit' + base, (oval) => {
    oval(base, 0, 0.225, -0.044, 0.192, 0.226, 0.219, 0.24, 0, 0, 12);
    oval(light, 0, 0.225, 0.092, 0.145, 0.169, 0.087);
    oval(light, 0, 0.167, -0.267, 0.099, 0.093, 0.098);
    for (const s of sides) {
      oval(base, 0.125 * s, 0.136, -0.087, 0.109, 0.134, 0.158);
      oval(base, 0.082 * s, 0.145, 0.129, 0.061, 0.131, 0.066, -0.19, 0.13 * s);
      oval(light, 0.093 * s, 0.048, 0.173, 0.064, 0.049, 0.083);
    }
  });
  const feet = part(body, 'rabbit-feet' + light, (oval) => {
    for (const s of sides) {
      oval(light, 0.157 * s, 0.046, -0.002, 0.064, 0.047, 0.128, 0, 0, 0.3 * s);
      for (let j = -1; j <= 1; j++) oval(light, 0.18 * s + j * 0.029, 0.035, 0.096, 0.021, 0.028, 0.039);
    }
  });
  const head = part(body, 'bunny-head' + base, (oval) => {
    oval(base, 0, 0.104, 0.028, 0.211, 0.175, 0.194, 0, 0, 0, 14);
    for (const s of sides) {
      oval(light, 0.044 * s, 0.049, 0.194, 0.077, 0.06, 0.049);
      oval(pink, 0.151 * s, 0.074, 0.161, 0.035, 0.02, 0.012, 0, 0, 0.75 * s);
      oval(light, 0.117 * s, 0.165, 0.173, 0.024, 0.006, 0.006, 0, 0.52 * s, -0.11 * s);
    }
  });
  const eyes = part(head, 'rabbit-eyes', (oval) => {
    for (const s of sides) {
      oval(0x79523b, 0.119 * s, 0, 0.18, 0.029, 0.036, 0.029);
      oval(0x29191e, 0.119 * s, 0.003, 0.185, 0.026, 0.032, 0.026);
      oval(0xffffff, 0.119 * s - 0.009, 0.017, 0.207, 0.009);
      oval(0xc5cdee, 0.119 * s + 0.008, -0.009, 0.21, 0.003);
    }
  });
  eyes.position.y = 0.119;
  const muzzle = part(head, 'rabbit-nose', (oval) => {
    oval(0xc06560, 0, 0.081, 0.235, 0.024, 0.017, 0.016);
    for (const s of sides) {
      oval(0x713d32, 0.012 * s, 0.051, 0.242, 0.017, 0.0023, 0.0019, 0, 0.13 * s, 0.39 * s);
      for (let i = 0; i < 3; i++) {
        const dy = i - 1;
        oval(
          0x9e8172,
          0.146 * s,
          0.058 + dy * 0.023,
          0.227,
          0.104,
          0.00093,
          0.00088,
          0,
          0.105 * s,
          dy * 0.167 * s,
          8,
        );
        oval(0x957755, 0.069 * s, 0.06 + dy * 0.009, 0.241, 0.003);
      }
    }
  });
  head.position.set(0, 0.368, 0.05);
  for (const s of sides) {
    const ear = part(head, 'ear' + base, (oval) => {
      oval(base, 0, 0.146, 0, 0.061, 0.193, 0.056, 0, 0, 0, 10);
      oval(pink, 0, 0.146, 0.032, 0.037, 0.147, 0.031);
      oval(0xf7c1aa, 0.004, 0.139, 0.054, 0.012, 0.094, 0.011, 0, -0.13);
    });
    ear.position.set(s * 0.079, 0.217, -0.008);
    ears.push(ear);
  }
  return root;
}

const wingColors = [
  [0xff9915, 0xffe52b, 0x773520],
  [0x23caff, 0x58f9df, 0x293284],
  [0xfe65a4, 0xffbbd7, 0x8a335d],
];

export function butterfly(variant = 0) {
  const [tip, base, edge] = wingColors[variant % wingColors.length];
  const wings = [];
  const root = animal('butterfly', '蝴蝶', (t, flight) => {
    const fold =
      (0.43 + 0.87 * sin(28 * t + sin(4 * t))) * flight + (1.27 + 0.12 * sin(3 * t)) * (1 - flight);
    body.rotation.z = 0.25 * cos(3 * t) * flight;
    wings[0].rotation.z = -fold;
    wings[1].rotation.z = fold;
  });
  const body = part(root, 'butterfly', (oval) => {
    oval(0x462536, 0, 0, 0, 0.012, 0.015, 0.065, 0, 0, 0, 6);
    for (const s of sides) {
      oval(0x462536, 0.014 * s, 0.014, 0.08, 0.002, 0.002, 0.036, -0.46, 0, s * 0.45, 6);
      oval(0x462536, 0.027 * s, 0.029, 0.108, 0.005, 0.005, 0.005, 0, 0, 0, 6);
    }
  });
  for (const s of sides) {
    const wing = part(body, 'wing' + tip, (_, pieces) => pieces.push(butterflyWing(tip, base, edge)));
    wing.scale.x = s;
    wings.push(wing);
  }
  return root;
}

// Cross-sections from the shoulder to the swept, dark tip of a gull's wing.
function gullWing() {
  const sections = [
    [0, 0, -0.02, 0.047, 0.118, 0xe6ecf0],
    [0.253, 0.085, 0.002, 0.036, 0.105, 0xd6e2eb],
    [0.374, 0.096, 0.008, 0.024, 0.091, 0xd6e2eb],
    [0.502, 0.061, -0.027, 0.018, 0.079, 0xe7ecef],
    [0.528, 0.055, -0.039, 0.017, 0.076, 0x405067],
    [0.648, 0.018, -0.102, 0.012, 0.058, 0x293853],
    [0.739, 0.01, -0.19, 0.002, 0.003, 0x293853],
  ];
  const points = [],
    colors = [],
    triangles = [];
  const steps = 8;
  for (const [x, y, z, h, d, color] of sections) {
    const start = points.length / 3;
    const c = new THREE.Color(color);
    for (let i = 0; i < steps; i++) {
      const a = (i * Math.PI * 2) / steps;
      points.push(x, y + h * cos(a), z + d * sin(a));
      colors.push(c.r, c.g, c.b);
      if (!start) continue;
      const j = start + i,
        k = start + ((i + 1) % steps);
      triangles.push(j - steps, k - steps, j, j, k - steps, k);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  return shape;
}

export function gull() {
  const wings = [];
  const root = animal('gull', '海鸥', (t, flap, rest) => {
    const beat = 0.05 + 0.065 * cos(2 * t) + 0.57 * sin(12 * t) * flap;
    body.rotation.z = 0.06 * sin(1.47 * t);
    wings[0].rotation.y = -1.29 * rest;
    wings[1].rotation.y = 1.29 * rest;
    wings[0].rotation.z = -beat;
    wings[1].rotation.z = beat;
  });
  const body = part(root, 'gull', (oval) => {
    oval(0xffffff, 0, 0, -0.012, 0.108, 0.094, 0.285, -0.07, 0, 0, 10);
    oval(0xffffff, 0, 0.052, 0.196, 0.081, 0.076, 0.107);
    oval(0xffaa1b, 0, 0.035, 0.304, 0.034, 0.026, 0.077, 0.09);
    for (const s of sides) {
      oval(0x263141, 0.072 * s, 0.059, 0.23, 0.013, 0.013, 0.013, 0, 0, 0, 6);
      oval(0xf2f3f4, 0.037 * s, 0.009, -0.29, 0.069, 0.021, 0.15, 0.17, 0, -0.29 * s);
    }
  });
  for (const s of sides) {
    const wing = part(body, 'gull-wing', (_, pieces) => {
      pieces.push(gullWing());
      for (let i = 0; i < 13; i++) {
        const f = i / 12;
        pieces.push(
          vane(
            0.05 + 0.45 * f,
            0.004 + 0.091 * sin(2.55 * f),
            -0.025,
            0.046 + 0.179 * f * f,
            -0.016 - 0.037 * f,
            -0.14 - 0.058 * f,
            0.035,
            i < 10 ? 0xd4e2ee : 0x384866,
          ),
        );
      }
    });
    wing.position.set(0.068 * s, 0.035, 0.014);
    wing.scale.x = s;
    wings.push(wing);
  }
  return root;
}
