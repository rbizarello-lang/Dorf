import { tempests } from '../render/boardClarity';
import { AR } from '../render/front';
import type { PassingWeather } from '../render/skyPalette';
import type { OwnWeather } from '../themes/types';

// Clima tocável: cada toque faz passar o próximo; efeito passageiro, fora do save. O clima do lugar (`Theme.ownWeather`) vem
// primeiro, a tempestade logo depois da chuva, e a nevasca toma o lugar da neve e da tempestade.
export function weatherOrder(own?: OwnWeather, fronts = AR.has('frente'), storms = tempests): PassingWeather[] {
  if (!fronts) return ['rain', 'snow', 'sun'];
  if (own?.kind === 'blizzard') return ['blizzard', 'rain', 'sun'];
  return [...(own ? [own.kind] : []), 'rain', ...(storms ? (['storm'] as const) : []), 'snow', 'sun'];
}
export const WEATHER_LABEL: Record<PassingWeather | 'none', string> = { none: '', rain: 'Chuva', storm: 'Tempestade', snow: 'Neve', sun: 'Sol', blizzard: 'Nevasca', sand: 'Areia', fog: 'Neblina' };
export const WEATHER_ICON: Record<PassingWeather | 'none', string> = { none: '☂', rain: '☂', storm: '☈', snow: '❄', sun: '☀', blizzard: '❆', sand: '〰', fog: '≋' };
