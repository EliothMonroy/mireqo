import type { Area, DiscoveryCategory } from '@mireqo/contracts';
import { t } from '../text';
import { en } from '../text/en';

// The server and the events saved on the phone have English names. A name that
// Mireqo does not know is shown as it came.
export const areaName = ({ id, name }: Pick<Area, 'id' | 'name'>) =>
  t.areas[id]?.name ?? name;
export const areaContext = ({
  id,
  administrativeContext,
}: Pick<Area, 'id' | 'administrativeContext'>) =>
  t.areas[id]?.context ?? administrativeContext;

const categoryIds = Object.keys(en.categories) as DiscoveryCategory[];
export function eventCategory(name: string): string {
  const id = categoryIds.find((key) => en.categories[key] === name);
  return id ? t.categories[id] : name;
}
