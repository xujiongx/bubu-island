import assert from 'node:assert/strict';
import test from 'node:test';
import { ShaderLib } from 'three';
import { Sculpture } from '../../src/render/art.js';
import { cottage } from '../../src/world/hamlet.js';
import { houses } from '../../src/features/houses/doors.js';
import { dampness, drySurface, finish, weatheredSurface } from '../../src/world/surfaces.js';

test('grain follows a rotated board and raw faces keep their place in the merged mesh', () => {
  const board = new Sculpture();
  board.finish = finish.wood;
  board.part('box', 0x955a34, 0, 0, 0, 2, 0.1, 0.4, 0, 0, Math.PI / 2);
  const boundary = board.pos.length / 3;
  board.pos.push(0, 0, 0, 1, 0, 0, 0, 1, 0);
  for (let i = 0; i < 3; i++) {
    board.norm.push(0, 0, 1);
    board.col.push(1, 1, 1);
  }
  board.idx.push(boundary, boundary + 1, boundary + 2);
  board.finish = finish.metal;
  board.part('disc', 0x644440, 0, 0, 0.2, 0.043, 0.012, 0.043);
  const { position, normal, surface } = board.geo().attributes;
  assert.equal(surface.count, position.count);
  const offsets = [];
  for (let i = 0; i < boundary; i++) {
    assert.equal(surface.getZ(i) < 0, Math.abs(normal.getY(i)) > 0.99);
    if (surface.getZ(i) > 0) offsets.push(surface.getX(i) - position.getY(i));
  }
  assert.ok(offsets.length && Math.max(...offsets) - Math.min(...offsets) < 1e-5);
  for (let i = boundary; i < boundary + 3; i++) assert.equal(surface.getZ(i), 0);
  assert.notEqual(surface.getW(boundary + 3), surface.getW(0));
  assert.equal(new Sculpture().part('peb', 0xffffff, 0, 0, 0, 1).geo().attributes.surface, undefined);
});

test('the indoor finish shares the tile but stays dry and the cottage keeps its lit windows', () => {
  const compile = (apply) => {
    const shader = { ...ShaderLib.lambert, uniforms: {} };
    apply(shader);
    return shader.uniforms;
  };
  const room = compile(drySurface),
    outdoor = compile(weatheredSurface);
  assert.ok(outdoor.grainTile.value.isDataTexture);
  assert.equal(room.grainTile, outdoor.grainTile);
  assert.equal(outdoor.dampness, dampness);
  assert.equal(room.dampness, undefined);
  const facade = cottage(
    0,
    houses.find((h) => h.id === 'bakery'),
  ).children.find((m) => m.geometry.attributes.lit);
  const { position, surface, lit } = facade.geometry.attributes;
  assert.equal(position.count, surface.count);
  assert.equal(lit.count, position.count);
  assert.ok(lit.array.some((value) => value > 0));
  assert.ok(surface.array.every(Number.isFinite));
  assert.equal(compile(facade.material.onBeforeCompile).dampness, dampness);
});
