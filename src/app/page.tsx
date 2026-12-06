import Link from 'next/link';
import { getDatabase } from '../db/client';
import { listOrganizations } from '../db/catalog';
import { brandStyle } from '../config/branding';
import { organizationPath } from '../db/portal';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const organizations = await listOrganizations(getDatabase());
  return (
    <main className="standalone organization-picker">
      <h1>Elige tu organización</h1>
      <p>
        Elige una organización para consultar sus competiciones, partidos y
        resultados.
      </p>
      <nav aria-label="Organizaciones">
        <ul>
          {organizations.map((org) => (
            <li key={org.id} style={brandStyle(org.branding?.primaryColor)}>
              <Link href={organizationPath(org.slug)}>
                <strong>{org.name}</strong>
                <span>
                  Ver competiciones <span aria-hidden="true">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {!organizations.length && <p>No hay organizaciones disponibles.</p>}
      <p className="picker-note">
        Entorno local de demostración. Las organizaciones marcadas como
        sintéticas contienen ejemplos propios sin validez deportiva oficial.
      </p>
    </main>
  );
}
