import { useState } from "react";
import { Link } from "react-router-dom";
import { trackEvent } from "@/core/analytics";
import SegmentedControl from "./SegmentedControl";

type Finish = "poster" | "framed";

// Real catalogue (see BuyModal / the API's variant ids): two sizes, poster
// or framed, final price with shipping included.
const PRICES: Record<Finish, { "30x40": string; "50x70": string }> = {
  poster: { "30x40": "29 €", "50x70": "44 €" },
  framed: { "30x40": "59 €", "50x70": "89 €" },
};

// The digital file is a hook for people who'd rather print it themselves,
// deliberately kept to one quiet line under the printed prices.
const DIGITAL_FROM = "12 €";

const SIZES = [
  { id: "30x40" as const, label: "30 × 40 cm", hint: "Escritorio, estantería o pasillo" },
  { id: "50x70" as const, label: "50 × 70 cm", hint: "Para el salón o encima del cabecero" },
];

function SizeComparison() {
  return (
    <svg
      viewBox="0 0 480 310"
      className="lp-size-svg"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Comparación de los tamaños 30×40 y 50×70 cm sobre un sofá de 200 cm"
    >
      <line x1="20" y1="286" x2="460" y2="286" stroke="#D9CDBB" strokeWidth="1" />
      <g>
        <rect x="120" y="88" width="60" height="80" fill="#FBF8F3" stroke="#6E6459" strokeWidth="1.2" />
        <rect x="126" y="94" width="48" height="60" fill="#EBE2D4" />
        <text x="150" y="184" textAnchor="middle" fontSize="11" fill="#6E6459">30×40 cm</text>
      </g>
      <g>
        <rect x="270" y="28" width="100" height="140" fill="#132238" stroke="#231E1A" strokeWidth="2.5" />
        <rect x="278" y="36" width="84" height="114" fill="none" stroke="#C8A962" strokeWidth="0.7" opacity="0.6" />
        <text x="320" y="184" textAnchor="middle" fontSize="11" fontWeight="600" fill="#231E1A">50×70 cm</text>
      </g>
      <g stroke="#C4B5A0" strokeWidth="1.2">
        <rect x="90" y="212" width="300" height="44" fill="#E9DFD0" />
        <rect x="74" y="226" width="16" height="52" fill="#E2D6C4" />
        <rect x="390" y="226" width="16" height="52" fill="#E2D6C4" />
        <rect x="90" y="250" width="300" height="28" fill="#E9DFD0" />
        <line x1="86" y1="278" x2="86" y2="286" stroke="#8C7F6E" strokeWidth="2" />
        <line x1="394" y1="278" x2="394" y2="286" stroke="#8C7F6E" strokeWidth="2" />
      </g>
      <text x="240" y="303" textAnchor="middle" fontSize="10.5" fill="#75695A">
        Referencia: sofá de 200 cm de ancho
      </text>
    </svg>
  );
}

export default function PricingSection() {
  const [finish, setFinish] = useState<Finish>("framed");

  return (
    <section id="precios" className="lp-band lp-band--linen" aria-labelledby="precios-title">
      <div className="lp-wrap">
        <div className="lp-section-head lp-section-head--split" data-reveal>
          <div>
            <h2 id="precios-title">Tamaños y precios</h2>
            <p>Precio final, con el envío incluido.</p>
          </div>
          <SegmentedControl
            label="Acabado"
            options={[
              { value: "poster", label: "Solo lámina" },
              { value: "framed", label: "Enmarcado" },
            ]}
            value={finish}
            onChange={(next) => {
              setFinish(next);
              trackEvent("landing_pricing_finish", { finish: next });
            }}
          />
        </div>

        <div className="lp-pricing" data-reveal>
          <div className="lp-pricing-figure">
            <SizeComparison />
          </div>
          <div>
            <ul className="lp-price-list">
              {SIZES.map((size, index) => (
                <li key={size.id} className={index === 1 ? "is-featured" : undefined}>
                  <div>
                    <p className="lp-price-size">{size.label}</p>
                    <p className="lp-price-hint">{size.hint}</p>
                  </div>
                  <div className="lp-price-right">
                    <span className="lp-price-value" key={`${finish}-${size.id}`}>
                      {PRICES[finish][size.id]}
                    </span>
                    <Link
                      to="/crear"
                      className={`lp-btn ${index === 1 ? "lp-btn--primary" : "lp-btn--ghost"} lp-btn--small`}
                      onClick={() =>
                        trackEvent("landing_pricing_cta", { size: size.id, finish })
                      }
                    >
                      Diseñar el mío
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
            <p className="lp-note">
              {finish === "framed"
                ? "Marco de madera natural, negro o blanco, al mismo precio. Llega montado."
                : "Papel mate de 200 g/m², listo para enmarcar en un marco estándar."}
            </p>
            <p className="lp-note lp-note--digital">
              ¿Prefieres imprimirlo tú? Llévate el archivo en alta resolución desde {DIGITAL_FROM}.{" "}
              <Link
                to="/crear?formato=digital"
                onClick={() => trackEvent("landing_pricing_digital", { finish })}
              >
                Diseñar el mío
              </Link>
              {" · "}
              <a href="/mapa/para-imprimir/">Cómo funciona</a>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
