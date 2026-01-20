export type WSEvent<T = unknown> = {
  type: string;
  data: T;
};
