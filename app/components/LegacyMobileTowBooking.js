'use client';

import AddressSuggestions from './AddressSuggestions';
import useAddressSuggestions from './useAddressSuggestions';
import RepeatedPickupTime from './RepeatedPickupTime';
import SiteMenu from './SiteMenu';
import SiteFooter from './SiteFooter';
import HomeDiscover from './LegacyMobileHomeDiscover';
import { HOOKUP_FEE, PER_MILE, MINIMUM_CHARGE, VEHICLE_SURCHARGE, NON_ROLLING_SURCHARGE, AFTER_HOURS_SURCHARGE } from '../lib/bookingPrice';
import PickupPinMap from './PickupPinMap';
import { centralNow } from '../lib/bookingTiming';

/* ADDRESS AUTOCOMPLETE */

function AddressInput({
  id,
  label,
  placeholder,
  value,
  onChange,
  placesReady,
  onPlacesError,
  t = (text) => text,
  locationBias,
  onAddressFocus,
}) {
  const { inputProps, listProps, onFieldBlur } = useAddressSuggestions({
    id,
    value, ready: placesReady, locationBias, onChange, onError: onPlacesError,
    errorText: t("Google address suggestions could not load."),
  });

  return (
    <div className="addressField" onBlur={onFieldBlur}>
      <label id={id + '-label'} htmlFor={id}>{label}</label>

      <input
        id={id}
        value={value}
        {...inputProps}
        onFocus={onAddressFocus}
        placeholder={placeholder}
        maxLength={500}
        required
        autoComplete="off"
      />

      <AddressSuggestions {...listProps} />
    </div>
  );
}

