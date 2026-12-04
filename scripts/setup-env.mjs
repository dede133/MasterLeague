import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) {
  console.log('.env ya existe; se conserva sin cambios.');
} else {
  const password = randomBytes(24).toString('hex');
  writeFileSync(
    '.env',
    readFileSync('.env.example', 'utf8').replaceAll(
      'replace_with_local_password',
      password,
    ),
    { flag: 'wx' },
  );
  console.log('.env local creado. No se muestran credenciales.');
}
