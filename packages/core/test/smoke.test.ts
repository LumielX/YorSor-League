import { CORE_VERSION } from '../src/index';

it('core loads', () => {
  expect(CORE_VERSION).toBe('0.1.0');
});
