export interface Img { width: number; height: number; data: Uint8Array | Uint8ClampedArray | Float32Array }
export interface Metricas {
  ssimReduzido: number; ssimCheio: number; deltaEMedio: number; deltaEP99: number;
  cromaA: number; cromaB: number; variacaoCroma: number; claroA: number; claroB: number; variacaoClaro: number;
}
export interface Tolerancias { ssimMin: number; deltaEMedioMax: number; deltaEP99Max: number; croma: number; claroMax: number }
export const TOLERANCIAS: Tolerancias;
export function reduz(img: Img, fator?: number): Img;
export function ssim(a: Img, b: Img): number;
export function rgbParaLab(r: number, g: number, b: number): [number, number, number];
export function deltaE2000(l1: number[], l2: number[]): number;
export function metricas(a: Img, b: Img, fator?: number): Metricas;
export const CRITERIOS: string[];
export function aprova(criterio: string, okPixel: boolean, okPercepcao: boolean): boolean;
export function veredito(m: Metricas, tol?: Tolerancias): { ok: boolean; motivos: string[] };
