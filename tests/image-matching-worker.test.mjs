import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

test('the image worker distinguishes similar targets and defers ambiguous matches', () => {
  let response;
  const worker = vm.createContext({postMessage: message => {response = message;}});
  vm.runInContext(readFileSync(new URL('../site/vendor/mindar/image-matching-worker.js', import.meta.url), 'utf8'), worker);
  const send = data => worker.onmessage({data});
  let seed = 1503;
  function descriptorWord() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed;
  }
  const points = Array.from({length: 48}, (_, i) => ({
    maxima: true, x: 25 + (i % 8) * 33 + i % 5, y: 26 + Math.floor(i / 8) * 37 + i % 7,
    scale: 4, angle: 0, descriptors: Array.from({length: 21}, descriptorWord),
  }));
  function frame(maximaPoints) {
    const leaf = points => ({rootNode: {leaf: true, pointIndexes: points.map((_, i) => i)}});
    return {width: 300, height: 260, scale: 1, maximaPoints, minimaPoints: [],
      maximaPointsCluster: leaf(maximaPoints), minimaPointsCluster: leaf([])};
  }
  // Both targets have the same layout. Only the second has all the visible landmarks.
  send({type: 'setup', matchingDataList: [[frame(points.slice(0, 24))], [frame(points)]],
    inputWidth: 360, inputHeight: 300, projectionTransform: [[350, 0, 180], [0, 350, 150], [0, 0, 1]]});
  function match(indices, visible) {
    send({type: 'match', targetIndexes: indices,
      featurePoints: visible.map(p => ({...p, x: p.x + 20, y: p.y + 14}))});
    return response.targetIndex;
  }
  assert.equal(match([0, 1], points), 0);
  send({type: 'setMatchGroups', entries: [[0, 'game'], [1, 'game']]});
  assert.equal(match([0, 1], points), 1);
  assert.equal(match([0, 1], points.slice(0, 24)), -1);
  assert.equal(match([1], points), 1);
});
