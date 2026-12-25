import { colors, defaultLooks, labels, palette } from '../../characters/looks.js';

export const actors = ['yier', 'bubu'];
export const swatches = ['草莓粉', '蜂蜜黄', '薄荷绿', '晴空蓝', '紫丁香', '樱桃红', '可可棕'];
const valid = (index, list) => Number.isInteger(index) && index >= 0 && index < list.length;

// Copy every slot. An invalid accessory must not erase the other bear's outfit or quest progress.
export function copyLooks(record) {
  const result = {};
  for (const key of actors) {
    const choices = record?.[key];
    result[key] = labels.map((items, slot) => {
      const choice = Array.isArray(choices) && choices[slot];
      if (!Array.isArray(choice) || !valid(choice[0], items)) return [...defaultLooks[key][slot]];
      const [item, color] = choice;
      return [item, valid(color, palette) ? color : colors[slot][item]];
    });
  }
  return result;
}

export function randomLook() {
  return labels.map((items, slot) => {
    const first = slot === 2 ? 0 : 1;
    const item = first + Math.floor(Math.random() * (items.length - first));
    return [item, Math.floor(Math.random() * palette.length)];
  });
}

export const sets = [
  { name: '樱花祭', items: [6, 6, 6] },
  { name: '晚安云朵', items: [7, 7, 7] },
  { name: '棒球小将', items: [8, 8, 8] },
  { name: '小侦探', items: [9, 9, 9] },
  { name: '面包师', items: [10, 10, 10] },
  { name: '星月精灵', items: [11, 11, 11] },
];
export const currentSet = (choices) =>
  sets.findIndex(({ items }) => items.every((id, k) => id === choices[k][0]));
export const wearSet = ({ items }) => items.map((id, k) => [id, colors[k][id]]);
