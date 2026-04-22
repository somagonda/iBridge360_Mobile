import type { AppDispatch } from './store';

let _dispatch: AppDispatch | null = null;

export function setGlobalDispatch(dispatch: AppDispatch): void {
  _dispatch = dispatch;
}

export function getGlobalDispatch(): AppDispatch | null {
  return _dispatch;
}
