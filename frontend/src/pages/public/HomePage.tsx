import {
  ArrowRight,
  CalendarCheck,
  ClipboardText,
  Clock,
  HandHeart,
  LockKey,
  Package,
  ShieldCheck,
} from "@phosphor-icons/react";
import { Link } from "react-router-dom";

import { ROUTES } from "../../app/route-paths";
import foodSharingImage from "../../assets/food-sharing.webp";
import "../../styles/landing.css";

const steps = [
  {
    icon: Package,
    title: "Post surplus food",
    description: "Donors publish available portions, food information and a pickup deadline.",
  },
  {
    icon: HandHeart,
    title: "Reserve what you need",
    description: "Receivers find suitable food and reserve available portions.",
  },
  {
    icon: CalendarCheck,
    title: "Collect with confidence",
    description: "Meet at the agreed pickup location and confirm the handover.",
  },
];

const safetyFeatures = [
  {
    icon: ClipboardText,
    title: "Clear food information",
    description: "Review ingredients, allergens and handling information before reserving.",
  },
  {
    icon: Clock,
    title: "Defined pickup deadlines",
    description: "See when food must be collected before making a reservation.",
  },
  {
    icon: LockKey,
    title: "Private pickup details",
    description: "Exact pickup information is available to the relevant participants.",
  },
];

const donorRegistration = `${ROUTES.REGISTER}?role=donor`;
const receiverRegistration = `${ROUTES.REGISTER}?role=receiver`;

export function HomePage() {
  return (
    <div className="landing-page">
      <div className="landing-wrap">
        <section className="landing-hero" aria-labelledby="landing-page-heading">
          <div className="landing-hero-copy">
            <h1 id="landing-page-heading">
              Surplus food, shared <span>before it expires.</span>
            </h1>
            <p className="landing-intro">
              FoodLoop connects surplus food donors with receivers
              to reduce waste and make good food available to communities.
            </p>

            <section aria-labelledby="account-roles-heading" className="landing-role-section">
              <h2 id="account-roles-heading">Choose how you want to participate</h2>
              <div className="landing-actions">
                <Link to={donorRegistration} className="landing-action landing-action-primary">
                  I have surplus food
                  <ArrowRight size={20} aria-hidden="true" />
                </Link>
                <Link to={receiverRegistration} className="landing-action landing-action-secondary">
                  I need food
                  <ArrowRight size={20} aria-hidden="true" />
                </Link>
              </div>
            </section>

            <p className="landing-returning">
              Already have an account?{" "}
              <Link to={ROUTES.LOGIN}>Sign in</Link>
            </p>
          </div>

          <div className="landing-hero-media">
            <img
              className="landing-hero-image"
              src={foodSharingImage}
              alt="Illustration of a kitchen worker sharing a packed meal with a community volunteer."
              width={1536}
              height={1024}
              fetchPriority="high"
              decoding="async"
            />
          </div>
        </section>

        <section className="landing-workflow" aria-labelledby="how-it-works">
          <div className="landing-section-heading">
            <h2 id="how-it-works">A simpler way to share food.</h2>
            <p>From publishing surplus to confirming collection, everyone knows what to do next.</p>
          </div>
          <ol className="landing-step-grid">
            {steps.map(({ icon: Icon, title, description }) => (
              <li className="landing-step" key={title}>
                <span className="landing-step-icon">
                  <Icon size={27} weight="duotone" aria-hidden="true" />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="landing-trust" aria-labelledby="trust-heading">
        <div className="landing-wrap landing-trust-inner">
          <div className="landing-trust-heading">
            <span className="landing-trust-icon">
              <ShieldCheck size={38} weight="duotone" aria-hidden="true" />
            </span>
            <h2 id="trust-heading">Thoughtfully designed for every handover.</h2>
            <p>Make informed reservations and confirm collections using a private pickup code.</p>
          </div>
          <div className="landing-trust-list">
            {safetyFeatures.map(({ icon: Icon, title, description }) => (
              <div className="landing-trust-feature" key={title}>
                <Icon size={23} aria-hidden="true" />
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-wrap landing-final-section" aria-labelledby="join-heading">
        <div className="landing-final">
          <div>
            <h2 id="join-heading">Make your next meal more meaningful.</h2>
            <p>Share what you have, or find surplus food available for collection.</p>
          </div>
          <Link to={ROUTES.REGISTER} className="landing-action landing-action-light">
            Get started <ArrowRight size={20} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
