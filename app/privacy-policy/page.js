
export const metadata = {
  alternates: { canonical: "https://www.towtruckondemand.com/privacy-policy" },
  title: "Privacy Policy | TowTruckOnDemand",
  description: "Privacy Policy for TowTruckOnDemand towing services.",
};

export default function PrivacyPolicy() {
  return (
    <main className="ttodLegalPage" style={{
      maxWidth: 800,
      margin: "50px auto",
      padding: "24px",
      fontFamily: "Arial, sans-serif",
      lineHeight: 1.7,
      color: "#172033"
    }}>
      <a href="/" style={{ color: "#0866e8" }}>
        ← Back to TowTruckOnDemand
      </a>

      <h1>Privacy Policy</h1>
      <p>Last updated: January 2, 2027</p>

      <p>
        TowTruckOnDemand respects your privacy. This Privacy
        Policy explains how we collect, use, and protect
        information when you visit towtruckondemand.com
        or request towing services.
      </p>

      <h2>Information We Collect</h2>
      <p>
        When you request towing services, we may collect
        your name, phone number, vehicle information,
        pickup and destination addresses, service details,
        and SMS consent preference. We may also collect
        website usage information through analytics
        and advertising technologies.
      </p>

      <h2>How We Use Your Information</h2>
      <p>
        We use customer information to process towing
        requests, calculate quotes, communicate about
        requested services, coordinate towing assistance,
        and improve our website and services.
      </p>

      <h2>SMS Communications</h2>
      <p>
        Customers who voluntarily select the SMS consent
        checkbox may receive one text message confirming
        receipt of their towing request. SMS consent is
        optional and is not required to request service.
        Message and data rates may apply. Reply STOP
        to opt out or HELP for assistance.
      </p>

      <h2>Information Sharing</h2>
      <p>
        We may share information with towing service
        providers and technology vendors when necessary
        to fulfill requests or operate our website.
        We do not sell or share your SMS opt-in data
        or booking details with third parties
        for marketing purposes.
      </p>

      <h2>Optional Meta advertising</h2>
      <p>
        If you allow Meta ads, we use the Meta Pixel to measure visits, quote activity,
        phone link clicks and successful request submissions and to show relevant ads
        on Facebook and Instagram. Meta receives these events, a public page path,
        your IP address, browser information and potentially cookie identifiers.
        We exclude form entries, contact details and trip information from these events.
        See <a href="https://www.facebook.com/privacy/policy/">Meta’s privacy policy</a>.
        You can decline or withdraw permission using “Ad privacy” at the bottom of
        public pages. Your choice is saved on this browser. Global Privacy Control
        and Do Not Track disable this pixel. Booking works either way.
      </p>

      <h2>Data Security and Retention</h2>
      <p>
        We use reasonable measures to protect customer
        information and retain it only as needed for
        business operations, service requests, and
        applicable legal obligations.
      </p>

      <h2>Your Choices</h2>
      <p>
        You may request information about your personal
        data or ask us to correct or delete it, subject
        to applicable requirements. You may opt out
        of SMS messages by replying STOP.
      </p>

      <h2>Contact Us</h2>
      <p>
        TowTruckOnDemand
        <br />
        Website:{" "}
        <a href="https://towtruckondemand.com">
          towtruckondemand.com
        </a>
        <br />
        Phone: <a href="tel:+16824753276">
          (682) 475-3276
        </a>
      </p>
    </main>
  );
}
