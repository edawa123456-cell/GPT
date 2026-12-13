import { sitePath } from '../lib/siteContent';

function ResourceIcon({ kind }) {
  const props = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (kind === 'price') return <svg {...props}><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9h10M7 13h5M16.5 13.5l1.7 1.7 2.4-3"/></svg>;
  if (kind === 'guide') return <svg {...props}><path d="M6 3.5h10l3 3V20a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z"/><path d="M15.5 3.5V7H19M8 11h7M8 15h7"/></svg>;
  return <svg {...props}><circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 4.4 2.8c-.9.7-1.7 1.1-1.7 2.5M12 17.6h.01"/></svg>;
}

export default function HomeDiscover({ locale = 'en' }) {
  const es = locale === 'es';
  const cards = es ? [
    { slug:'pricing', kind:'price', tag:'PRECIOS CLAROS', title:'Entiende tu cotización', text:'Cómo se calculan el enganche, las millas y los suplementos.' },
    { slug:'towing-guide', kind:'guide', tag:'ANTES DE LA GRÚA', title:'Prepara tu vehículo', text:'Información útil para organizar la recogida y el destino.' },
    { slug:'faq', kind:'faq', tag:'PREGUNTAS FRECUENTES', title:'Respuestas rápidas', text:'Horarios, programación, ubicaciones y formas de pago.' },
  ] : [
    { slug:'pricing', kind:'price', tag:'TRANSPARENT PRICING', title:'Understand Your Quote', text:'How hookup, mileage and additional charges are calculated.' },
    { slug:'towing-guide', kind:'guide', tag:'BEFORE PICKUP', title:'Prepare for Your Tow', text:'Helpful details about pickup, destination and vehicle readiness.' },
    { slug:'faq', kind:'faq', tag:'COMMON QUESTIONS', title:'Quick Answers', text:'Service hours, scheduling, locations and payment explained.' },
  ];
  return (
    <section className="discover ttodResources sectionWidth" aria-labelledby="discover-title">
      <div className="sectionHeading ttodResourcesHeader">
        <div>
          <span className="sectionKicker">{es ? 'RECURSOS ÚTILES' : 'HELPFUL RESOURCES'}</span>
          <h2 id="discover-title">{es ? 'Información útil, sin complicaciones.' : 'Helpful Details, No Guesswork.'}</h2>
          <p>{es ? 'Los detalles que conviene conocer antes de solicitar tu grúa.' : 'The practical details to know before requesting your tow.'}</p>
        </div>
        <a className="textLink" href={sitePath('about', locale)}>{es ? 'Conoce TTOD' : 'About TowTruckOnDemand'} <span aria-hidden="true">↗</span></a>
      </div>
      <div className="discoverGrid">
        {cards.map(card => (
          <a className="discoverCard" key={card.slug} href={sitePath(card.slug, locale)}>
            <span className="cardIcon" aria-hidden="true"><ResourceIcon kind={card.kind}/></span>
            <span className="cardTag">{card.tag}</span>
            <h3>{card.title}</h3>
            <p>{card.text}</p>
            <span className="cardArrow" aria-hidden="true">↗</span>
          </a>
        ))}
      </div>
    </section>
  );
}
