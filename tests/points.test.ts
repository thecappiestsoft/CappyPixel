import { expect, it } from 'vitest';
import { parsePoints } from '../src/core/points';

it('czyta punkty i grupy', () => {
  expect(parsePoints('2,3 10,3; 4 4 8 8')).toEqual([[[2, 3], [10, 3]], [[4, 4], [8, 8]]]);
  expect(parsePoints('(0,0) (5,5)')).toEqual([[[0, 0], [5, 5]]]);
  expect(parsePoints('1,2;')).toEqual([[[1, 2]]]);
});
it('odrzuca niepełne i błędne dane', () => { for (const t of ['', '1', '1,2 3', 'abc', '1,2 a']) expect(parsePoints(t), t).toBeNull(); });
