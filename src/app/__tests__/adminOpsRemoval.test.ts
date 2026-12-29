import fs from 'fs';
import path from 'path';

test('retired AdminOps has no application route, navigation, client or page', () => {
  const source = (name: string) => fs.readFileSync(path.join(process.cwd(), 'src', name), 'utf8');
  for (const file of [
    'app/App.tsx',
    'app/routes/routeConfig.ts',
    'app/layout/sidebar/Sidebar.tsx',
    'components/icons/SidebarIcon.tsx',
    'config/apiConfig.ts',
  ]) {
    expect(source(file)).not.toMatch(/AdminOps|adminOps|admin-ops|adminOverview|adminApiClient/);
  }
  const names = fs
    .readdirSync(path.join(process.cwd(), 'src'), { recursive: true })
    .map(file => path.basename(String(file)));
  expect(names).toContain('App.tsx');
  expect(names).not.toContain('AdminOps.tsx');
  expect(names).not.toContain('adminApiClient.ts');
});
