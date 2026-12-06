# Incorporar una liga

Guía de desarrollo para añadir una organización con el contrato JSON v1 existente. No requiere cambiar componentes, dominio o esquema.

## 1. Configuración de la organización

En el archivo de importación, define un `organization.slug` estable y único. Para una organización nueva incluye `name`, zona IANA (`timezone`), `locale`, `dataKind` y, si procede, `branding.primaryColor` hexadecimal. Usa `dataKind: synthetic` y `permission: synthetic` para fixtures; fuentes oficiales exigen autorización acreditada y su referencia. `src/modules/imports/contract.ts` valida el contrato.

La identidad visual es dato del registro de organización. El color se aplica por `brandStyle`; no añadas condiciones por slug en componentes ni configuración compartida.

## 2. Temporadas, competiciones y formatos

Cada temporada tiene identificador externo y slug propios. Una competición referencia la temporada, su nombre y reglas configurables de victoria/empate/derrota/desempate. Divisiones, fases, grupos y cruces se representan mediante entidades existentes. Omite Copa, rankings, sanciones o documentos sin datos; la navegación se basa en lo configurado.

## 3. Equipos y participaciones

Crea equipos con identidades externas estables. Vincula cada uno a una participación de competición (`entry`) y a participantes de fase (`participant`), indicando grupo cuando exista. Jornadas y partidos usan IDs persistentes, referencias a participantes y estados exactos. Los marcadores solo se proporcionan para partidos finalizados. Alias requieren declaración explícita y ámbito; no se fusionan por similitud.

## 4. Importación inicial

Prepara un JSON local que cumpla `fixtures/imports/representative.json` y lo descrito en [IMPORTS](IMPORTS.md). Valida, previsualiza y luego aplica:

```powershell
node --import tsx scripts/import.ts validate fixtures/imports/nueva-liga.json
node --import tsx scripts/import.ts preview fixtures/imports/nueva-liga.json
node --import tsx scripts/import.ts apply fixtures/imports/nueva-liga.json
```

El apply usa el motor existente, transacción, procedencia e identidades. No usa nombres para escoger un registro ambiguo. Liga Laboratorio Norte demuestra el proceso: generador en `src/adapters/league-validation-synthetic.ts`, datos sintéticos propios, entrada `/o/league-validation/spring-2027`.

## 5. Actualizaciones posteriores

Emite otra versión del mismo contrato/fuente con los mismos external IDs y solo los campos que cambian. Omisión significa conservar; `null`/`$clear` tiene semántica explícita conforme a B02. Ejecuta preview y revisa cambios/advertencias antes de apply:

```powershell
node --import tsx scripts/import.ts preview fixtures/imports/nueva-liga-update.json
node --import tsx scripts/import.ts apply fixtures/imports/nueva-liga-update.json
```

Apply vuelve a validar en PostgreSQL y repetir el mismo lote es idempotente. El flujo B07 de obtención/revisión está documentado en [EXTRACTION](EXTRACTION.md); adaptación externa sujeta a permisos y formatos.

## 6. Acceso y comprobación

La aplicación obtiene las organizaciones desde PostgreSQL y las enumera en `/`. Sus rutas usan `/o/:slug/:temporada/:competición`; temporadas, competiciones, divisiones y fases provienen de los datos. Prueba los estados que sí existen, así como la ausencia de Copa/rankings cuando no se publicaron. No crees una página especial para la liga.

## Reproducir la cuarta organización

Con `.env`, PostgreSQL local y migraciones. El comando usa el adaptador sintético y el motor de importación B02; no modifica componentes ni esquema:

```powershell
npm run db:up
npm run db:migrate
npm run db:seed
npm run demo:league-validation -- initial
```

Una actualización posterior aplica un parche con la misma identidad externa del partido, corrigiendo el resultado. Repetirla devuelve `unchanged`:

```powershell
npm run demo:league-validation -- update
```

Es una publicación propia de validación, no debe mezclarse con datos oficiales. Entradas y vistas: `/o/league-validation/spring-2027` y `/o/league-validation/spring-2027/football-eight/resultados`.
