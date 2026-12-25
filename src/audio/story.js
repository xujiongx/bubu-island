// The recording script and the mission panel share the same text. A changed
// line must use the narrator until a matching take has been generated.
export function story(stage, jars) {
  return [
    `漂流瓶里有一张字条：“布布，我被泡泡困在星贝岛了！累计收集 ${jars} 罐蜂蜜就能来救我，换成金币也算哦。——一二宝”`,
    '蜂蜜号已经准备好啦！去风铃岛东北岸的蜂蜜码头，在木栈桥尽头登船，出发去救一二宝。',
    '一二宝在星星拱门旁边！走到泡泡前，让蜂蜜的甜香飘进去，魔法就会消失。',
    '布布，谢谢你来救我！星星拱门下的传送阵亮了。我们去风铃镇找风铃，还是去白松雪山滑雪呀？',
  ][stage];
}
