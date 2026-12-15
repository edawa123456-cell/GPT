export default function DesktopNavigation({ locale = 'en' }) {
  const es = locale === 'es';
  return (
    <nav className="ttodDesktopNav" aria-label={es ? "Navegación principal" : "Main navigation"}>
      <a href={es ? '/es' : '/'}>{es ? 'Inicio' : 'Home'}</a>
      <a href={es ? '/es#booking' : '/#booking'}>{es ? 'Grúas' : 'Towing'}</a>
      <a href={es ? '/es/roadside-assistance' : '/roadside-assistance'} aria-current="page">{es ? 'Asistencia vial' : 'Roadside Assistance'}</a>
      <a href={es ? '/es#service-area' : '/#service-area'}>{es ? 'Áreas de servicio' : 'Service Areas'}</a>
      <a href={es ? '/es/about' : '/about'}>{es ? 'Nosotros' : 'About'}</a>
    </nav>
  );
}
