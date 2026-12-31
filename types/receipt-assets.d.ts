declare module "*.wasm" {
  const module: WebAssembly.Module;
  export default module;
}

declare module "*.wasm?module" {
  const module: WebAssembly.Module;
  export default module;
}

declare module "*.bin" {
  const contents: ArrayBuffer;
  export default contents;
}

declare module "@shuding/opentype.js" {
  export interface Font {
    getAdvanceWidth(text: string, fontSize: number): number;
    getPath(text: string, x: number, y: number, fontSize: number): {
      toPathData(decimalPlaces?: number): string;
    };
  }
  export function parse(buffer: ArrayBuffer | Uint8Array): Font;
}

