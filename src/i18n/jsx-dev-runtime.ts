import * as R from 'react/jsx-dev-runtime';
import type { ElementType } from 'react';
import { trProps } from './tr';

export { Fragment } from 'react/jsx-dev-runtime';
export type { JSX } from 'react/jsx-dev-runtime';
const dev = (R as unknown as { jsxDEV: (type: ElementType, props: unknown, ...rest: unknown[]) => unknown }).jsxDEV;
export const jsxDEV = (type: ElementType, props: unknown, ...rest: unknown[]) => dev(type, trProps(type, props as Record<string, unknown>), ...rest);
