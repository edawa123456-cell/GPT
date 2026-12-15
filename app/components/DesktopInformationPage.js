import { sitePath } from '../lib/siteContent';

export default function DesktopNavigation({ slug, locale = 'en' }) {
  const es = locale === 'es';
  return (
    <nav className="ttodDesktopNav" aria-label={es ? "Navegación principal" : "Main navigation"}>
      <a href={sitePath('', locale)}>{es ? 'Inicio' : 'Home'}</a>
      <a href={sitePath('', locale) + '#booking'}>{es ? 'Grúas' : 'Towing'}</a>
      <a href={es ? '/es/roadside-assistance' : '/roadside-assistance'}>{es ? 'Asistencia vial' : 'Roadside Assistance'}</a>
      <a href={sitePath('', locale) + '#service-area'}>{es ? 'Áreas de servicio' : 'Service Areas'}</a>
      <a href={sitePath('about', locale)} aria-current={slug === 'about' ? 'page' : undefined}>{es ? 'Nosotros' : 'About'}</a>
    </nav>
  );
}
