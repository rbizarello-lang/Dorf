import { AR } from '../render/front';
import type { PassingWeather } from '../render/skyPalette';
import type { OwnWeather } from '../themes/types';

// Clima tocável: cada toque faz passar o próximo; efeito passageiro, fora do save. O clima do lugar (`Theme.ownWeather`) vem
// primeiro, e a nevasca toma o lugar da neve.
export function weatherOrder(own?: OwnWeather, fronts = AR.has('frente')): PassingWeather[] {
  if (!own || !fronts) return ['rain', 'snow', 'sun'];
  return own.kind === 'blizzard' ? ['blizzard', 'rain', 'sun'] : [own.kind, 'rain', 'snow', 'sun'];
}
export const WEATHER_LABEL: Record<PassingWeather | 'none', string> = { none: '', rain: 'Chuva', snow: 'Neve', sun: 'Sol', blizzard: 'Nevasca', sand: 'Areia', fog: 'Neblina' };
export const WEATHER_ICON: Record<PassingWeather | 'none', string> = { none: '☂', rain: '☂', snow: '❄', sun: '☀', blizzard: '❆', sand: '〰', fog: '≋' };
