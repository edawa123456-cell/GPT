export default function RepeatedPickupTime({ isSpanish, value, onChange }) {
  return (
    <div>
      <label htmlFor="pickup-occurrence">
        {isSpanish ? 'Esta hora se repite. ¿Cuál prefieres?' : 'This hour occurs twice. Which one do you mean?'}
      </label>
      <select id="pickup-occurrence" required value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{isSpanish ? 'Elige una opción' : 'Choose one'}</option>
        <option value="first">{isSpanish ? 'Primera, antes del cambio (CDT)' : 'First, before clocks go back (CDT)'}</option>
        <option value="second">{isSpanish ? 'Segunda, después del cambio (CST)' : 'Second, after clocks go back (CST)'}</option>
      </select>
    </div>
  );
}
