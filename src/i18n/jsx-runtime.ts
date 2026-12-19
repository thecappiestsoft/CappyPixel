/** Nakładka na JSX Reacta: każdy napis w HTML przechodzi przez słownik, więc panele nie muszą o tym pamiętać. */
import * as R from 'react/jsx-runtime';
import type { ElementType, Key } from 'react';
import { trProps } from './tr';

export { Fragment } from 'react/jsx-runtime';
export type { JSX } from 'react/jsx-runtime';
export const jsx = (type: ElementType, props: unknown, key?: Key) => R.jsx(type, trProps(type, props as Record<string, unknown>), key);
export const jsxs = (type: ElementType, props: unknown, key?: Key) => R.jsxs(type, trProps(type, props as Record<string, unknown>), key);
