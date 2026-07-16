declare global {
  // eslint-disable-next-line no-var
  var __TANG_IMAGERY__: Record<string, string> | undefined
}

/** 单文件包：data URL；开发/外置包：./imagery/{id}.webp */
export function poemImageryUrl(id: number): string {
  const map =
    typeof globalThis !== 'undefined'
      ? (globalThis as typeof globalThis & { __TANG_IMAGERY__?: Record<string, string> })
          .__TANG_IMAGERY__
      : undefined
  const embedded = map?.[String(id)]
  if (embedded) return embedded
  return `./imagery/${id}.webp`
}
