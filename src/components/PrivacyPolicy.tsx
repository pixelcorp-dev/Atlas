interface PrivacyPolicyProps {
  onBack(): void;
}

export function PrivacyPolicy({ onBack }: PrivacyPolicyProps) {
  return (
    <main className="privacy">
      <div className="privacy__panel">
        <button type="button" className="link-btn" onClick={onBack}>
          Back
        </button>
        <h1>Privacy policy</h1>

        <section className="privacy__section">
          <h2>What stays in your browser</h2>
          <p>No account and no server database. We keep four entries in this browser's local storage:</p>
          <ul>
            <li>
              <code>vv:profile</code> — your primary mode and the time you finished setup.
            </li>
            <li>
              <code>vv:location</code> — your chosen origin city.
            </li>
            <li>
              <code>vv:destination</code> — your chosen destination and its label.
            </li>
            <li>
              <code>vv:trips</code> — your monthly trip log: the recommended trip for each day you
              used the app.
            </li>
          </ul>
        </section>

        <section className="privacy__section">
          <h2>What leaves your browser</h2>
          <p>
            Your chosen origin and destination coordinates are sent to these services so the app can
            show weather, routes, fares, and road classes:
          </p>
          <ul>
            <li>Open-Meteo — weather and air quality.</li>
            <li>routing.openstreetmap.de — car, bike, and walking routes.</li>
            <li>api.reclaim.city — bus journeys.</li>
            <li>dmrc-rest-api.vercel.app, through this site's same-origin proxy — Delhi Metro journeys.</li>
            <li>overpass-api.de and overpass.kumi.systems — road classes for the pollution model.</li>
          </ul>
        </section>

        <section className="privacy__section">
          <h2>What we do not collect</h2>
          <p>No login, no analytics, no advertising, no cookies, and no data sale.</p>
        </section>

        <section className="privacy__section">
          <h2>How to delete it</h2>
          <p>Clear site data for this site in your browser settings.</p>
        </section>

        <section className="privacy__section">
          <h2>Data sources</h2>
          <ul>
            <li>
              <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                Open-Meteo
              </a>
            </li>
            <li>
              <a href="https://routing.openstreetmap.de/" target="_blank" rel="noreferrer">
                OpenStreetMap / OSRM
              </a>
            </li>
            <li>
              <a href="https://reclaim.city/" target="_blank" rel="noreferrer">
                Reclaim
              </a>
            </li>
            <li>
              <a href="https://dmrc-rest-api.vercel.app/" target="_blank" rel="noreferrer">
                DMRC
              </a>
            </li>
            <li>
              <a href="https://overpass-api.de/" target="_blank" rel="noreferrer">
                Overpass
              </a>
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