export default function TowBooking({ locale, booking, phoneIntro, focusProps }) {
  const {
    isSpanish, t, languageHref,
    locationBias, requestLocationOnce, placesReady, placesError, setPlacesError,
    pickup, changePickup, dropoff, changeDropoff,
    pickupPin, draftPin, setDraftPin, pinAccuracy, pinBusy, pinError,
    locatePickup, confirmPickupPin, editPin,
    vehicle, setVehicle, rolls, setRolls,
    timing, setTiming, scheduledDate, setScheduledDate, scheduledTime, setScheduledTime,
    changeSchedule, repeatedHour, occurrence, changeOccurrence, pickupLabel,
    afterHours, route, routeError, loadingRoute, getQuote, showQuote, quote,
    booked, setBooked, startBooking, submitTowRequest, startAnother,
    sendingRequest, requestSubmitted, requestError,
    customerName, setCustomerName, customerPhone, setCustomerPhone,
    vehicleDetails, setVehicleDetails, smsConsent, setSmsConsent,
  } = booking;

  return (
    <main lang={locale}>
      <a className="skipLink" href="#booking">{isSpanish ? "Ir al formulario" : "Skip to quote form"}</a>
      <header className="nav">
   <a href={isSpanish ? "/es" : "/"} className="brand">
  <span className="brandTop">
    TowTruck
  </span>

  <span className="brandBottom">
    OnDemand
  </span>
</a>
        <SiteMenu locale={locale} />
        <a href={languageHref} hrefLang={isSpanish ? "en" : "es"} className="callLink languageLink">{isSpanish ? "English" : "Español"}</a>
        <a
          className="callLink"
          href="tel:+16824753276"
        >{t("Call us")}</a>
      </header>

      <section className="hero towHero">
        <div className="heroCopy">
          <div className="heroFleet heroFleetDesktop">
            <picture>
              {/* Match the hidden layout even before hydration or after rotation. */}
              <source media="(max-width: 700px)" srcSet="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" />
              <img src="/tow-truck-fleet.png" alt="Local Tow Truck On Demand fleet" />
            </picture>
          </div>
        <div className="eyebrow">{t("SERVING DFW & SURROUNDING AREAS")}</div>

          <h1><span className="phoneIntro">{phoneIntro.headline}</span><span className="wideIntro">{isSpanish ? t("Need a tow?") : "Fort Worth & DFW towing"}</span></h1>

          <p className="lede"><span className="phoneIntro">{phoneIntro.description}</span><span className="wideIntro">{isSpanish ? t("Enter your pickup and destination, see your price, and request service online.") : "Flatbed towing in Fort Worth, Arlington and surrounding DFW areas. Enter your pickup and destination to see your price instantly, then request your tow online."}</span></p>

          <div className="trustRow">
            <span>{t("Upfront pricing")}</span>
            <span>{isSpanish ? t("Online booking") : "Pay at pickup"}</span>
            <span>{t("Local trucks")}</span>
          </div>
        </div>

        <div className="bookingCard" id="booking" {...focusProps}>

          {!booked ? (
            <form onSubmit={getQuote}>

              <div className="stepTitle">{t("Get your towing price")}</div>

              <AddressInput
                id="tow-pickup"
                onAddressFocus={requestLocationOnce}
                locationBias={locationBias}
                t={t}
                label={t("Pickup location")}
                placeholder={t("Start typing the pickup address")}
                value={pickup}
                placesReady={placesReady}
                onPlacesError={setPlacesError}
                onChange={changePickup}
              />

              <div style={{ margin: '8px 0 18px' }}>
                <button type="button" onClick={locatePickup} disabled={pinBusy} style={{ display: 'inline-block', width: 'auto', padding: '4px 0', border: 0, borderRadius: 0, background: 'transparent', color: '#0759cc', fontSize: 14, fontWeight: 400, lineHeight: 1.5, textAlign: 'left', textDecoration: 'underline', cursor: pinBusy ? 'wait' : 'pointer' }}>
                  {pinBusy
                    ? (isSpanish ? 'Buscando tu ubicación…' : 'Finding your location…')
                    : (isSpanish ? 'Usar mi ubicación actual' : 'Use my current location')}
                </button>
                {pinError && <p role="alert" className="errorBox">{pinError}</p>}
                {draftPin && (
                  <div style={{ marginTop: 12 }}>
                    {placesReady
                      ? <PickupPinMap initialPin={draftPin} onMove={setDraftPin} isSpanish={isSpanish} />
                      : <p>{isSpanish ? 'Mapa no disponible. Puedes confirmar las coordenadas del GPS.' : 'Map unavailable. You can confirm the GPS coordinates.'}</p>}
                    <p className="finePrint">
                      {draftPin.lat.toFixed(6)}, {draftPin.lng.toFixed(6)}
                      {pinAccuracy !== null && ` · ${isSpanish ? 'Precisión inicial del GPS' : 'Initial GPS accuracy'}: ±${pinAccuracy} m`}
                    </p>
                    <button type="button" className="bookButton" onClick={confirmPickupPin}>{isSpanish ? 'Confirmar este lugar de recogida' : 'Confirm this pickup pin'}</button>
                    <button type="button" className="bookButton" onClick={() => setDraftPin(null)}>{isSpanish ? 'Cancelar' : 'Cancel'}</button>
                  </div>
                )}
                {pickupPin && !draftPin && (
                  <p role="status">
                    {isSpanish ? 'Pin de recogida confirmado.' : 'Pickup pin confirmed.'}{' '}
                    <button type="button" onClick={editPin} style={{ display: 'inline', padding: 0, margin: 0, border: 0, background: 'transparent', color: '#0759cc', fontSize: 'inherit', fontWeight: 400, textDecoration: 'underline', cursor: 'pointer' }}>{isSpanish ? 'Ajustar pin' : 'Adjust pin'}</button>
                  </p>
                )}
              </div>

              <AddressInput
                id="tow-destination"
                onAddressFocus={requestLocationOnce}
                locationBias={locationBias}
                t={t}
                label={t("Drop-off location")}
                placeholder={t("Start typing the destination")}
                value={dropoff}
                placesReady={placesReady}
                onPlacesError={setPlacesError}
                onChange={changeDropoff}
              />

              {placesError && (
                <div className="placesNotice">
                  {t('Address suggestions:')}{' '}
                  {placesError}
                </div>
              )}

              <div className="twoCol">

                <div>
                  <label htmlFor="tow-vehicle">{t("Vehicle type")}</label>

                  <select
                    id="tow-vehicle"
                    required
                    value={vehicle}
                    onChange={(e) =>
                      setVehicle(
                        e.target.value
                      )
                    }
                  >
                    <option value="Sedan">{t("Sedan")}</option>
                    <option value="SUV">{t("SUV")}</option>
                    <option value="Pickup">{isSpanish ? "Camioneta pickup" : "Pickup"}</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="tow-rolls">{t("Does it roll?")}</label>

                  <select
                    id="tow-rolls"
                    value={rolls}
                    onChange={(e) =>
                      setRolls(
                        e.target.value
                      )
                    }
                  >
                    <option value="Yes">{t("Yes")}</option>
                    <option value="No">{t("No")}</option>
                  </select>
                </div>

              </div>

              <label htmlFor="tow-timing">{t("When?")}</label>

              <select
                id="tow-timing"
                value={timing}
                onChange={e => changeSchedule(setTiming, e.target.value)}
              >
                <option value="ASAP">{t("ASAP")}</option>
                <option value="Schedule for later">{t("Schedule for later")}</option>
              </select>

              {timing ===
                'Schedule for later' && (
                <div className="twoCol scheduleRow">

                  <div>
                    <label htmlFor="tow-date">{t("Pickup date")}</label>

                    <input
                      id="tow-date"
                      type="date"
                      required
                      min={centralNow().date}
                      value={
                        scheduledDate
                      }
                      onChange={e => changeSchedule(setScheduledDate, e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="tow-time">{isSpanish ? "Hora de recogida (hora del centro)" : "Pickup time (Central Time)"}</label>

                    <input
                      id="tow-time"
                      type="time"
                      required
                      value={
                        scheduledTime
                      }
                      onChange={e => changeSchedule(setScheduledTime, e.target.value)}
                    />
                  </div>

                </div>
              )}

              {repeatedHour && (
                <RepeatedPickupTime isSpanish={isSpanish} value={occurrence}
                  onChange={changeOccurrence} />
              )}

              <button
                className="primary"
                type="submit"
                disabled={loadingRoute || pinBusy}
              >
                {loadingRoute
                  ? t("CALCULATING ROUTE...")
                  : t("GET MY PRICE")}
              </button>

              {routeError && (
                <div className="errorBox" role="alert">
                  {routeError}
                </div>
              )}

              {showQuote &&
                quote !== null && (
                  <div className="quoteArea">

                    <div className="routeInfo">

                      <span>
                        {t('Driving distance:')}{' '}
                        <strong>
                          {route.exactMiles}{' '}
                          mi
                        </strong>
                      </span>

                      <span>
                        {t('Billed mileage:')}{' '}
                        <strong>
                          {route.billedMiles}{' '}
                          mi
                        </strong>
                      </span>

                    </div>

                    <div className="quoteBox">

                      <div>
                        <div className="quoteLabel">{t("Your tow price")}</div>

                        <div className="quotePrice">
                          ${quote}
                        </div>
                      </div>

                      <button
                        className="bookButton"
                        type="button"
                        onClick={startBooking}
                      >{t("BOOK THIS TOW")}</button>

                    </div>

                    <div className="quoteTrust" aria-label={isSpanish ? "Información del servicio" : "Service information"}>
                      <div className="quoteTrustBadges">
                        <span>{isSpanish ? "Grúas locales en DFW" : "Local DFW towing"}</span>
                        <span>{isSpanish ? "Paga al recoger tu vehículo" : "Pay at pickup"}</span>
                      </div>
                      <p>{isSpanish
                        ? "Confirmaremos la disponibilidad de la grúa antes de enviarla."
                        : "We'll confirm truck availability before dispatch."}</p>
                    </div>

                    <details className="breakdown">

                      <summary>{t("Price breakdown")}</summary>

                      <div>
                        <span>{t("Hookup")}</span>
                        <strong>
                          ${HOOKUP_FEE}
                        </strong>
                      </div>

                      <div>
                        <span>
                          {route.billedMiles}{' '}
                          mi × ${PER_MILE}
                        </span>

                        <strong>
                          $
                          {route.billedMiles *
                            PER_MILE}
                        </strong>
                      </div>

                      {VEHICLE_SURCHARGE[
                        vehicle
                      ] > 0 && (
                        <div>
                          <span>
                            {vehicle === 'Pickup' && isSpanish ? 'Camioneta pickup' : t(vehicle)}{' '}
                            {t('surcharge')}
                          </span>

                          <strong>
                            +$
                            {
                              VEHICLE_SURCHARGE[
                                vehicle
                              ]
                            }
                          </strong>
                        </div>
                      )}

                      {rolls === 'No' && (
                        <div>
                          <span>{t("Doesn't roll")}</span>

                          <strong>
                            +$
                            {
                              NON_ROLLING_SURCHARGE
                            }
                          </strong>
                        </div>
                      )}

                      {afterHours && (
                        <div>
                          <span>{t("After-hours")}</span>

                          <strong>
                            +$
                            {
                              AFTER_HOURS_SURCHARGE
                            }
                          </strong>
                        </div>
                      )}

                      <div>
                        <span>{t("Minimum charge")}</span>

                        <strong>
                          ${MINIMUM_CHARGE}
                        </strong>
                      </div>

                    </details>

                  </div>
                )}

              <p className="finePrint">{t("Business hours: Monday\u2013Saturday, 8:00 AM\u20136:00 PM. Sunday and outside business hours add $60. Mileage is rounded up to the next whole mile.")}</p>

            </form>
          ) : !requestSubmitted ? (

            <form onSubmit={submitTowRequest}>

              <div className="stepTitle" role="heading" aria-level="2" tabIndex={-1}>{t("Almost done")}</div>

              <div className="quoteBox">
                <div>
                  <div className="quoteLabel">{t("Your tow price")}</div>

                  <div className="quotePrice">
                    ${quote}
                  </div>
                </div>
              </div>

              <div className="summary">

                <div>
                  <span>{isSpanish ? 'Recogida solicitada · hora del centro' : 'Requested pickup · Central Time'}</span>
                  <strong>{pickupLabel}</strong>
                </div>

                <div>
                  <span>{t("Pickup")}</span>
                  <strong>
                    {pickup}
                  </strong>
                </div>

                <div>
                  <span>{t("Destination")}</span>
                  <strong>
                    {dropoff}
                  </strong>
                </div>

              </div>

              <label htmlFor="tow-name">{t("Name")}</label>

              <input
                id="tow-name"
                type="text"
                maxLength={100}
                value={customerName}
                onChange={(e) =>
                  setCustomerName(
                    e.target.value
                  )
                }
                placeholder={t("Your name")}
                autoComplete="name"
                required
              />

              <label htmlFor="tow-phone">{t("Phone number")}</label>

              <input
                id="tow-phone"
                type="tel"
                maxLength={40}
                value={customerPhone}
                onChange={(e) =>
                  setCustomerPhone(
                    e.target.value
                  )
                }
                placeholder={t("Your mobile number")}
                autoComplete="tel"
                required
              />

              <label htmlFor="tow-model">{t("Vehicle make & model")}</label>

              <input
                id="tow-model"
                type="text"
                maxLength={200}
                value={vehicleDetails}
                onChange={(e) =>
                  setVehicleDetails(
                    e.target.value
                  )
                }
                placeholder={t("Example: Ford F-150")}
                required
              />

              <div style={{ margin: '14px 0' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={smsConsent}
                    onChange={(e) => setSmsConsent(e.target.checked)}
                    style={{ width: 18, height: 18, flexShrink: 0, margin: 0 }}
                  />
                  <span>{t("Text me my booking confirmation.")}</span>
                </label>
                <p style={{ fontSize: 11, opacity: 0.75, margin: '6px 0 0 27px', lineHeight: 1.5 }}>{t("TowTruckOnDemand: One confirmation text per request. Msg & data rates may apply. Reply STOP to opt out or HELP for help.")}</p>
              </div>

              <p className="finePrint">{t("Pay at pickup: cash, card, Zelle or Cash App.")}</p>

              <button
                className="primary"
                type="submit"
                disabled={sendingRequest}
              >
                {sendingRequest
                  ? t("SENDING REQUEST...")
                  : `${isSpanish ? "SOLICITAR MI GRÚA" : "REQUEST MY TOW"} — $${quote}`}
              </button>

              {requestError && (
                <div className="errorBox" role="alert">
                  {requestError}
                </div>
              )}

              <button
                className="bookButton"
                type="button"
                onClick={() =>
                  setBooked(false)
                }
              >{t("\u2190 BACK TO QUOTE")}</button>


            </form>

          ) : (

            <div className="confirmation">

              <div className="check">
                ✓
              </div>

              <h2 tabIndex={-1}>{t("Tow request received")}</h2>

              <p>{t("We’ll contact you to confirm availability and pickup time before dispatch.")}</p>

              <div className="summary">

                <div>
                  <span>{isSpanish ? 'Horario · hora del centro' : 'Timing · Central Time'}</span>

                  <strong>
                    {pickupLabel}
                  </strong>
                </div>

                <div>
                  <span>{t("Name")}</span>
                  <strong>
                    {customerName}
                  </strong>
                </div>

                <div>
                  <span>{t("Phone")}</span>
                  <strong>
                    {customerPhone}
                  </strong>
                </div>

                <div>
                  <span>{t("Vehicle")}</span>
                  <strong>
                    {vehicleDetails}
                  </strong>
                </div>

                <div>
                  <span>{t("Pickup")}</span>
                  <strong>
                    {pickup}
                  </strong>
                </div>

                <div>
                  <span>{t("Destination")}</span>
                  <strong>
                    {dropoff}
                  </strong>
                </div>

                <div>
                  <span>{t("Distance")}</span>
                  <strong>
                    {route?.exactMiles}{' '}
                    mi (
                    {route?.billedMiles}{' '}
                    {t("billed)")}
                  </strong>
                </div>

                <div>
                  <span>{t("Vehicle type")}</span>
                  <strong>
                    {vehicle === "Pickup" && isSpanish ? "Camioneta pickup" : t(vehicle)}
                  </strong>
                </div>

                <div>
                  <span>{t("Rolls")}</span>
                  <strong>
                    {t(rolls)}
                  </strong>
                </div>

                <div>
                  <span>{t("Price")}</span>
                  <strong>
                    ${quote}
                  </strong>
                </div>

              </div>

              <button
                className="primary"
                onClick={startAnother}
              >{t("START ANOTHER")}</button>

            </div>
          )}

        </div>
      </section>

      <section className="how">

        <div className="sectionKicker">{t("HOW IT WORKS")}</div>

        <h2>{t("Book a tow in three simple steps.")}</h2>

        <div className="steps">

          <article>
            <div className="num">
              1
            </div>

            <h3>{t("Enter locations")}</h3>

            <p>{t("Start typing and choose the pickup and destination addresses.")}</p>
          </article>

          <article>
            <div className="num">
              2
            </div>

            <h3>{t("See your price")}</h3>

            <p>{t("We calculate the driving route and apply clear towing rates.")}</p>
          </article>

          <article>
            <div className="num">
              3
            </div>

            <h3>{t("Request your tow")}</h3>

            <p>{t("Enter your contact information and submit your tow request.")}</p>
          </article>

        </div>
      </section>

    
<HomeDiscover locale={locale} />
<SiteFooter locale={locale} />


    </main>
  );
}
