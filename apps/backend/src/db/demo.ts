import type { Kysely } from 'kysely';
import {
  validDate,
  type Area,
  type EventDetails,
  type EventSummary,
} from '@mireqo/contracts';
import type { Database } from './database.ts';
import { isDemoTarget } from '../config.ts';
import { categoryLabels } from '../browsing.ts';
import { orderKey } from '../catalog.ts';
import { addDays, localDate } from '../discovery-date.ts';
export const demoAreas: Area[] = [
  {
    id: 'coacalco',
    name: 'Coacalco',
    administrativeContext: 'Municipality · Estado de México',
    kind: 'municipality',
    country: 'MX',
    timezone: 'America/Mexico_City',
  },
  {
    id: 'tultitlan',
    name: 'Tultitlán',
    administrativeContext: 'Municipality · Estado de México',
    kind: 'municipality',
    country: 'MX',
    timezone: 'America/Mexico_City',
  },
  {
    id: 'mexico-city',
    name: 'Mexico City',
    administrativeContext: 'Entire city · All boroughs',
    kind: 'city',
    country: 'MX',
    timezone: 'America/Mexico_City',
  },
];
// Events are shown in the language of their source, and never translated.
const titles = [
  'Sonidos en el jardín',
  'Una mañana en el bazar de artesanos',
  'Taller de color y barro',
  'Una tarde al aire libre',
  'Escenario chico, sonido grande',
  'Historias del barrio',
  'Un título muy largo para una exposición comunitaria de piezas hechas a mano, historias compartidas y nuevas miradas',
  'Noche para escuchar música',
  'Club de dibujo de fin de semana',
  'Encuentro comunitario',
];
const categories = ['music', 'market', 'art', 'outdoors'] as const;
export async function seedDemo(
  db: Kysely<Database>,
  url: string,
  referenceDate = localDate(new Date(), 'America/Mexico_City'),
  environment = process.env.NODE_ENV,
) {
  if (!isDemoTarget(url, environment))
    throw new Error(
      'Refusing demo seed outside allowlisted local development/test target',
    );
  if (!validDate(referenceDate))
    throw new Error('Reference date must be a valid ISO calendar date');
  const version = `demo-v4:${referenceDate}`;
  await db.transaction().execute(async (trx) => {
    for (const area of demoAreas) {
      const place = area.id === 'mexico-city' ? 'Ciudad de México' : area.name;
      const row = {
        id: area.id,
        name: area.name,
        administrative_context: area.administrativeContext,
        kind: area.kind,
        country: area.country,
        timezone: area.timezone,
        reference_date: referenceDate,
        dataset_version: version,
      };
      await trx
        .insertInto('browse_areas')
        .values(row)
        .onConflict((oc) => oc.column('id').doUpdateSet(row))
        .execute();
      for (let index = 0; index < 66; index++) {
        const date = addDays(
          referenceDate,
          index < 10 ? Math.floor(index / 2) : Math.floor((index - 10) / 4),
        );
        const category = categories[(index < 10 ? index : index - 10) % 4]!;
        const id = `demo:${area.id}:${String(index + 1).padStart(2, '0')}`;
        const prices: EventSummary['price'][] = [
          { kind: 'free' },
          { kind: 'fixed', amountMinor: 15000, currency: 'MXN' },
          { kind: 'starting-at', amountMinor: 9000, currency: 'MXN' },
          { kind: 'range', minMinor: 10000, maxMinor: 25000, currency: 'MXN' },
          { kind: 'unknown' },
        ];
        const event: EventSummary = {
          id,
          title:
            index < 10
              ? titles[index]!
              : `${['Música en el patio', 'Bazar de artesanos del barrio', 'Tarde de estudio abierto', 'Paseo por el huerto comunitario'][(index - 10) % 4]} · Día de demostración ${Math.floor((index - 10) / 4) + 1}`,
          areaId: area.id,
          image:
            index === 8
              ? null
              : index === 9
                ? {
                    kind: 'remote',
                    url: 'https://images.invalid/mireqo-demo-missing.jpg',
                  }
                : {
                    kind: 'artwork',
                    key: category,
                  },
          venue: index === 9 ? null : 'Espacio comunitario demo',
          neighborhood:
            area.id === 'mexico-city'
              ? [
                  'Cuauhtémoc',
                  'Coyoacán',
                  'Iztapalapa',
                  'Tlalpan',
                  'Miguel Hidalgo',
                ][index % 5]!
              : index === 8
                ? null
                : area.name,
          category: index === 9 ? null : categoryLabels[category],
          schedule:
            index === 9
              ? { kind: 'unannounced' }
              : index === 0 || index === 1
                ? { kind: 'date-only', date, timezone: area.timezone }
                : {
                    kind: 'exact',
                    startsAt: `${date}T${index < 10 ? '18' : '22'}:00:00Z`,
                    timezone: area.timezone,
                  },
          price:
            index >= 10 && Math.floor((index - 10) / 4) % 2 === 0
              ? { kind: 'free' }
              : prices[index % 5]!,
          status:
            index === 6 ? 'cancelled' : index === 7 ? 'postponed' : 'scheduled',
          updatedAt: `${referenceDate}T12:00:00Z`,
        };
        // Never take ownership of an unrelated event that happens to collide.
        const existing = await trx
          .selectFrom('catalog_events')
          .select('id')
          .where('id', '=', id)
          .executeTakeFirst();
        if (
          existing &&
          !(await trx
            .selectFrom('catalog_source_records')
            .select('event_id')
            .where('event_id', '=', id)
            .where('source', '=', 'demo:local')
            .executeTakeFirst())
        )
          throw new Error('Demo identity collision');
        const details: EventDetails = {
          description:
            index === 9
              ? null
              : index === 6
                ? Array.from(
                    { length: 8 },
                    (_, paragraph) =>
                      `Capítulo de demostración ${paragraph + 1}: Conoce piezas hechas a mano, historias compartidas y nuevas miradas en esta exposición comunitaria ficticia. Este evento inventado sirve para mostrar Mireqo y no es real.`,
                  ).join('\n\n')
                : `Un evento ficticio en el espacio comunitario demo, en ${place}. Este ejemplo inventado sirve para conocer Mireqo; no es un evento real ni una venta de boletos.`,
          address:
            index === 8 || index === 9
              ? null
              : `Dirección de ejemplo (ficticia), Espacio comunitario demo, ${place}`,
          endsAt:
            event.schedule.kind === 'exact' && index % 3 !== 0
              ? new Date(
                  Date.parse(event.schedule.startsAt) +
                    (index === 7 ? 16 : 2) * 60 * 60 * 1000,
                ).toISOString()
              : null,
          externalUrl: index % 2 === 0 ? 'https://example.org/' : null,
        };
        const record = {
          id,
          area_id: area.id,
          summary: event,
          details,
          order_key: orderKey(event),
        };
        await trx
          .insertInto('catalog_events')
          .values(record)
          .onConflict((oc) => oc.column('id').doUpdateSet(record))
          .execute();
        await trx
          .insertInto('catalog_source_records')
          .values({
            source: 'demo:local',
            source_record_id: id,
            event_id: id,
            is_demo: true,
          })
          .onConflict((oc) =>
            oc.columns(['source', 'source_record_id']).doNothing(),
          )
          .execute();
      }
    }
  });
}
