import { Card, PageHead } from '../components/ui';
import { useApp } from '../store';

/** System information page: build facts, stack and licence, no runtime calls. */
export default function AboutPage() {
  const { tr } = useApp();
  const rows: Array<[string, string]> = [
    [tr('about.version'), '0.1.0'],
    [tr('about.frontend'), 'React 19 · React Router 7 · Vite 6 (TypeScript)'],
    [tr('about.backend'), 'Java 21 · Spring Boot 3.5 · MyBatis · Quartz · Flyway'],
    [tr('about.database'), 'MySQL 8 · Redis (session)'],
    [tr('about.storage'), tr('about.storageLocal')],
    [tr('about.i18n'), 'English · 简体中文'],
    [tr('about.licence'), 'MIT']
  ];

  return (
    <div>
      <PageHead title={tr('nav.about')} subtitle={tr('about.subtitle')} />
      <Card title={tr('about.build')}>
        <div className="kv">
          {rows.map(([label, value]) => (
            <div className="kv-row" key={label}><span>{label}</span><span>{value}</span></div>
          ))}
        </div>
      </Card>
      <Card title={tr('about.boundaries')}>
        <ul className="about-list">
          <li>{tr('about.boundary1')}</li>
          <li>{tr('about.boundary2')}</li>
          <li>{tr('about.boundary3')}</li>
        </ul>
      </Card>
    </div>
  );
}
