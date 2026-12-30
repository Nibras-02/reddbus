import { BusKind } from '../../core/models';
import { IconName } from '../../shared/icons';

export const busType = (bus: { kind: BusKind; ac: boolean }): string => {
  const kind = { sleeper: 'Sleeper', seater: 'Seater', semi: 'Semi sleeper' }[bus.kind];
  return `${bus.ac ? 'AC' : 'Non AC'} ${kind}`;
};

export const AMENITIES: Record<string, { icon: IconName; name: string }> = {
  wifi: { icon: 'wifi', name: 'WiFi' },
  charging: { icon: 'plug', name: 'Charging point' },
  blanket: { icon: 'bed', name: 'Blanket' },
  water: { icon: 'droplets', name: 'Water bottle' },
  'reading-light': { icon: 'lamp', name: 'Reading light' },
  toilet: { icon: 'toilet', name: 'Toilet' },
  tracking: { icon: 'map-pin', name: 'Live tracking' },
  snacks: { icon: 'cookie', name: 'Snacks' },
};
